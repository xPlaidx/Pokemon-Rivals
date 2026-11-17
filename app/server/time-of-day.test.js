import { test } from "node:test";
import assert from "node:assert/strict";
import { timeOfDay, localHour, timeOfDayFor } from "../shared/time-of-day.js";
import { regionAreas, encounterForPlayer, appearingNow } from "../shared/regions.js";
import { registerRegionAreas, encounterFor, tablesFor } from "../shared/expeditions.js";

test("morning is 4-9, day 10-19 and night 20-3", () => {
  for (const [hour, period] of [[3, "night"], [4, "morning"], [9, "morning"], [10, "day"], [19, "day"], [20, "night"], [23, "night"], [0, "night"]])
    assert.equal(timeOfDay(hour), period, `hour ${hour}`);
});
test("the period follows the player's own clock, whatever the server's time zone", () => {
  const ts = Date.UTC(2026, 10, 17, 3, 0); // 03:00 UTC
  assert.equal(localHour(ts, 360), 21); // UTC-6 (Chicago): 21:00
  assert.equal(timeOfDayFor({ tzOffset: 360 }, ts), "night");
  assert.equal(localHour(ts, -540), 12); // UTC+9 (Tokyo): noon
  assert.equal(timeOfDayFor({ tzOffset: -540 }, ts), "day");
  assert.equal(localHour(ts, 0), 3);
  assert.equal(timeOfDayFor({ tzOffset: -240 }, Date.UTC(2026, 10, 17, 5, 30)), "morning" /* 09:30 */);
});
test("Johto encounters use the table for the player's time of day, and only once Johto is open", () => {
  // A place whose land Pokémon change with the time of day.
  const area = regionAreas("johto").find((a) => a.tables.some((t) => t.method === "land" && t.time === "night") && a.tables.some((t) => t.method === "land" && t.time === "morning"));
  assert.ok(area, "a Johto place has different morning and night land tables");
  const names = (time) => new Set(area.tables.filter((t) => t.method === "land" && (t.time || "any").split("+").concat("any").includes(time)).flatMap((t) => t.slots.map((s) => s.species)));
  const open = { regionsOpen: ["johto"], tzOffset: 0 };
  const rand = (n) => Math.floor(Math.random() * n);
  const night = Date.UTC(2026, 10, 17, 22), morning = Date.UTC(2026, 10, 17, 6);
  for (let i = 0; i < 40; i++) {
    assert.ok(names("night").has(encounterForPlayer(open, area, rand, { method: "land", now: night }).species));
    assert.ok(names("morning").has(encounterForPlayer(open, area, rand, { method: "land", now: morning }).species));
  }
  assert.throws(() => encounterForPlayer({}, area, rand, { method: "land", now: night }), /coming soon/);
  assert.ok(appearingNow(open, area, night).length > 0);
  assert.notDeepEqual([...names("night")].sort(), [...names("morning")].sort());
});

test("the shared encounter draw honours the time of day for places that have it, and Kanto ignores it", () => {
  const area = regionAreas("johto").find((a) => a.tables.some((t) => t.method === "land" && t.time === "night") && a.tables.some((t) => t.method === "land" && t.time === "morning"));
  registerRegionAreas("johto", regionAreas("johto"));
  try {
    const night = new Set(tablesFor(area.id, "land", "night").flatMap((t) => t.slots.map((s) => s.species)));
    const morning = new Set(tablesFor(area.id, "land", "morning").flatMap((t) => t.slots.map((s) => s.species)));
    assert.notDeepEqual([...night].sort(), [...morning].sort());
    for (let i = 0; i < 30; i++) {
      assert.ok(night.has(encounterFor(area.id, (n) => Math.floor(Math.random() * n), { method: "land", time: "night" }).species));
      assert.ok(morning.has(encounterFor(area.id, (n) => Math.floor(Math.random() * n), { method: "land", time: "morning" }).species));
    }
  } finally {
    registerRegionAreas("johto", []);
  }
  // Kanto's tables carry no time, so every period draws from the same ones.
  assert.deepEqual(tablesFor("route-1", "land", "night"), tablesFor("route-1", "land"));
});
