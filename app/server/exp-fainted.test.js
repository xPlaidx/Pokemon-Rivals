import { test } from "node:test";
import assert from "node:assert/strict";
import { awardBattleXp, faintedIds } from "../shared/wild-result.js";
import { speciesData } from "../shared/game-data.js";

const party = () => [
  { id: "a", species: "Charmander", level: 10, xp: 0 },
  { id: "b", species: "Pidgey", level: 10, xp: 0 },
  { id: "c", species: "Rattata", level: 10, xp: 0 },
];
const player = () => ({ party: party(), teamIds: ["a", "b", "c"] });
const wild = { species: "Pidgey", level: 20 };

test("faintedIds lists the party members that fainted in a battle", () => {
  const battle = { p1: { pokemon: [{ fainted: true, set: { rivalsId: "a" } }, { fainted: false, hp: 5, set: { rivalsId: "b" } }, { hp: 0, set: { rivalsId: "c" } }] } };
  assert.deepEqual([...faintedIds(battle)].sort(), ["a", "c"]);
  assert.equal(faintedIds(null).size, 0);
});

test("cartridge split: half among the fighters, half among the standing party; fainted get nothing", () => {
  const p = player();
  // a and b fought, a fainted. Standing: b and c. Fighters: b only.
  const amount = awardBattleXp(p, wild, ["a", "b"], 1, new Set(["a"]));
  const E = Math.floor((speciesData("Pidgey").baseExperience * 20) / 7),
    half = Math.floor(E / 2);
  assert.equal(p.party[0].xp, 0, "fainted: nothing");
  assert.equal(p.party[1].xp, half + Math.floor(half / 2), "fighter: its half plus its Exp. Share part");
  assert.equal(p.party[2].xp, Math.floor(half / 2), "standing non-fighter: only the Exp. Share part");
  assert.equal(amount, p.party[1].xp);
});

test("cartridge split with a full healthy party and one fighter: a small share for the rest", () => {
  const p = player();
  const amount = awardBattleXp(p, wild, ["a"]);
  const E = Math.floor((speciesData("Pidgey").baseExperience * 20) / 7),
    half = Math.floor(E / 2);
  assert.equal(p.party[0].xp, half + Math.floor(half / 3));
  assert.equal(p.party[1].xp, Math.floor(half / 3));
  assert.equal(p.party[2].xp, Math.floor(half / 3));
  assert.equal(amount, p.party[0].xp);
});

test("the trainer multiplier applies after the split", () => {
  const p = player();
  awardBattleXp(p, wild, ["a"], 1.5);
  const E = Math.floor((speciesData("Pidgey").baseExperience * 20) / 7),
    half = Math.floor(E / 2);
  assert.equal(p.party[0].xp, Math.floor((half + Math.floor(half / 3)) * 1.5));
});
