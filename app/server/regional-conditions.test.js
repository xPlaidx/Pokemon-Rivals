import test from "node:test";
import assert from "node:assert/strict";
import { REGIONAL_CONDITION_KINDS, nextRegionalRefresh, regionalConditionsFor, regionalConditionForArea, worldRegionalConditions } from "../shared/regional-conditions.js";
import { weightRegionalWeather } from "../shared/regional-weather.js";
import { areaFor, tablesFor, encounterFor } from "../shared/expeditions.js";
import { wildEncounter, swarmAt, swarmFor } from "../shared/swarms.js";
import { areaUnlocked } from "../shared/trainer-progress.js";
import { speciesData } from "../shared/game-data.js";
import { activeEvents } from "../shared/area-events.js";
import { gameDay, nextReset } from "../shared/reset-clock.js";

const regions = ["kanto", "johto", "hoenn", "sinnoh"];
const all = { simulated: true, regionsOpen: regions.slice(1), tzOffset: 360 };
const starter = { badges: [], trainer: { xp: 0 } };
const dayAt = day => Date.parse(`2026-12-${String(day).padStart(2, "0")}T15:00:00Z`);
const random = () => {
  let x = 19731;
  return n => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x % n; };
};
const samples = (id, at, type, regionalCondition, count = 5000) => {
  const rng = random();
  let typed = 0;
  for (let i = 0; i < count; i++) {
    const result = encounterFor(id, rng, { player: all, at, method: "land", time: "day", regionalCondition });
    if (speciesData(result.species, result.form).types.includes(type)) typed++;
  }
  return typed;
};

test("all four types get distinct eligible locations on ordinary days, with deterministic regional spread", () => {
  const locations = new Set(), hosts = new Set();
  for (let i=0;i<60;i++) {
    const now = dayAt(14) + i*86400000;
    const world = worldRegionalConditions(all, now);
    assert.deepEqual(world.map(e => e.kind), REGIONAL_CONDITION_KINDS);
    assert.equal(new Set(world.map(e => e.areaId)).size, 4);
    assert.deepEqual(world, worldRegionalConditions(all, now+1200000));
    for (const e of world) {
      locations.add(e.areaId); hosts.add(e.region);
      assert.equal(e.endsAt, nextReset(now));
      assert.deepEqual(e, regionalConditionForArea(all, e.areaId, now));
      const area = areaFor(e.areaId);
      assert.equal(area.name, e.areaName);
      assert.ok(areaUnlocked(all, area));
      if (e.method) assert.ok(tablesFor(e.areaId, e.method, undefined, all).length);
      if (e.kind === "bug-contest") assert.ok(tablesFor(e.areaId, "land", undefined, all).some(t => t.slots.some(s => speciesData(s.species, s.form).types.includes("Bug"))));
      if (e.kind === "trainer-convention") assert.equal(area.kind, "City / town");
    }
  }
  assert.equal(hosts.size, 4);
  assert.ok(locations.size > 15);
});

test("players can see more than one condition in Kanto without exposing unopened regions", () => {
  for (let i=0;i<31;i++) {
    const now=dayAt(1)+i*86400000;
    const world=worldRegionalConditions(starter,now);
    assert.deepEqual(regionalConditionsFor(starter,"johto",now),[]);
    assert.ok(world.length>=3);
    assert.ok(world.every(e=>e.region==="kanto" && areaUnlocked(starter,areaFor(e.areaId))));
    assert.equal(new Set(world.map(e=>e.areaId)).size,world.length);
  }
});

test("the rotation follows Central midnight through DST", () => {
  for (const [start,ending] of [
    ["2026-03-08T06:00:00Z","2026-03-09T05:00:00Z"],
    ["2026-11-01T05:00:00Z","2026-11-02T06:00:00Z"],
  ]) {
    const at=Date.parse(start), endsAt=Date.parse(ending);
    assert.equal(nextReset(at),endsAt);
    assert.notEqual(gameDay(at),gameDay(endsAt));
    const today=worldRegionalConditions(all,at), tomorrow=worldRegionalConditions(all,endsAt);
    assert.ok(today.every(e=>e.endsAt===endsAt));
    assert.ok(tomorrow.every(e=>!today.some(x=>x.id===e.id)));
  }
});

test("both weather conditions add or favor their type in active land encounters, without mutable table edits", () => {
  for (const [at,kind] of [[dayAt(14),"heavy-rain"], [dayAt(17),"thunderstorm"]]) {
    const e = worldRegionalConditions(all,at).find(e=>e.kind===kind);
    assert.ok(["heavy-rain", "thunderstorm"].includes(e?.kind));
    const native = tablesFor(e.areaId, "land", "day", all);
    const snapshot = structuredClone(native);
    const base = samples(e.areaId, at, e.type, null);
    const boosted = samples(e.areaId, at, e.type, e);
    assert.ok(boosted - base > 300, `${e.title}: before ${base} after ${boosted}`);
    assert.deepEqual(native, snapshot);
    assert.ok(weightRegionalWeather(e.areaId, native, e) !== native);
    assert.equal(weightRegionalWeather("different-area", native, e), native);
  }
});

test("weather doesn't change hunts, repel requirements, unmarked calls, or swarms", () => {
  const at = dayAt(17), e = worldRegionalConditions(all,at).find(e=>e.kind==="thunderstorm");
  const native = tablesFor(e.areaId, "land", "day", all);
  const target = native[0].slots[0].species;
  const rng = random(), rng2 = random();
  for (let i = 0; i < 100; i++) {
    const opts = { player: all, at, method: "land", time: "day", target };
    assert.deepEqual(encounterFor(e.areaId, rng, opts), encounterFor(e.areaId, rng2, { ...opts, regionalCondition: e }));
  }
  assert.throws(() => encounterFor(e.areaId, random(), { player: all, method: "land", minLevel: 999, regionalCondition: e }), /Repel/);
  assert.deepEqual(wildEncounter(e.areaId, random(), { player: all, now: at, regionalCondition: null }), wildEncounter(e.areaId, random(), { player: all, now: at }));
});

test("regional locations never overlap a swarm, visitor or seasonal encounter", () => {
  const before = process.env.RIVALS_NO_EVENTS;
  delete process.env.RIVALS_NO_EVENTS;
  try {
    let active = 0, occupied = 0;
    for (const zone of [360, 0, -840]) {
      const p = { ...all, tzOffset: zone };
      for (let i = 0; i < 366; i+=3) {
        const now = Date.parse("2026-01-01T15:00Z") + i * 86400000;
        for (const region of regions) {
          const swarm = swarmFor(p, region, now);
          if (swarm) {
            occupied++;
            assert.equal(regionalConditionForArea(p, swarm.area, now), null);
          }
          for (const event of regionalConditionsFor(p, region, now)) {
            active++;
            assert.equal(swarmAt(p, event.areaId, now), null);
            assert.deepEqual(activeEvents(p, areaFor(event.areaId), now, { livingWorld: true }), []);
          }
          if (region === "sinnoh") {
            for (const area of ["sinnoh-eterna-forest", "sinnoh-trophy-garden"])
              assert.equal(regionalConditionForArea(p, area, now), null);
          }
        }
      }
    }
    assert.ok(active > 900 && occupied > 1000);
    const winter = dayAt(18);
    assert.ok(activeEvents(all, areaFor("route-25"), winter).some(e => e.id === "winter"));
    assert.equal(regionalConditionForArea(all, "route-25", winter), null);
    assert.deepEqual(worldRegionalConditions(all,winter).map(e=>e.kind),["trainer-convention"]);
    assert.ok(activeEvents(all,areaFor("sinnoh-route-217"),winter,{livingWorld:true}).some(e=>e.id==="snowpoint-lights"));
  } finally {
    if (before === undefined) delete process.env.RIVALS_NO_EVENTS;
    else process.env.RIVALS_NO_EVENTS = before;
  }
});

test("banner refresh accounts for the earlier of the local and Central day boundaries", () => {
  const at = Date.parse("2026-12-17T22:00:00Z");
  assert.equal(nextRegionalRefresh({ tzOffset: 0 }, at), Date.parse("2026-12-18T00:00:00Z"));
  assert.equal(nextRegionalRefresh({ tzOffset: 480 }, at), Date.parse("2026-12-18T06:00:00Z"));
  assert.equal(nextRegionalRefresh({ tzOffset: 360 }, Date.parse("2026-11-01T05:00:00Z")), Date.parse("2026-11-01T06:00:00Z"));
});
