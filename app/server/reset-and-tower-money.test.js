import test from "node:test";
import assert from "node:assert/strict";
import { gameDay, gameWeek, nextReset, nextWeekReset } from "../shared/reset-clock.js";
import { periodKeys } from "../shared/research-quests.js";
import { centerFreeToday } from "../shared/condition.js";
import { addEgg, depositDaycare, daycareTick, collectDaycareEgg, HOUR } from "../shared/eggs.js";

const at = (iso) => Date.parse(iso);

test("the day turns over at midnight Central, winter and summer", () => {
  // Winter (UTC-6): 11:59 pm Central is 05:59 UTC.
  assert.equal(gameDay(at("2026-11-26T05:59:59Z")), "2026-11-25");
  assert.equal(gameDay(at("2026-11-26T06:00:00Z")), "2026-11-26");
  assert.equal(gameDay(at("2026-11-26T00:00:00Z")), "2026-11-25", "no longer the UTC day");
  assert.equal(nextReset(at("2026-11-25T18:00:00Z")), at("2026-11-26T06:00:00Z"));
  // Summer (UTC-5), and across the spring change.
  assert.equal(nextReset(at("2026-07-01T12:00:00Z")), at("2026-07-02T05:00:00Z"));
  assert.equal(nextReset(at("2027-03-13T12:00:00Z")), at("2027-03-14T06:00:00Z"));
  assert.equal(nextReset(at("2027-03-14T12:00:00Z")), at("2027-03-15T05:00:00Z"));
  // Weeks start Monday.
  assert.equal(gameWeek(at("2026-11-30T05:00:00Z")), "2026-11-23", "still Sunday night in Central");
  assert.equal(gameWeek(at("2026-11-30T06:00:00Z")), "2026-11-30");
  assert.equal(nextWeekReset(at("2026-11-25T18:00:00Z")), at("2026-11-30T06:00:00Z"));
});

test("quests and the free Center visit follow the same day", () => {
  const evening = at("2026-11-26T02:00:00Z"), night = at("2026-11-26T06:30:00Z");
  assert.equal(periodKeys(evening).day, "2026-11-25");
  assert.equal(periodKeys(night).day, "2026-11-26");
  const p = { centerFree: { day: "2026-11-25" } };
  assert.equal(centerFreeToday(p, evening), false);
  assert.equal(centerFreeToday(p, night), true);
});

test("a bred egg remembers the parent it came from, never the Ditto", () => {
  const t0 = at("2026-11-02T12:00:00Z");
  const mon = (id, species, gender) => ({ id, species, gender, level: 20, xp: 0, nature: "Jolly" });
  const p = {
    name: "Egg", trainerId: "parent-1", simulated: true, tickets: 1, badges: [], pokedex: { seen: [], caught: [] },
    party: [mon("a", "Ditto", null), mon("b", "Pikachu", "M"), mon("c", "Rattata", "M")], teamIds: ["c"],
  };
  depositDaycare(p, "a", 0, t0);
  depositDaycare(p, "b", 0, t0);
  daycareTick(p, t0);
  for (let h = 24; h <= 24 * 20; h += 24) daycareTick(p, t0 + h * HOUR);
  const egg = collectDaycareEgg(p, 0, t0 + 24 * 21 * HOUR);
  assert.equal(egg.species, "Pichu");
  assert.equal(egg.parent, "Pikachu");
  assert.equal(addEgg(p, { species: "Pikachu", tier: "common", now: t0 }).parent, undefined, "reward eggs stay a surprise");
});
