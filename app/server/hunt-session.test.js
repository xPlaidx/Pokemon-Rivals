import { test } from "node:test";
import assert from "node:assert/strict";
import { newHuntSession, recordHuntBattle, evYieldText } from "../src/hunt-session.js";
const before = { party: [{ id: "a", evs: { spe: 254 } }], research: 10, trainer: { xp: 20 }, money: 50 };
const after = { party: [{ id: "a", evs: { spe: 255 } }, { id: "caught", evs: { hp: 10 } }], research: 16, trainer: { xp: 23 }, money: 55 };
const rewards = { xp: [{ mon: { id: "a", species: "Pikachu" }, amount: 30 }], items: [{ id: "potion", name: "Potion", amount: 1 }] };
test("Hunt sums settled rewards and actual capped EV gains once per battle", () => {
  const original = newHuntSession("trainer", "Route 1");
  const first = recordHuntBattle(original, "one", "win", before, after, rewards);
  assert.equal(original.records.length, 0);
  assert.deepEqual(first.evs, { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 1 });
  assert.equal(first.research, 6); assert.equal(first.trainerXP, 3); assert.equal(first.money, 5);
  assert.equal(recordHuntBattle(first, "one", "win", before, after, rewards), first);
  const next = recordHuntBattle(first, "two", "catch", after, after, { xp: rewards.xp, items: [] }, { id: "caught", species: "Rattata", level: 4, shiny: true });
  assert.equal(next.records.length, 2); assert.equal(next.xp.a.amount, 60); assert.equal(next.items.potion.amount, 1);
  assert.equal(next.records[1].caught.shiny, true); assert.equal(next.evs.spe, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(next)), next);
});
test("flee and loss count without inventing XP, EVs or item rewards", () => {
  let s = newHuntSession("trainer", "Route 1");
  for (const outcome of ["flee", "loss"]) s = recordHuntBattle(s, outcome, outcome, after, after, {xp:[],items:[]});
  assert.deepEqual(s.records.map(r=>r.outcome), ["flee", "loss"]);
  assert.equal(Object.values(s.evs).reduce((a,b)=>a+b,0), 0);
  assert.deepEqual(s.xp, {}); assert.deepEqual(s.items, {});
});
test("EV indicator displays all positive source yields with friendly stat names", () => {
  assert.equal(evYieldText({spe:1}), "1 Speed");
  assert.equal(evYieldText({atk:1,spa:2}), "1 Attack · 2 Sp. Atk");
  assert.equal(evYieldText({hp:0}), "None");
  assert.equal(evYieldText(undefined), "None");
});
