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
    "pewter-gym": 1, "cerulean-gym": 2, "vermilion-gym": 3, "celadon-gym": 7,
    "fuchsia-gym": 6, "saffron-gym": 7, "cinnabar-gym": 7, "viridian-gym": 8,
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
  p.gymRun = { active: true, gym: leader.id, step: 0 };
  awardTrainerWin(p, { trainerId: first.id, party: first.party }, [], () => 0);
  assert.equal(trainerStatus(p, first.id).state, "done");
  assert.equal(trainerStatus(p, second.id).state, "ready");
  assert.equal(gymTrainersLeft(p, "cerulean-gym").length, 1);
  awardTrainerWin(p, { trainerId: second.id, party: second.party }, [], () => 0);
  assert.equal(gymTrainersLeft(p, "cerulean-gym").length, 0);
  assert.notEqual(trainerStatus(p, leader.id).state, "locked");
});

test("earned badges and historical wins do not bypass a new run", () => {
  const p = player({ badges: gymLeaders.map(g => g.badge), trainerBattles: { trainers: { "swimmer-luis": { wins: 1 } } } });
  assert.equal(trainerStatus(p, gymTrainersAt("cerulean-gym")[0].id).state, "ready");
  assert.equal(trainerStatus(p, "cerulean-gym").state, "locked");
  assert.equal(gymTrainersLeft(p, "cerulean-gym").length, 2);
});
test("Gym trainers show before the leader and simulated accounts obey the sequence", () => {
  const sim = player({ simulated: true });
  const list = trainerList(sim, "cerulean-gym");
  assert.deepEqual(list.map(t => t.kind), ["gymtrainer", "gymtrainer", "gym"]);
  assert.deepEqual(list.map(t => t.state), ["ready", "locked", "locked"]);
});

test("a Gym trainer win pays like a route trainer and never a badge", () => {
  const p = player({ badges: ["boulder"] });
  const t = gymTrainersAt("cerulean-gym")[0];
  const result = awardTrainerWin(p, { trainerId: t.id, party: t.party }, [], () => 0);
  assert.equal(result.badge, undefined);
  assert.ok(result.trainerXp > 0);
  assert.equal(p.trainerBattles.trainers[t.id].wins, 1);
});
