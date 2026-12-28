import test from "node:test";
import assert from "node:assert/strict";
import { canTeachChoice, moveLearnerMachines, moveOptionKey } from "../src/move-learner-machines.js";

const pokemon = { species: "Mewtwo" };
const all = (p, mon = pokemon, known = [], relearnable = []) => moveLearnerMachines(p, mon, new Set(known), new Set(relearnable));
const find = (options, id) => options.find((option) => option.item === id);

test("Move Learner offers owned or shop-unlocked compatible machines only", () => {
  const blocked = { items: { tm30: 2, hm04: 1, tmj03: 1 } };
  const owned = all(blocked);
  assert.equal(find(owned, "tm30").count, 2, "a Bag copy works even before shop unlock");
  assert.equal(find(owned, "tm30").shop, false);
  assert.equal(find(owned, "hm04").hm, true);
  assert.equal(find(owned, "tmj03"), undefined, "closed-region machine isn't usable");
  assert.equal(find(all({ items: {} }), "tm30"), undefined, "locked unowned TM isn't shown");
  const open = { simulated: true, items: {}, itemUnlocks: { tm28: false } };
  const offers = all(open);
  const shadow = find(offers, "tm30");
  assert.equal(shadow.count, 0);
  assert.equal(shadow.shop, true);
  assert.equal(shadow.price, 3000);
  assert.equal(find(offers, "tm28"), undefined, "authoritative Shop lock is respected");
  assert.equal(find(offers, "hm04"), undefined, "HMs do not become shop stock");
  assert.equal(find(all(open, { species: "Magikarp" }), "tm30"), undefined);
  assert.equal(find(all(open, pokemon, ["shadowball"]), "tm30"), undefined, "already equipped");
  assert.equal(canTeachChoice(shadow), false);
});

test("a remembered move can use its free path without losing the TM listing", () => {
  const machine = find(all({ simulated: true, items: {} }, pokemon, [], ["shadowball"]), "tm30");
  assert.equal(machine.relearn, true);
  assert.equal(canTeachChoice(machine), true);
  assert.notEqual(moveOptionKey(machine), moveOptionKey({ id: "shadowball" }));
});
