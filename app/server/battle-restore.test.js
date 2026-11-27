import test from "node:test";
import assert from "node:assert/strict";
import showdown from "pokemon-showdown";
import { prepareBattleItem, lockBattleItem, battleUsable, ITEMS } from "../shared/items.js";
import { splitItemChoice, prepareDoublesItems, chooseWithItems } from "../shared/doubles-items.js";
import { validBattleChoice } from "../shared/battle-choice.js";
import { snapshot } from "../shared/battle.js";

const { Battle, Teams, toID } = showdown;
const set = (id, species, moves) => ({ name: species, species, rivalsId: id, moves, level: 50, ability: "No Ability" });
const team = (prefix) => [
  set(`${prefix}1`, "Snorlax", ["bodyslam", "rest"]),
  set(`${prefix}2`, "Gengar", ["shadowball", "thunderbolt"]),
  set(`${prefix}3`, "Pikachu", ["thunderbolt", "quickattack"]),
];
function battle(doubles = false) {
  const b = new Battle({ formatid: toID(doubles ? "gen4doublescustomgame" : "gen4customgame") });
  b.setPlayer("p1", { name: "Egg", team: Teams.pack(team("a")) });
  b.setPlayer("p2", { name: "Foe", team: Teams.pack(team("b")) });
  // Packing drops our own field, so put the ids back on the sets.
  for (const side of b.sides) side.pokemon.forEach((m, i) => (m.set.rivalsId = `${side.id === "p1" ? "a" : "b"}${i + 1}`));
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  return b;
}
const knockOut = (b, mon) => {
  mon.hp = 0;
  mon.fainted = true;
  mon.status = "";
  b.p1.pokemonLeft--;
};
const player = () => ({ name: "Egg", party: [], items: Object.fromEntries(["revive", "maxrevive", "ether", "maxether", "elixir", "maxelixir"].map((k) => [k, 3])) });

test("Revives and Ethers are battle items", () => {
  for (const id of ["revive", "maxrevive", "revivalherb", "ether", "maxether", "elixir", "maxelixir"]) {
    assert.ok(ITEMS[id], id);
    assert.equal(battleUsable(id), true, id);
  }
});

test("a Revive brings a benched Pokémon back at half HP, a Max Revive at full, and it can be sent out", () => {
  const b = battle(), p = player(), [, gengar, pikachu] = b.p1.pokemon;
  assert.throws(() => prepareBattleItem(p, b, "p1", { item: "revive", id: "a2" }), /not fainted/);
  assert.throws(() => prepareBattleItem(p, b, "p1", { item: "revive", id: "a1" }), /not fainted|bench/);
  knockOut(b, gengar);
  knockOut(b, pikachu);
  assert.equal(b.p1.pokemonLeft, 1);
  lockBattleItem(p, b, "p1", { item: "revive", id: "a2" })();
  assert.equal(gengar.fainted, false);
  assert.equal(gengar.hp, Math.ceil(gengar.maxhp / 2));
  assert.equal(b.p1.pokemonLeft, 2);
  assert.equal(p.items.revive, 2);
  b.p2.choose("move 1");
  if (b.allChoicesDone()) b.commitChoices();
  assert.ok(b.choose("p1", "switch 2"), b.p1.choice.error);
  b.choose("p2", "move 1");
  assert.equal(b.p1.active[0], gengar);
  prepareBattleItem(p, b, "p1", { item: "maxrevive", id: "a3" })();
  assert.equal(pikachu.hp, pikachu.maxhp);
});

test("Ethers restore one move and Elixirs every move, without going over the maximum", () => {
  const b = battle(), p = player(), mon = b.p1.pokemon[0];
  assert.throws(() => prepareBattleItem(p, b, "p1", { item: "ether", id: "a1", move: "bodyslam" }), /already full/);
  const [slam, rest] = mon.baseMoveSlots;
  const slamMax = snapshot(b).party[0].moves[0].maxpp;
  assert.equal(slamMax, 15, "no PP Ups");
  slam.pp = 1;
  rest.pp = 0;
  assert.throws(() => prepareBattleItem(p, b, "p1", { item: "ether", id: "a1" }), /Choose a move/);
  prepareBattleItem(p, b, "p1", { item: "ether", id: "a1", move: "bodyslam" })();
  assert.equal(slam.pp, 11);
  assert.equal(rest.pp, 0);
  prepareBattleItem(p, b, "p1", { item: "maxether", id: "a1", move: "rest" })();
  assert.equal(rest.pp, rest.maxpp);
  slam.pp = 0;
  rest.pp = 0;
  prepareBattleItem(p, b, "p1", { item: "elixir", id: "a1" })();
  assert.deepEqual([slam.pp, rest.pp], [10, Math.min(10, rest.maxpp)]);
  prepareBattleItem(p, b, "p1", { item: "maxelixir", id: "a1" })();
  assert.deepEqual([slam.pp, rest.pp], [slam.maxpp, rest.maxpp]);
  assert.equal(snapshot(b).party[0].moves[0].pp, slam.maxpp);
});

test("in a double battle the move travels with the item choice, and one Revive per Pokémon", () => {
  assert.ok(validBattleChoice("item ether a1 bodyslam, move 1 1", true));
  assert.ok(validBattleChoice("item revive a3, move 1 1", true));
  const { engine, items } = splitItemChoice("item ether a1 bodyslam, move 1 1");
  assert.equal(engine, "pass, move 1 1");
  assert.deepEqual(items, [{ slot: 0, item: "ether", id: "a1", move: "bodyslam" }]);
  const b = battle(true), p = player(), mon = b.p1.pokemon[0], pikachu = b.p1.pokemon[2];
  mon.baseMoveSlots[0].pp = 0;
  knockOut(b, pikachu);
  assert.throws(() => prepareDoublesItems(p, b, "p1", splitItemChoice("item revive a3, item revive a3").items), /One Revive/);
  const turn = splitItemChoice("item ether a1 bodyslam, item revive a3");
  const commit = prepareDoublesItems(p, b, "p1", turn.items);
  assert.ok(chooseWithItems(b, "p1", turn.engine, turn.items, { commit: false }));
  commit();
  assert.equal(mon.baseMoveSlots[0].pp, 10);
  assert.equal(pikachu.fainted, false);
  assert.deepEqual([p.items.ether, p.items.revive], [2, 2]);
});
