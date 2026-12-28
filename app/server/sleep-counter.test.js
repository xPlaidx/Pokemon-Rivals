import test from "node:test";
import assert from "node:assert/strict";
import { syncConditionFromBattle } from "../shared/condition.js";

test("the turns of sleep left are saved after a battle, so the next one does not start the count again", () => {
  const p = { party: [{ id: "a", species: "Rattata", level: 5 }], teamIds: ["a"] };
  const mon = { set: { rivalsId: "a" }, moveSlots: [{ id: "tackle", pp: 30 }], hp: 12, maxhp: 20, status: "slp", statusState: { time: 3 } };
  syncConditionFromBattle(p, { kind: "wild", battle: { p1: { pokemon: [mon] } } }, 1000);
  assert.equal(p.party[0].cond.status, "slp");
  assert.equal(p.party[0].cond.sleepTime, 3);
  // Awake again: no counter is kept.
  syncConditionFromBattle(p, { kind: "wild", battle: { p1: { pokemon: [{ ...mon, status: "" }] } } }, 2000);
  assert.equal(p.party[0].cond.sleepTime, undefined);
});
