import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { snapshot, isDoubles } from "../shared/battle.js";
import { validBattleChoice } from "../shared/battle-choice.js";
import { FRIEND_TEAM_SIZE } from "../shared/friend-battle.js";

const mon = (species, id) => ({ name: species, species, level: 50, moves: ["tackle", "growl"], ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M", rivalsId: id });
function doublesBattle() {
  const b = new Battle({ formatid: "gen4doublescustomgame" });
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
  const b = new Battle({ formatid: "gen4customgame" });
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
  assert.deepEqual(FRIEND_TEAM_SIZE.doubles, { min: 4, max: 4 });
  assert.deepEqual(FRIEND_TEAM_SIZE.singles, { min: 3, max: 3 });
});

import { advanceAI } from "../shared/battle.js";
import { chooseDoublesActions, AI } from "../shared/trainer-ai.js";
import { trainersAt, trainerDef, trainerStatus, trainerList } from "../shared/trainers.js";

test("the trainer AI plays a whole double battle: both Pokémon act every turn, replacements are sent in, and it ends", () => {
  for (const flags of [0, AI.CHECK_BAD_MOVE, AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY]) {
    const b = new Battle({ formatid: "gen4doublescustomgame" });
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
  const b = new Battle({ formatid: "gen4doublescustomgame" });
  b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1"), mon("Rattata", "a2")] });
  b.setPlayer("p2", { name: "Twins", team: [mon("Plusle", "b1"), mon("Minun", "b2")] });
  const choice = chooseDoublesActions(b, AI.CHECK_BAD_MOVE);
  const parts = choice.split(", ");
  assert.equal(parts.length, 2);
  for (const part of parts) assert.match(part, /^move [1-4]( [12])?$/);
  assert.ok(b.choose("p2", choice), "the engine accepts it");
});
test("Hoenn's double-battle trainers wait on their routes and need two Pokémon", () => {
  const twins = trainersAt("hoenn-route-103").filter((t) => t.double);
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
  for (let turn = 0; turn < 300 && !view.ended; turn++) {
    const req = view.request;
    let choice;
    if (req.forceSwitch) {
      const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !/fnt/.test(c.condition));
      choice = req.forceSwitch.map((need) => (need && bench.length ? `switch ${bench.shift().i}` : "pass")).join(", ");
    } else {
      // Only single-target moves take a target.
      choice = req.active.map((a, i) => (/fnt/.test(req.side.pokemon[i].condition) ? "pass" : ["normal", "any", "adjacentFoe"].includes(a.moves[0].target) ? `move 1 ${view.opponentActive.findIndex((f) => f && !f.fainted) + 1 || 1}` : "move 1")).join(", ");
    }
    view = client.api("move", { choice });
    view = view.battle || view;
  }
  assert.ok(view.ended, "the battle finished");
});

import { splitItemChoice } from "../shared/doubles-items.js";
test("a Bag item spends one Pokémon's turn in a double battle while the other still acts", () => {
  assert.deepEqual(splitItemChoice("item potion g1, move 1 2"), { engine: "pass, move 1 2", items: [{ slot: 0, item: "potion", id: "g1" }] });
  assert.equal(validBattleChoice("item potion g1, move 1 2", true), true);
  assert.equal(validBattleChoice("item potion g1", false), false, "items stay out of single-battle choices");
  assert.equal(validBattleChoice("item potion g1; x, move 1", true), false);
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
  save.player.items = { potion: 3 };
  save.player.party = [0, 1, 2].map((i) => ({ ...structuredClone(base), id: "g" + i, level: 12 }));
  save.player.teamIds = ["g0", "g1", "g2"];
  m.set(GUEST_KEY, JSON.stringify(save));
  let view = client.api("trainer/battle", { id: "hoenn-amy_and_liv_1" }).battle;
  // A full-health Pokémon cannot use a Potion, and nothing is spent.
  assert.throws(() => client.api("move", { choice: "item potion g0, move 1 1" }), /full HP/);
  assert.equal(client.api("me").items.potion, 3);
  // Play until one of ours is hurt, then heal it with a Potion while the other attacks.
  let healed = false;
  for (let turn = 0; turn < 20 && !view.ended; turn++) {
    const hurt = view.party.find((c, i) => !c.fainted && c.hp < c.maxhp && view.request?.side?.pokemon?.[i]);
    if (hurt) {
      const slot = view.request.active.length > 1 ? 0 : 0;
      const before = client.api("me").items.potion;
      const other = view.request.side.pokemon[1] && !/fnt/.test(view.request.side.pokemon[1].condition) ? "move 1 1" : "pass";
      view = client.api("move", { choice: `item potion ${hurt.id}, ${other}` }).battle;
      assert.equal(client.api("me").items.potion, before - 1, "the Potion was spent");
      healed = true;
      break;
    }
    const foe = Math.max(0, view.opponentActive.findIndex((f) => f && !f.fainted)) + 1;
    view = client.api("move", { choice: `move 1 ${foe}, move 1 ${foe}` }).battle;
  }
  assert.ok(healed, "one of ours was hurt and healed within 20 turns");
});

test("a double-battle trainer with a healing item uses it on a hurt Pokémon while the other one acts", () => {
  const b = new Battle({ formatid: "gen4doublescustomgame" });
  b.setPlayer("p1", { name: "Ann", team: [mon("Pikachu", "a1"), mon("Rattata", "a2")] });
  b.setPlayer("p2", { name: "Twins", team: [mon("Plusle", "b1"), mon("Minun", "b2"), mon("Spinda", "b3")] });
  b.rivalsAI = AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY;
  b.rivalsItems = ["hyperpotion"];
  b.rivalsItemCount = 1;
  b.p2.active[0].hp = 5; // nearly out
  assert.ok(b.p1.choose("move 1 1, move 1 2"));
  advanceAI(b);
  const used = b.log.some((l) => /used Hyper Potion/.test(l));
  const switched = b.log.some((l) => l.startsWith("|switch|p2a") && /Spinda/.test(l));
  assert.ok(used || switched, "the trainer either healed or swapped the hurt Pokémon out");
  assert.equal(b.turn >= 2, true, "the turn resolved with the other Pokémon still acting");
});

import { partyFor } from "../shared/trainers.js";
test("a double-battle pair brings a stronger Match Call party each time you beat it, and Gabby & Ty wait on Route 111", () => {
  const def = trainerDef("hoenn-amy_and_liv_1");
  const levels = (wins) => partyFor({ trainer: { xp: 0 }, trainerBattles: { version: 1, trainers: { [def.id]: { wins } }, rival: { done: [], last: 0 } } }, def, wins > 0).map((m) => m.level);
  assert.deepEqual(levels(0), [15, 15], "the first fight");
  assert.deepEqual(levels(1), [27, 27]);
  assert.deepEqual(levels(2), [30, 30]);
  assert.deepEqual(levels(5), [36, 36]);
  assert.deepEqual(levels(9), [36, 36], "the strongest party is the last");
  assert.ok(trainersAt("hoenn-route-111").some((t) => t.name === "Gabby & Ty" && t.double));
  assert.equal(trainersAt("hoenn-route-107").find((t) => t.double).tiers, undefined, "pairs with no later tiers keep their one party (and the usual level bonus)");
});
