import test from "node:test";
import assert from "node:assert/strict";
import { applyCatchRewards, catchMessage } from "../shared/catch-rewards.js";
import { recordCatch, huntResearchDone, HUNT_RESEARCH_CATCHES } from "../shared/trainer-actions.js";

const hunter = () => ({
  huntTarget: "Magikarp",
  badges: ["boulder", "cascade", "thunder"], // catches pay Pokédollars from three badges
  research: 0,
  money: 0,
  items: {},
  party: [{ id: "m", species: "Magikarp", level: 5, ivs: {}, evs: {} }],
  teamIds: ["m"],
  pokedex: { caught: [], seen: [] },
});
const wild = (n, species = "Magikarp") => ({ id: `w${n}`, species, level: 5, ivs: {}, evs: {} });
const land = (p, c) => {
  const reward = applyCatchRewards(p, c, []);
  recordCatch(p, c);
  return reward;
};

test("a hunt chain pays research for its first 40 catches and none after, keeping the other rewards", () => {
  assert.equal(HUNT_RESEARCH_CATCHES, 40);
  const p = hunter();
  const paid = [];
  let last;
  for (let n = 0; n < 45; n++) {
    last = land(p, wild(n));
    paid.push(last.research);
  }
  assert.ok(paid.slice(0, 40).every((r) => r === 15));
  assert.deepEqual(paid.slice(40), [0, 0, 0, 0, 0]);
  assert.equal(p.research, 600);
  assert.equal(p.huntChain.count, 45, "the chain itself keeps growing");
  assert.equal(last.candy, 1);
  assert.ok(last.money > 0);
  assert.doesNotMatch(catchMessage("Magikarp", last), /research/);
});

test("other species pay as usual, and a new chain pays again", () => {
  const p = hunter();
  p.huntChain = { species: "Magikarp", count: 100 };
  assert.equal(huntResearchDone(p, "Magikarp"), true);
  assert.equal(huntResearchDone(p, "Goldeen"), false);
  assert.ok(land(p, wild(1, "Goldeen")).research > 0, "a different species is not capped");
  assert.equal(p.huntChain, null);
  assert.equal(land(p, wild(2)).research, 15);
});
