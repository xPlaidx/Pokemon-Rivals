import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuestClient } from "../src/guest.js";
import { battleSafeBlock, sameParty } from "../shared/battle-safe.js";
function memory() {
  const values = new Map();
  return { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, String(v)), removeItem: (k) => values.delete(k) };
}
test("eggs and stored Pokémon stay open in a battle, the party and Bag do not", () => {
  const p = { teamIds: ["a"], party: [{ id: "a" }, { id: "b" }, { id: "c", heldItem: "oranberry" }] };
  assert.equal(battleSafeBlock(p, "eggs/incubate", {}), null);
  assert.equal(battleSafeBlock(p, "daycare/collect", {}), null);
  assert.equal(battleSafeBlock(p, "pokemon/release", { ids: ["b"] }), null);
  assert.match(battleSafeBlock(p, "pokemon/release", { ids: ["a"] }), /party/);
  assert.match(battleSafeBlock(p, "pokemon/release", { ids: ["c"] }), /held items/);
  assert.match(battleSafeBlock(p, "daycare/deposit", { id: "a" }), /party/);
  assert.equal(battleSafeBlock(p, "daycare/deposit", { id: "b" }), null);
  assert.match(battleSafeBlock(p, "mart/buy", {}), /battle/);
  assert.match(battleSafeBlock(p, "items/equip", {}), /battle/);
  assert.equal(sameParty(p, ["a"]), true);
  assert.equal(sameParty(p, ["a", "b"]), false);
});
test("a guest can manage eggs and rearrange storage mid-battle, but not the party", () => {
  const client = createGuestClient(memory());
  client.start("Bulbasaur");
  client.api("battle", {});
  const me = client.api("me");
  assert.doesNotThrow(() => client.api("eggs/reorder", { ids: [] }));
  assert.doesNotThrow(() => client.api("party", { ids: me.teamIds }));
  assert.throws(() => client.api("party", { ids: [] }), /battle/);
  assert.throws(() => client.api("mart/buy", { item: "potion", quantity: 1 }), /shopping/);
});
