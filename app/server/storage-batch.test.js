import { test } from "node:test";
import assert from "node:assert/strict";
import { applyParty, BOX_SIZE, planBoxMove } from "../shared/storage.js";

function fixture() {
  const boxSlots = Array(BOX_SIZE * 3).fill(null);
  boxSlots[0] = "first";
  boxSlots[2] = "stay";
  boxSlots[BOX_SIZE] = "second";
  boxSlots[2 * BOX_SIZE] = "already";
  boxSlots[2 * BOX_SIZE + 2] = "other";
  return { teamIds: ["lead"], boxSlots, party: ["lead", ...boxSlots.filter(Boolean)].map(id => ({ id })) };
}

test("bulk box move uses open slots in storage order, preserving party and existing slots", () => {
  const p = fixture(), before = structuredClone(p);
  const plan = planBoxMove(p, ["second", "first", "already"], 2);
  assert.deepEqual(p, before);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.deepEqual(p.teamIds, ["lead"]);
  assert.deepEqual(p.boxSlots.slice(0, 3), [null, null, "stay"]);
  assert.equal(p.boxSlots[BOX_SIZE], null);
  assert.deepEqual(p.boxSlots.slice(2 * BOX_SIZE, 2 * BOX_SIZE + 4), ["already", "first", "other", "second"]);
});

test("insufficient room, party slots, or moving to the same box never partially moves", () => {
  const p = fixture();
  for (let i = 2 * BOX_SIZE + 3; i < 3 * BOX_SIZE; i++) {
    p.boxSlots[i] = "filler-" + i;
    p.party.push({ id: p.boxSlots[i] });
  }
  const before = structuredClone(p);
  assert.throws(() => planBoxMove(p, ["first", "second"], 2), /room/);
  assert.throws(() => planBoxMove(p, ["lead"], 2), /only boxed/);
  assert.throws(() => planBoxMove(p, ["first"], 0), /already/);
  assert.deepEqual(p, before);
});
