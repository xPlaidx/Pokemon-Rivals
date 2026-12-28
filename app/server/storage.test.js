import { test } from "node:test";
import assert from "node:assert/strict";
import {
  storageSlots,
  planStorageDrop,
  applyParty,
} from "../shared/storage.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const trainer = () => ({
  party: Array.from({ length: 8 }, (_, i) => ({
    id: String(i),
    species: i ? "Pidgey" : "Bulbasaur",
    level: 5,
    xp: 0,
  })),
  teamIds: ["0", "1"],
});
test("box and party drops transfer, swap, reorder and preserve exact placement", () => {
  const p = trainer();
  assert.deepEqual(storageSlots(p).slice(0, 6), ["2", "3", "4", "5", "6", "7"]);
  let plan = planStorageDrop(p, "2", "party", 2);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.deepEqual(p.teamIds, ["0", "1", "2"]);
  plan = planStorageDrop(p, "2", "box", 14);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.equal(p.boxSlots[14], "2");
  assert.deepEqual(p.teamIds, ["0", "1"]);
  plan = planStorageDrop(p, "3", "party", 0);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.deepEqual(p.teamIds, ["3", "1"]);
  assert.equal(p.boxSlots[1], "0");
  plan = planStorageDrop(p, "3", "box", 14);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.deepEqual(p.teamIds, ["2", "1"]);
  assert.equal(p.boxSlots[14], "3");
  plan = planStorageDrop(p, "3", "box", 9);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.equal(p.boxSlots[9], "3");
  assert.equal(p.boxSlots[14], null);
  plan = planStorageDrop(p, "1", "party", 0);
  applyParty(p, plan.ids, plan.boxSlots);
  assert.deepEqual(p.teamIds, ["1", "2"]);
  assert.deepEqual(storageSlots(JSON.parse(JSON.stringify(p))), p.boxSlots);
});
test("party limits, foreign IDs and invalid box placement cannot partially mutate a save", () => {
  const p = trainer();
  p.teamIds = ["0"];
  const before = JSON.stringify(p);
  assert.throws(() => planStorageDrop(p, "0", "box", 9), /at least one/);
  assert.equal(JSON.stringify(p), before);
  assert.throws(() => applyParty(p, ["0"], ["2", "2"]), /one box slot/);
  assert.equal(JSON.stringify(p), before);
  assert.throws(() => applyParty(p, ["0"], ["foreign"]), /owned/);
  assert.equal(JSON.stringify(p), before);
  assert.throws(() => applyParty(p, ["foreign"]), /owned/);
  assert.equal(JSON.stringify(p), before);
  p.teamIds = ["0", "1", "2", "3", "4", "5"];
  assert.throws(() => planStorageDrop(p, "6", "party"), /full/);
  const swap = planStorageDrop(p, "6", "party", 2);
  applyParty(p, swap.ids, swap.boxSlots);
  assert.equal(p.teamIds.length, 6);
  assert.equal(p.teamIds[2], "6");
  assert.ok(p.boxSlots.includes("2"));
});
test("local guest persists slot placement and party order after reload", () => {
  let saved;
  const storage = {
    getItem: () => saved || null,
    setItem: (_k, v) => (saved = v),
  };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const data = JSON.parse(saved),
    base = data.player.party[0];
  data.player.party.push({ ...base, id: "pika", species: "Pikachu" });
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  let p = client.api("me");
  let plan = planStorageDrop(p, "pika", "party", 1);
  p = client.api("party", plan);
  plan = planStorageDrop(p, "pika", "box", 18);
  client.api("party", plan);
  const restored = createGuestClient(storage).api("me");
  assert.equal(restored.boxSlots[18], "pika");
  assert.equal(restored.teamIds.length, 1);
});

test("box names persist independently of party transfers; invalid edits reject atomically", async () => {
  const { renameBox } = await import("../shared/storage.js");
  const p = trainer();
  renameBox(p, 0, "  Kanto team  ");
  assert.equal(p.boxNames[0], "Kanto team");
  const before = structuredClone(p);
  for (const [index, name] of [
    [-1, "A"],
    [30, "A"],
    [0, ""],
    [0, "x".repeat(21)],
    [0, "bad\nname"],
    [0, {}],
  ]) {
    assert.throws(() => renameBox(p, index, name));
    assert.deepEqual(p, before);
  }
  const plan = planStorageDrop(p, "1", "box");
  applyParty(p, plan.ids, plan.boxSlots);
  assert.equal(p.boxNames[0], "Kanto team");
  const data = new Map(),
    storage = {
      getItem: (k) => data.get(k) || null,
      setItem: (k, v) => data.set(k, v),
    },
    client = createGuestClient(storage);
  client.start("Bulbasaur");
  client.api("box/name", { index: 0, name: "Favorites" });
  assert.equal(createGuestClient(storage).api("me").boxNames[0], "Favorites");
});

test("boxes are 6 by 4 and every player has 30 of them", async () => {
  const { storageSlots, BOX_SIZE, MIN_BOXES } = await import("../shared/storage.js");
  assert.equal(BOX_SIZE, 24);
  assert.equal(MIN_BOXES, 30);
  const p = trainer();
  assert.equal(storageSlots(p).length, 24 * 30);
});
