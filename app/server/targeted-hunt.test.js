import { test } from "node:test";
import assert from "node:assert/strict";
import { areasOf, tablesFor, encounterFor } from "../shared/expeditions.js";
import { swarmFor, wildEncounter } from "../shared/swarms.js";

const periods = ["morning", "day", "night"];
const player = { simulated: true, tzOffset: 0, regionsOpen: ["johto", "hoenn", "sinnoh"] };
const zero = () => 0;
const last = n => n - 1;

test("Sneasel is targeted only at night outside Mt. Silver and on Route 28; Rapidash works all day", () => {
  for (const id of ["johto-mt-silver", "johto-route-28"]) {
    for (const [i, time] of periods.entries()) {
      const opts = { method: "land", now: Date.UTC(2026, 11, 16, [7, 14, 22][i]), time, player };
      assert.equal(wildEncounter(id, last, { ...opts, target: "Rapidash" }).species, "Rapidash");
      if (time === "night")
        assert.equal(wildEncounter(id, last, { ...opts, target: "Sneasel" }).species, "Sneasel");
      else
        assert.throws(() => wildEncounter(id, last, { ...opts, target: "Sneasel" }), /Sneasel.*hunt is still saved/);
    }
  }
  for (const time of periods)
    assert.equal(encounterFor("johto-mt-silver-cave", last, { method: "land", target: "Sneasel", time, player }).species, "Sneasel");
});

test("every regular route, method, species and time returns only its selected target or explicitly declines", () => {
  let checked = 0;
  for (const region of ["kanto", "johto", "hoenn", "sinnoh"])
    for (const area of areasOf(region)) {
      if (area.id.includes("safari")) continue;
      for (const method of new Set(area.tables.map(t => t.method))) {
        const candidates = new Set(tablesFor(area.id, method, undefined, player).flatMap(t => t.slots.map(s => s.species)));
        for (const time of periods) {
          const here = new Set(tablesFor(area.id, method, time, player).flatMap(t => t.slots.map(s => s.species)));
          for (const target of candidates) {
            const find = rand => encounterFor(area.id, rand, { method, time, player, target });
            if (here.has(target)) {
              assert.equal(find(zero).species, target);
              assert.equal(find(last).species, target);
            } else assert.throws(() => find(zero), /hunt is still saved/);
            checked++;
          }
        }
      }
    }
  assert.equal(checked, 7815);
});

test("a Repel blocking just the target does not replace it with a higher-level Pokémon", () => {
  const id = "johto-route-28", method = "land", time = "night";
  const slots = tablesFor(id, method, time, player).flatMap(t => t.slots);
  const target = slots.find(s => slots.filter(x => x.species === s.species).every(x => x.maxLevel < Math.max(...slots.map(y => y.maxLevel)))).species;
  const minLevel = Math.max(...slots.filter(s => s.species === target).map(s => s.maxLevel)) + 1;
  assert.throws(() => encounterFor(id, zero, { method, time, player, target, minLevel }), /Repel.*hunt is still saved/);
  assert.ok(encounterFor(id, zero, { method, time, player, minLevel }).level >= minLevel);
});

test("swarms and event slots still work as targets without leaking ordinary encounters", () => {
  const at = Date.UTC(2026, 11, 16, 14);
  const swarm = swarmFor(player, "johto", at);
  const opts = { player, method: swarm.methods[0], time: "day", now: at };
  const found = wildEncounter(swarm.area, last, { ...opts, target: swarm.species });
  assert.equal(found.species, swarm.species);
  assert.equal(found.swarm, true);
  const saved = process.env.RIVALS_NO_EVENTS;
  try {
    delete process.env.RIVALS_NO_EVENTS;
    const winter = Date.UTC(2026, 11, 20, 12);
    assert.equal(wildEncounter("hoenn-route-101", last, { player, method: "land", time: "day", at: winter, now: winter, target: "Snorunt" }).species, "Snorunt");
    assert.throws(() => wildEncounter("hoenn-route-101", last, { player, method: "land", time: "day", at, now: at, target: "Snorunt" }), /hunt is still saved/);
  } finally {
    if (saved === undefined) delete process.env.RIVALS_NO_EVENTS;
    else process.env.RIVALS_NO_EVENTS = saved;
  }
});
