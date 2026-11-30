import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { snapshot } from "../shared/battle.js";

const mon = (species, id, moves) => ({ name: species, species, level: 50, moves, ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M", rivalsId: id });

test("each hit is one damage event carrying that hit's own HP, and a foe's HP is a percentage", () => {
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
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
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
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

import { applyImpact } from "../src/battle-hud.js";
test("each hit of a multi-hit move lowers the shown HP step by step, ending on the real HP", () => {
  const mon = (hp) => ({ id: "x", species: "Snorlax", hp, maxhp: 235 });
  const latest = { opponent: mon(155) }; // the battle state already holds the last hit
  let shown = { opponent: mon(235) };
  const seen = [];
  for (const hp of [222, 194, 180, 155]) {
    shown = applyImpact(shown, latest, "opponent", "hit", {}, hp / 235);
    seen.push(shown.opponent.hp);
  }
  assert.deepEqual(seen, [222, 194, 180, 155]);
  // The first hit of a KO'd or replaced Pokémon still empties its own bar rather than the newcomer's.
  const replaced = applyImpact({ opponent: mon(10) }, { opponent: { id: "y", species: "Pidgey", hp: 20, maxhp: 20 } }, "opponent", "hit", {}, 0);
  assert.equal(replaced.opponent.hp, 0);
  assert.equal(replaced.opponent.species, "Snorlax");
});

test("a multi-hit move says how many times it hit, after the hits", () => {
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 2] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Persian", "a", ["furyswipes"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["rest"])] });
  b.p1.choose("move 1");
  b.p2.choose("move 1");
  b.commitChoices();
  const events = snapshot(b, "p1").events;
  const hits = events.filter((e) => e.kind === "-damage" && e.target === "p2");
  const said = events.find((e) => e.kind === "message" && /^Hit \d+ time\(s\)!$/.test(e.text));
  assert.ok(hits.length > 1 && said, "a multi-hit move reports its hit count");
  assert.equal(said.text, `Hit ${hits.length} time(s)!`);
  assert.ok(said.id > hits.at(-1).id, "after the last hit");
});

import { residualNarration } from "../shared/battle.js";
test("damage that is not from a move says what caused it, and carries its own HP", () => {
  assert.equal(residualNarration("|-damage|p2a: Mankey|5/20|[from] Sandstorm".split("|"), "p1"), "Foe MANKEY is buffeted by the sandstorm!");
  assert.equal(residualNarration("|-damage|p1a: Pikachu|40/60 psn|[from] psn".split("|"), "p1"), "PIKACHU is hurt by poison!");
  assert.equal(residualNarration("|-damage|p1a: Pikachu|40/60|[from] Recoil".split("|"), "p1"), "PIKACHU is hit with recoil!");
  assert.equal(residualNarration("|-damage|p1a: Pikachu|40/60".split("|"), "p1"), null);
});
test("a Pokémon poisoned during the turn gets its own damage event with the reason and the HP it left", () => {
  const b = new Battle({ formatid: "gen4customgame", seed: [3, 4, 5, 6] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Gengar", "a", ["toxic", "tackle"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["tackle"])] });
  for (let i = 0; i < 3 && !b.ended; i++) {
    b.p1.choose("move 1");
    b.p2.choose("move 1");
    b.commitChoices();
  }
  const events = snapshot(b, "p1").events.filter((e) => e.kind === "-damage" && e.residual);
  assert.ok(events.length >= 1, "poison damage shows up as residual damage");
  for (const e of events) {
    assert.match(e.residualText, /poison/);
    assert.ok(Number.isFinite(e.hpAfter));
  }
});

test("a substitute is announced as doll events and flagged on the active Pokémon until it leaves", () => {
  const b = new Battle({ formatid: "gen3customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Persian", "a", ["substitute", "tackle"]), mon("Pikachu", "c", ["tackle"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["tackle", "splash"])] });
  const round = (c1, c2) => {
    b.p1.choose(c1);
    b.p2.choose(c2);
    b.commitChoices();
  };
  round("move 1", "move 2"); // Substitute; Snorlax splashes
  let view = snapshot(b, "p1");
  const start = view.events.find((e) => e.kind === "sub" && e.phase === "start");
  assert.equal(start.actor, "p1");
  assert.equal(start.actorSlot, "a");
  assert.equal(start.text, "PERSIAN made a SUBSTITUTE!");
  assert.equal(view.self.sub, true);
  assert.equal(snapshot(b, "p2").opponent.sub, true); // the foe sees the doll too
  assert.equal(view.opponent.sub, undefined);
  round("move 2", "move 1"); // Snorlax's Tackle hits the doll
  view = snapshot(b, "p1");
  const phases = view.events.filter((e) => e.kind === "sub").map((e) => e.phase);
  assert.ok(phases.includes("hit") || phases.includes("end"), `expected the doll to take a hit, got ${phases}`);
  const taken = view.events.find((e) => e.kind === "sub" && e.phase !== "start");
  assert.match(taken.text, /SUBSTITUTE/);
  // The doll took the Tackle: Persian's own HP only dropped once, to pay for it.
  assert.equal(view.events.filter((e) => e.kind === "-damage" && e.target === "p1").length, 1);
});

test("switching out clears the substitute flag", () => {
  const b = new Battle({ formatid: "gen3customgame", seed: [5, 6, 7, 8] });
  b.setPlayer("p1", { name: "Ann", team: [mon("Persian", "a", ["substitute"]), mon("Pikachu", "c", ["tackle"])] });
  b.setPlayer("p2", { name: "Bob", team: [mon("Snorlax", "b", ["splash"])] });
  b.p1.choose("move 1");
  b.p2.choose("move 1");
  b.commitChoices();
  assert.equal(snapshot(b, "p1").self.sub, true);
  b.p1.choose("switch 2");
  b.p2.choose("move 1");
  b.commitChoices();
  assert.equal(snapshot(b, "p1").self.sub, undefined);
  b.p1.choose("switch 2");
  b.p2.choose("move 1");
  b.commitChoices();
  assert.equal(snapshot(b, "p1").self.sub, undefined); // back on the field with no doll
});
