import test from "node:test";
import assert from "node:assert/strict";
import { releasePokemon, storageSlots } from "../shared/storage.js";

const player = () => ({
  party: ["lead", "a", "b", "c", "d"].map((id) => ({ id, species: "Pidgey" })),
  teamIds: ["lead"],
  boxSlots: ["a", null, "b", "c", "d"],
  items: {},
});

test("releasing from Default leaves the space; releasing from a sorted view closes it and keeps the order", () => {
  const kept = player();
  releasePokemon(kept, ["b"]);
  assert.deepEqual(storageSlots(kept).slice(0, 5), ["a", null, null, "c", "d"]);
  const closed = player();
  releasePokemon(closed, ["b"], true);
  assert.deepEqual(storageSlots(closed).slice(0, 5), ["a", null, "c", "d", null], "later ones slide up; a gap you made yourself stays");
  assert.equal(storageSlots(closed).length % 24, 0);
});
