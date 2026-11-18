import test from "node:test";
import assert from "node:assert/strict";
import { trainerList, leagueBlocked } from "../shared/trainers.js";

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

test("a Simulated account sees the Hoenn League, Victory Road's rival and Steven at their places without playing the story in order", () => {
  const sim = player({ simulated: true });
  assert.equal(leagueBlocked(sim, "hoenn"), null);
  assert.ok(trainerList(sim, "hoenn-pokemon-league").some((t) => /Sidney/.test(t.name)), "the League shows its first member");
  assert.ok(trainerList(sim, "hoenn-victory-road").length >= 1, "Victory Road shows its rival battle");
  assert.ok(trainerList(sim, "hoenn-meteor-falls").every((t) => !/Steven/.test(t.name)), "Steven waits for the Champion");
  sim.regionChampions = ["hoenn"];
  assert.ok(trainerList(sim, "hoenn-meteor-falls").some((t) => /Steven/.test(t.name)), "Steven shows once the Champion is beaten");
});

test("a real account is told which rival battle comes next, and where, before the League opens", () => {
  const p = player({ badges: ["stone", "knuckle", "dynamo", "heat", "balance", "feather", "mind", "rain"] });
  const why = leagueBlocked(p, "hoenn");
  assert.match(why || "", /Win your earlier rival battles first\. Next: .+ at /);
  assert.deepEqual(trainerList(p, "hoenn-pokemon-league"), [], "the League members only show after those battles");
});
