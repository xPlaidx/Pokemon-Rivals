import test from "node:test";
import assert from "node:assert/strict";
import { gatherHeldItems, ensureItems } from "../shared/items.js";

const mon = (id, heldItem = null) => ({ id, species: "Pikachu", level: 10, xp: 0, heldItem });
const player = (extra = {}) => ({ name: "T", items: {}, party: [mon("a", "leftovers"), mon("b", "leftovers"), mon("c"), mon("d", "charcoal")], teamIds: ["a"], regionsOpen: [], ...extra });

test("Gather takes held items from several Pokémon into the bag", () => {
  const p = player(); ensureItems(p);
  const r = gatherHeldItems(p, ["a", "b", "c", "d"]);
  assert.equal(r.count, 3);
  assert.equal(p.items.leftovers, 2);
  assert.equal(p.items.charcoal, 1);
  assert.ok(p.party.every((c) => !c.heldItem));
});
test("Gather skips Pokémon away on an expedition and rejects when nothing can be gathered", () => {
  const p = player({ idleExpedition: { active: true, ids: ["a"] } }); ensureItems(p);
  assert.throws(() => gatherHeldItems(p, ["c"]), /holding an item/);
  assert.throws(() => gatherHeldItems(p, []), /Choose Pokémon/);
  assert.throws(() => gatherHeldItems(p, ["zzz"]), /owned/);
});
