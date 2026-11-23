import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { snapshot, isDoubles } from "../shared/battle.js";
import { validBattleChoice } from "../shared/battle-choice.js";
import { FRIEND_TEAM_SIZE } from "../shared/friend-battle.js";

const mon = (species, id) => ({ name: species, species, level: 50, moves: ["tackle", "growl"], ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M", rivalsId: id });
function doublesBattle() {
  const b = new Battle({ formatid: "gen3doublescustomgame" });
  b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1"), mon("Rattata", "a2"), mon("Pidgey", "a3")] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Geodude", "b1"), mon("Zubat", "b2"), mon("Machop", "b3")] });
  return b;
}

test("a double battle puts two Pokémon on each side and the snapshot lists them by slot", () => {
  const b = doublesBattle();
  assert.equal(isDoubles(b), true);
  const snap = snapshot(b, "p1");
  assert.equal(snap.format, "doubles");
  assert.deepEqual(snap.selfActive.map((m) => m.species), ["Pikachu", "Rattata"]);
  assert.deepEqual(snap.opponentActive.map((m) => m.species), ["Geodude", "Zubat"]);
  assert.equal(snap.selfActive[0].hp, snap.selfActive[0].maxhp, "own HP is exact");
  assert.equal(snap.opponentActive[0].maxhp, 100, "the foe's HP is a percentage");
  assert.equal(snap.request.active.length, 2, "one move request per active Pokémon");
});
test("each trainer chooses an action for both Pokémon and the turn resolves with slot-aware events", () => {
  const b = doublesBattle();
  assert.ok(b.p1.choose("move 1 1, move 1 2"));
  assert.ok(b.p2.choose("move 1 1, move 1 1"));
  b.commitChoices?.();
  assert.ok(b.turn >= 2, "a turn was played");
  const events = snapshot(b, "p1").events.filter((e) => e.kind === "move");
  assert.ok(events.length >= 2 && events.every((e) => /^[ab]$/.test(e.actorSlot)), "moves name the acting slot");
  assert.ok(events.every((e) => /^[ab]$/.test(e.targetSlot)), "and the targeted slot");
});
test("single battles are unchanged", () => {
  const b = new Battle({ formatid: "gen3customgame" });
  b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1")] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Geodude", "b1")] });
  const snap = snapshot(b, "p1");
  assert.equal(snap.format, "singles");
  assert.equal(snap.selfActive, undefined);
  assert.equal(snap.self.species, "Pikachu");
});
test("choice strings: one action in singles, two in doubles, with optional targets", () => {
  assert.equal(validBattleChoice("move 2"), true);
  assert.equal(validBattleChoice("move 2, move 1"), false, "two actions need a double battle");
  assert.equal(validBattleChoice("move 1 2, switch 3", true), true);
  assert.equal(validBattleChoice("move 1 -1, pass", true), true);
  assert.equal(validBattleChoice("move 1", true), false, "a double battle needs both");
  assert.equal(validBattleChoice("move 9", false), false);
  assert.equal(validBattleChoice("move 1; rm -rf", false), false);
  assert.deepEqual(FRIEND_TEAM_SIZE.doubles, { min: 2, max: 4 });
});

import { advanceAI } from "../shared/battle.js";
import { chooseDoublesActions, AI } from "../shared/trainer-ai.js";
import { trainersAt, trainerDef, trainerStatus, trainerList } from "../shared/trainers.js";

test("the trainer AI plays a whole double battle: both Pokémon act every turn, replacements are sent in, and it ends", () => {
  for (const flags of [0, AI.CHECK_BAD_MOVE, AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY]) {
    const b = new Battle({ formatid: "gen3doublescustomgame" });
    b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1"), mon("Rattata", "a2"), mon("Pidgey", "a3"), mon("Machop", "a4")] });
    b.setPlayer("p2", { name: "Twins", team: [mon("Plusle", "b1"), mon("Minun", "b2")] });
    b.rivalsAI = flags;
    let turns = 0;
    while (!b.ended && turns < 80) {
      assert.ok(b.choose("p1", "default"), "the player can always choose");
      advanceAI(b);
      turns++;
    }
    assert.ok(b.ended, `the battle ends (flags ${flags}) within 80 turns, took ${turns}`);
  }
});
test("the AI aims each move at a living foe and never passes while it has Pokémon to act", () => {
  const b = new Battle({ formatid: "gen3doublescustomgame" });
  b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1"), mon("Rattata", "a2")] });
  b.setPlayer("p2", { name: "Twins", team: [mon("Plusle", "b1"), mon("Minun", "b2")] });
  const choice = chooseDoublesActions(b, AI.CHECK_BAD_MOVE);
  const parts = choice.split(", ");
  assert.equal(parts.length, 2);
  for (const part of parts) assert.match(part, /^move [1-4]( [12])?$/);
  assert.ok(b.choose("p2", choice), "the engine accepts it");
});
test("Hoenn's double-battle trainers wait on their routes and need two Pokémon", () => {
  const twins = trainersAt("hoenn-route-103");
  assert.equal(twins.length, 1);
  assert.equal(twins[0].name, "Amy & Liv");
  assert.equal(twins[0].double, true);
  assert.equal(twins[0].party.length, 2);
  const places = ["hoenn-route-104", "hoenn-route-107", "hoenn-route-109", "hoenn-route-113", "hoenn-route-114", "hoenn-route-117", "hoenn-route-121", "hoenn-route-123", "hoenn-route-124", "hoenn-route-125", "hoenn-route-131", "hoenn-mt-pyre", "hoenn-meteor-falls", "hoenn-abandoned-ship"];
  for (const place of places) assert.ok(trainersAt(place).some((t) => t?.double), place);
  assert.equal(trainerDef("hoenn-amy_and_liv_1").kind, "route");
});

import { createGuestClient, GUEST_KEY } from "../src/guest.js";
test("a Guest can fight a Hoenn double-battle trainer end to end", () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const save = JSON.parse(m.get(GUEST_KEY));
  const base = save.player.party[0];
  save.player.regionsOpen = ["johto", "hoenn"];
  save.player.regionChampions = ["johto"];
  save.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"], last: 0 } };
  save.player.trainer = { xp: 10_000_000 };
  save.player.tickets = 5;
  save.player.party = [0, 1, 2].map((i) => ({ ...structuredClone(base), id: "g" + i, level: 30 }));
  save.player.teamIds = ["g0", "g1", "g2"];
  m.set(GUEST_KEY, JSON.stringify(save));
  const started = client.api("trainer/battle", { id: "hoenn-amy_and_liv_1" });
  assert.equal(started.battle.format, "doubles");
  assert.equal(started.battle.selfActive.length, 2);
  assert.equal(started.battle.opponentActive.length, 2);
  let view = started.battle;
  for (let turn = 0; turn < 60 && !view.ended; turn++) {
    const req = view.request;
    let choice;
    if (req.forceSwitch) {
      const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !/fnt/.test(c.condition));
      choice = req.forceSwitch.map((need) => (need && bench.length ? `switch ${bench.shift().i}` : "pass")).join(", ");
    } else {
      choice = req.active.map((a, i) => (/fnt/.test(req.side.pokemon[i].condition) ? "pass" : `move 1 ${view.opponentActive.findIndex((f) => f && !f.fainted) + 1 || 1}`)).join(", ");
    }
    view = client.api("move", { choice });
    view = view.battle || view;
  }
  assert.ok(view.ended, "the battle finished");
});
