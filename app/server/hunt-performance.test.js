import assert from "node:assert/strict";
import test from "node:test";
import { huntRewardBaseline, newHuntSession, recordHuntBattle } from "../src/hunt-session.js";

test("recording a large hunt keeps every catch and only copies changed summary fields", () => {
  const original = newHuntSession("ash", "Route 103");
  const party = Array.from({ length: 2500 }, (_, id) => ({ id: String(id), species: "Magikarp", level: 10 }));
  const trained = { ...party[0], evs: { spe: 1 }, moves: [{ id: "splash" }] };
  original.records = Array.from({ length: 500 }, (_, i) => ({ key: String(i), outcome: "catch", caught: party[i] }));
  original.current = { key: "new", settled: false };
  const caught = { id: "shiny", species: "Magikarp", level: 7, shiny: true };
  const before = { party, money: 100, trainer: { xp: 50 }, research: 10 };
  const after = { ...before, party: [trained, ...party.slice(1), caught], money: 105, trainer: { xp: 53 }, research: 12 };
  const rewards = { xp: [{ mon: trained, amount: 10 }], items: [{ id: "candy", name: "Rare Candy", amount: 1 }] };
  const next = recordHuntBattle(original, "new", "catch", before, after, rewards, caught);
  assert.equal(next.records.length, 501);
  assert.equal(next.records[0], original.records[0]);
  assert.deepEqual(next.records.at(-1).caught, caught);
  assert.equal(next.evs.spe, 1);
  assert.equal(next.xp["0"].amount, 10);
  assert.equal(next.xp["0"].mon.moves, undefined);
  assert.deepEqual(original.xp, {});
  assert.deepEqual(original.current, { key: "new", settled: false });
  assert.deepEqual([next.money, next.trainerXP, next.research, next.items.candy.amount], [5, 3, 2, 1]);
  const restored = JSON.parse(JSON.stringify(next));
  assert.equal(recordHuntBattle(restored, "new", "catch", before, after, rewards, caught), restored);
});

test("a confirmed catch uses a read-only reward baseline, even with stale inventory", () => {
  const before = Object.freeze({ balls: 9, items: Object.freeze({ levelball: 1 }), itemUsage: Object.freeze({ levelball: 2 }) });
  assert.equal(huntRewardBaseline(before, "basic", "balls").balls, 8);
  const afterThrow = huntRewardBaseline(before, "levelball");
  assert.equal(afterThrow.items.levelball, 0);
  assert.equal(afterThrow.itemUsage, before.itemUsage);
  assert.equal(before.items.levelball, 1);
  assert.equal(huntRewardBaseline(afterThrow, "levelball").items.levelball, 0);
  const simulated = { ...before, simulated: true };
  assert.equal(huntRewardBaseline(simulated, "basic", "balls"), simulated);
});
