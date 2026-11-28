import test from "node:test";
import assert from "node:assert/strict";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { trainerList, leagueBlocked, rivalStepsOf, leagueStepsOf, trainersAt } from "../shared/trainers.js";

const player = (extra = {}) => ({
  trainerBattles: null,
  badges: [],
  party: [{ id: "a" }, { id: "b" }, { id: "c" }],
  teamIds: ["a", "b", "c"],
  tickets: 5,
  regionsOpen: ["johto", "hoenn"],
  currentRegion: "hoenn",
  trainer: { xp: 0, sources: {}, areas: [], monLevels: {} },
  ...extra,
});

const clearRoad = p => { p.trainerBattles ??= { trainers: {}, rival: { done: [], last: 0 } }; p.trainerBattles.trainers = Object.fromEntries(trainersAt("hoenn-victory-road").map(t => [t.id, { wins: 1 }])); };

test("a Simulated account sees the Hoenn League, Victory Road's rival and Steven at their places without playing the story in order", () => {
  const sim = player({ simulated: true });
  assert.match(leagueBlocked(sim, "hoenn") || "", /Victory Road/);
  clearRoad(sim);
  // A Simulated account skips badges and levels, but still has to win the rival battle on the road to the League.
  assert.match(leagueBlocked(sim, "hoenn") || "", /Win your earlier rival battles first/);
  assert.ok(trainerList(sim, "hoenn-pokemon-league").some((t) => /Sidney/.test(t.name)), "the League shows its first member");
  assert.ok(trainerList(sim, "hoenn-victory-road").length >= 1, "Victory Road shows its rival battle");
  assert.ok(trainerList(sim, "hoenn-meteor-falls").every((t) => !/Steven/.test(t.name)), "Steven waits for the Champion");
  sim.regionChampions = ["hoenn"];
  assert.ok(trainerList(sim, "hoenn-meteor-falls").some((t) => /Steven/.test(t.name)), "Steven shows once the Champion is beaten");
});

test("a real account is told which rival battle comes next, and where, before the League opens", () => {
  // The League needs Trainer Lv. 32 (the cartridge entry level), so this account has it.
  const p = player({ badges: ["stone", "knuckle", "dynamo", "heat", "balance", "feather", "mind", "rain"], trainer: { xp: trainerThreshold(32), sources: {}, areas: [], monLevels: {} } });
  assert.match(leagueBlocked(p, "hoenn") || "", /Victory Road/);
  clearRoad(p);
  const why = leagueBlocked(p, "hoenn");
  assert.match(why || "", /Win your earlier rival battles first\. Next: .+ at /);
  assert.deepEqual(trainerList(p, "hoenn-pokemon-league"), [], "the League members only show after those battles");
});

test("a Simulated account can start the League once the rival battles before it are won", () => {
  const sim = player({ simulated: true });
  const steps = rivalStepsOf("hoenn"), first = steps.findIndex((r) => r.id === leagueStepsOf("hoenn")[0].id);
  sim.trainerBattles = { version: 1, trainers: {}, rival: { done: steps.slice(0, first).map((r) => r.id), last: 0 } };
  assert.match(leagueBlocked(sim, "hoenn") || "", /Victory Road/);
  clearRoad(sim);
  assert.equal(leagueBlocked(sim, "hoenn"), null);
});
