delete process.env.RIVALS_NO_EVENTS; // events are off for the rest of the suite (see package.json)
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeEvents, applyEvents, eventRunsOn, SPECIAL_EVENTS, WEEKDAY_VISITORS, WEEKDAYS } from "../shared/area-events.js";
import { localDate } from "../shared/time-of-day.js";
import { areaFor, areasOf, encounterFor, tablesFor } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";
import { speciesRegion } from "../shared/species-availability.js";

const sinnoh = { regionsOpen: ["sinnoh"], tzOffset: 0 };
const at = (y, m, d, h = 12) => Date.UTC(y, m - 1, d, h);
const rand = (n) => Math.floor(Math.random() * n);
// 2026-11-30 is a Monday.
const MONDAY = at(2026, 11, 30), TUESDAY = at(2026, 12, 1);

test("local date follows the phone's offset, not the server's zone", () => {
  assert.deepEqual(localDate(at(2026, 11, 30, 3), 360), { weekday: 0, month: 11, day: 29 }); // UTC-6: still Sunday
  assert.deepEqual(localDate(at(2026, 11, 30, 3), -540), { weekday: 1, month: 11, day: 30 }); // UTC+9: Monday noon
});

test("calendar windows include both ends and wrap over New Year", () => {
  const winter = SPECIAL_EVENTS.find((e) => e.id === "winter");
  for (const [m, d, on] of [[12, 17, false], [12, 18, true], [12, 31, true], [1, 1, true], [1, 2, true], [1, 3, false], [7, 4, false]])
    assert.equal(eventRunsOn(winter, m, d), on, `${m}/${d}`);
  const day = SPECIAL_EVENTS.find((e) => e.id === "pokemon-day");
  assert.ok(eventRunsOn(day, 2, 27) && !eventRunsOn(day, 2, 26) && !eventRunsOn(day, 2, 28));
});

test("every event species exists and belongs to a generation its region may use", () => {
  const maxGen = { kanto: ["kanto"], johto: ["kanto", "johto"], hoenn: ["kanto", "johto", "hoenn"], sinnoh: ["kanto", "johto", "hoenn", "sinnoh"] };
  for (const e of SPECIAL_EVENTS)
    for (const [region, names] of Object.entries(e.species))
      for (const n of names) {
        assert.ok(speciesData(n), `${e.id} ${n}`);
        assert.ok(maxGen[region].includes(speciesRegion(n)), `${e.id}: ${n} is too new for ${region}`);
      }
  for (const [id, v] of Object.entries(WEEKDAY_VISITORS)) {
    assert.ok(areaFor(id), id);
    assert.equal(v.days.length, 7, id);
    for (const n of v.days) assert.ok(speciesData(n), `${id} ${n}`);
  }
});

test("a weekday visitor joins the place's land tables only on its day", () => {
  const area = areaFor("sinnoh-trophy-garden");
  const mon = activeEvents(sinnoh, area, MONDAY).find((e) => e.kind === "weekday");
  const tue = activeEvents(sinnoh, area, TUESDAY).find((e) => e.kind === "weekday");
  assert.equal(mon.species[0], WEEKDAY_VISITORS["sinnoh-trophy-garden"].days[1]);
  assert.equal(tue.species[0], WEEKDAY_VISITORS["sinnoh-trophy-garden"].days[2]);
  assert.match(mon.name, new RegExp(WEEKDAYS[1]));
  const base = tablesFor(area.id, "land", "day");
  const mixed = applyEvents(area, base, sinnoh, MONDAY);
  for (const [i, t] of mixed.entries()) {
    const total = t.slots.reduce((n, s) => n + s.weight, 0);
    const visitor = t.slots.filter((s) => s.event).reduce((n, s) => n + s.weight, 0);
    assert.ok(Math.abs(visitor / total - 0.2) < 0.001, "visitor takes its share");
    // The ordinary Pokémon keep their relative odds.
    const ratio = (slots) => slots.filter((s) => !s.event).map((s) => s.weight / slots.filter((x) => !x.event).reduce((n, x) => n + x.weight, 0));
    assert.deepEqual(ratio(t.slots), ratio(base[i].slots));
  }
  // Without a moment the tables are untouched.
  assert.deepEqual(applyEvents(area, base, sinnoh, undefined), base);
  const seen = new Set();
  for (let i = 0; i < 600; i++) seen.add(encounterFor(area.id, rand, { method: "land", time: "day", player: sinnoh, at: MONDAY }).species);
  assert.ok(seen.has(mon.species[0]), "Monday's visitor turns up");
  const other = new Set(), onlyBase = new Set(base.flatMap((t) => t.slots.map((s) => s.species)));
  for (let i = 0; i < 600; i++) other.add(encounterFor(area.id, rand, { method: "land", time: "day", player: sinnoh }).species);
  for (const s of other) assert.ok(onlyBase.has(s), "draws without a moment use the ordinary tables");
});

test("calendar events add their region's Pokémon, honour the time of day, and skip water-only places", () => {
  const halloween = at(2026, 10, 28);
  const route = areaFor("sinnoh-route-201");
  const night = applyEvents(route, tablesFor(route.id, "land", "night"), sinnoh, halloween);
  assert.ok(night.every((t) => t.slots.some((s) => s.event === "halloween")), "ghosts at night");
  const day = applyEvents(route, tablesFor(route.id, "land", "day"), sinnoh, halloween);
  assert.ok(day.every((t) => !t.slots.some((s) => s.event)), "none by day");
  // Kanto only gets Kanto species; Johto-era ones never appear there.
  const kanto = activeEvents({ tzOffset: 0 }, areaFor("route-1"), halloween);
  assert.deepEqual(kanto.find((e) => e.id === "halloween").species, ["Gastly", "Haunter"]);
  // A place with no grass has no grass event.
  const water = areasOf("sinnoh").find((a) => a.tables.length && a.tables.every((t) => t.method !== "land"));
  assert.ok(water);
  assert.deepEqual(activeEvents(sinnoh, water, halloween), []);
  assert.deepEqual(activeEvents(sinnoh, route, at(2026, 7, 4)), []);
});

test("events stack with the weekday visitor and never leave an empty or invalid table", () => {
  const area = areaFor("sinnoh-trophy-garden");
  const day = at(2027, 2, 27); // Saturday, Pokémon Day
  const events = activeEvents(sinnoh, area, day);
  assert.deepEqual(events.map((e) => e.kind).sort(), ["special", "weekday"]);
  for (const t of applyEvents(area, tablesFor(area.id, "land", "day"), sinnoh, day))
    for (const s of t.slots) assert.ok(Number.isInteger(s.weight) && s.weight > 0 && s.minLevel <= s.maxLevel);
});
