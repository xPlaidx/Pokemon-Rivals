import test from "node:test";
import assert from "node:assert/strict";
import { FRIEND_TEAM_SIZE, friendPool, checkFriendTeam, fillFriendTeam } from "../shared/friend-battle.js";
import { snapshot } from "../shared/battle.js";
import { Battle } from "@pkmn/sim";

const mon = (id) => ({ id, species: "Pikachu", level: 20 });
const player = () => ({ party: ["a", "b", "c", "d", "e", "f"].map(mon), teamIds: ["a", "b", "c", "d", "f"], idleExpedition: { away: ["d"] } });

test("Singles and Triples need exactly three Pokémon and Doubles exactly four", () => {
  for (const style of ["singles", "ffa"]) assert.deepEqual(FRIEND_TEAM_SIZE[style], { min: 3, max: 3 });
  assert.deepEqual(FRIEND_TEAM_SIZE.doubles, { min: 4, max: 4 });
});
test("the party pool is the party in order including idle Pokémon; the collection pool adds the boxes", () => {
  assert.deepEqual(friendPool(player(), "party").map((c) => c.id), ["a", "b", "c", "d", "f"]);
  assert.deepEqual(friendPool(player(), "collection").map((c) => c.id), ["a", "b", "c", "d", "e", "f"]);
  assert.throws(() => friendPool(player(), "elsewhere"));
});
test("a team must be exactly three different Pokémon from the chosen source", () => {
  const p = player();
  assert.deepEqual(checkFriendTeam(p, ["a", "b", "c"], "singles", "party"), ["a", "b", "c"]);
  assert.deepEqual(checkFriendTeam(p, ["a", "b", "e", "f"], "doubles", "collection"), ["a", "b", "e", "f"]);
  assert.throws(() => checkFriendTeam(p, ["a", "b"], "singles"), /exactly 3/);
  assert.throws(() => checkFriendTeam(p, ["a", "b", "c"], "doubles"), /Doubles battles need exactly 4/, "an old client sending 3 for doubles");
  assert.throws(() => checkFriendTeam(p, ["a", "b", "c", "e", "f"], "doubles", "collection"), /exactly 4/);
  assert.throws(() => checkFriendTeam(p, ["a", "a", "b", "c"], "doubles"), /exactly 4/);
  assert.throws(() => checkFriendTeam(p, ["a", "b", "c", "e"], "singles", "collection"), /exactly 3/);
  assert.throws(() => checkFriendTeam(p, ["a", "b", "e"], "singles", "party"), /party/);
  assert.deepEqual(checkFriendTeam(p, ["a", "b", "d"], "singles", "collection"), ["a", "b", "d"], "idle Pokémon can fight competitively");
  assert.throws(() => checkFriendTeam(p, undefined, "singles"), /3 Pokémon/);
});
test("the picker keeps picks that are still in the new list and fills up to three", () => {
  const pool = friendPool(player(), "collection");
  assert.deepEqual(fillFriendTeam(pool, ["e", "zzz"], 3), ["e", "a", "b"]);
  assert.deepEqual(fillFriendTeam(pool.slice(0, 2), [], 3), ["a", "b"], "a short pool stays short");
});
test("a battle snapshot lists each side's balls, grey once fainted", () => {
  const set = (n, id) => ({ name: n, species: n, level: 50, moves: ["tackle"], ability: "No Ability", nature: "Hardy", evs: {}, ivs: {}, gender: "M", rivalsId: id });
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "A", team: [set("Pikachu", "1"), set("Rattata", "2"), set("Pidgey", "3")] });
  b.setPlayer("p2", { name: "B", team: [set("Geodude", "4"), set("Zubat", "5"), set("Machop", "6")] });
  assert.deepEqual(snapshot(b, "p1").selfBalls, ["ok", "ok", "ok"]);
  b.p1.pokemon[1].faint();
  assert.deepEqual(snapshot(b, "p1").selfBalls, ["ok", "fainted", "ok"]);
  assert.deepEqual(snapshot(b, "p2").opponentBalls, ["ok", "fainted", "ok"]);
});
