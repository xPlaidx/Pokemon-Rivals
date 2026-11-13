import test from "node:test";
import assert from "node:assert/strict";
import {
  gymTrainers,
  gymLeaders,
  gymTrainersAt,
  gymTrainersLeft,
  trainerStatus,
  trainerList,
  assertTrainerBattle,
  awardTrainerWin,
} from "../shared/trainers.js";

const player = (extra = {}) => ({
  tickets: 5,
  teamIds: ["a", "b", "c"],
  badges: [],
  pokedex: { seen: [], caught: Array.from({ length: 60 }, (_, i) => `x${i}`) },
  trainer: { xp: 99999, sources: {}, monLevels: {}, areas: [] },
  party: [],
  ...extra,
});

test("each Gym has the agreed number of trainers", () => {
  const counts = Object.fromEntries(Object.entries(gymTrainers).map(([k, v]) => [k, v.length]));
  assert.deepEqual(counts, {
    "pewter-gym": 1, "cerulean-gym": 2, "vermilion-gym": 3, "celadon-gym": 4,
    "fuchsia-gym": 5, "saffron-gym": 5, "cinnabar-gym": 6, "viridian-gym": 6,
  });
});

test("the leader is locked until the Gym's trainers are beaten, in order", () => {
  const p = player({ badges: [] });
  const [first, second] = gymTrainersAt("cerulean-gym");
  const leader = gymLeaders.find((g) => g.id === "cerulean-gym");
  p.badges = ["boulder"];
  assert.equal(trainerStatus(p, leader.id).state, "locked");
  assert.match(trainerStatus(p, leader.id).reason, /2 trainers/);
  assert.equal(trainerStatus(p, first.id).state, "ready");
  assert.equal(trainerStatus(p, second.id).state, "locked");
  assert.throws(() => assertTrainerBattle(p, second.id), /before this one/);
  awardTrainerWin(p, { trainerId: first.id, party: first.party }, [], () => 0);
  assert.equal(trainerStatus(p, first.id).state, "done");
  assert.equal(trainerStatus(p, second.id).state, "ready");
  assert.equal(gymTrainersLeft(p, "cerulean-gym").length, 1);
  awardTrainerWin(p, { trainerId: second.id, party: second.party }, [], () => 0);
  assert.equal(gymTrainersLeft(p, "cerulean-gym").length, 0);
  assert.notEqual(trainerStatus(p, leader.id).state, "locked");
});

test("beaten trainers stay beaten and an earned badge skips them", () => {
  const p = player({ badges: ["boulder", "cascade"] });
  for (const t of gymTrainersAt("cerulean-gym")) assert.equal(trainerStatus(p, t.id).state, "done");
  assert.deepEqual(gymTrainersLeft(p, "cerulean-gym"), []);
});

test("Gym trainers show before the leader and simulated accounts skip the gate", () => {
  const p = player({ badges: ["boulder"] });
  const list = trainerList(p, "cerulean-gym");
  assert.deepEqual(list.map((t) => t.kind), ["gymtrainer", "gymtrainer", "gym"]);
  const sim = player({ badges: [], simulated: true });
  assert.notEqual(trainerStatus(sim, "cerulean-gym").state, "locked");
});

test("a Gym trainer win pays like a route trainer and never a badge", () => {
  const p = player({ badges: ["boulder"] });
  const t = gymTrainersAt("cerulean-gym")[0];
  const result = awardTrainerWin(p, { trainerId: t.id, party: t.party }, [], () => 0);
  assert.equal(result.badge, undefined);
  assert.ok(result.trainerXp > 0);
  assert.equal(p.trainerBattles.trainers[t.id].wins, 1);
});
