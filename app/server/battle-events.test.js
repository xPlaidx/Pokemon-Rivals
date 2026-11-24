import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { snapshot } from "../shared/battle.js";

const mon = (species, id, moves) => ({ name: species, species, level: 50, moves, ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M", rivalsId: id });

test("each hit is one damage event carrying that hit's own HP, and a foe's HP is a percentage", () => {
  const b = new Battle({ formatid: "gen3customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Persian", "a", ["furyswipes", "tackle"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["tackle", "rest"])] });
  for (let turn = 0; turn < 4 && !b.ended; turn++) {
    b.p1.choose("move 1");
    b.p2.choose("move 1");
    b.commitChoices();
  }
  const damage = snapshot(b, "p1").events.filter((e) => e.kind === "-damage");
  assert.ok(damage.length > 1);
  for (const e of damage) {
    assert.ok(Number.isFinite(e.hpAfter));
    if (e.target === "p2") assert.equal(e.maxhpAfter, 100); // a foe's exact HP never leaves the server
    else if (e.maxhpAfter !== undefined) assert.ok(e.maxhpAfter > 100); // your own Pokémon keep exact HP
  }
  // No hit appears twice: consecutive damage to one Pokémon always lowers (or, for healing-free turns, changes) its HP.
  for (let i = 1; i < damage.length; i++) {
    if (damage[i].target === damage[i - 1].target && damage[i].id === damage[i - 1].id + 1) assert.notEqual(damage[i].hpAfter, damage[i - 1].hpAfter);
  }
  // Fury Swipes landed four times in this battle; the log carries every hit twice but the events carry each hit once.
  const rawFoeHits = b.log.filter((l) => /^\|-damage\|p2a/.test(l)).length;
  assert.equal(damage.filter((e) => e.target === "p2").length * 2, rawFoeHits);
});

test("a Pokémon that switches in and is hit the same turn comes in with the HP it had, then loses it", () => {
  const b = new Battle({ formatid: "gen3customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Persian", "a", ["tackle"]), mon("Raichu", "r", ["tackle"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["tackle", "rest"])] });
  b.p1.choose("switch 2");
  b.p2.choose("move 1");
  b.commitChoices();
  const events = snapshot(b, "p1").events;
  const into = events.find((e) => e.kind === "switch" && /Raichu/.test(e.details || "") && e.id > 5);
  const hit = events.find((e) => e.kind === "-damage" && e.target === "p1" && e.id > into.id);
  assert.ok(into && hit);
  assert.ok(into.hpAfter > hit.hpAfter, "it arrives healthy and the hit lowers it");
  assert.equal(into.hpAfter, into.maxhpAfter);
  // The foe's switch-in HP is a percentage too.
  const foe = events.find((e) => e.kind === "switch" && e.actor === "p2");
  if (foe?.maxhpAfter !== undefined) assert.equal(foe.maxhpAfter, 100);
});
