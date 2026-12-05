import { test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { gatherHeldItems, planHeldGather } from "../shared/items.js";
import { STACK_MAX } from "../shared/stack.js";

function fixture() {
  const { store } = setup();
  const p = JSON.parse(store.getItem(GUEST_KEY)).player;
  const own = p.party[0];
  p.items = { oranberry: STACK_MAX - 1, sitrusberry: 0 };
  p.party = [
    { ...own, heldItem: "oranberry" },
    { ...own, id: "oran-2", heldItem: "oranberry" },
    { ...own, id: "sitrus-1", heldItem: "sitrusberry" },
    { ...own, id: "away", heldItem: "sitrusberry" },
  ];
  p.idleExpedition = { team: [{ id: "away" }] };
  return p;
}

test("gathering previews the exact quantities without modifying held items or Bag space", () => {
  const p = fixture();
  const before = structuredClone(p);
  const ids = p.party.map(c => c.id);
  const preview = planHeldGather(p, ids);
  assert.deepEqual(preview.gathered, { oranberry: 1, sitrusberry: 1 });
  assert.equal(preview.count, 2);
  assert.equal(preview.skipped, 2);
  assert.deepEqual(p, before);
  const expected = Object.fromEntries(preview.transfers.map(({ id, item }) => [id, item]));
  assert.deepEqual(gatherHeldItems(p, ids, expected), { gathered: preview.gathered, count: 2, skipped: 2 });
  assert.deepEqual(p.party.map(c => c.heldItem), [null, "oranberry", null, "sitrusberry"]);
  assert.equal(p.items.oranberry, STACK_MAX);
});

test("changed contents and unknown selections do not partially transfer any held items", () => {
  const p = fixture();
  const ids = p.party.slice(0, 3).map(c => c.id);
  const expected = Object.fromEntries(planHeldGather(p, ids).transfers.map(({ id, item }) => [id, item]));
  p.items.oranberry = STACK_MAX;
  assert.throws(() => gatherHeldItems(p, ids, expected), /changed/);
  assert.throws(() => gatherHeldItems(p, [...ids, "missing"]), /owned/);
  assert.equal(p.items.sitrusberry, 0);
  assert.deepEqual(p.party.map(c => c.heldItem), ["oranberry", "oranberry", "sitrusberry", "sitrusberry"]);
});
