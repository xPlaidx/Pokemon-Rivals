import test from "node:test";
import assert from "node:assert/strict";
import { areaFor, tablesFor } from "../shared/expeditions.js";

test("Kanto uses FireRed's tables exactly and adds LeafGreen-only Pokémon as extra slots", () => {
  const [land] = tablesFor("route-24", "land");
  const weight = (species) => land.slots.filter((s) => s.species === species).reduce((n, s) => n + s.weight, 0);
  assert.equal(tablesFor("route-24", "land").length, 1, "one table, not a FireRed and a LeafGreen one");
  assert.equal(land.version, "firered");
  assert.equal(weight("Oddish"), 25, "FireRed's slot is untouched");
  assert.equal(weight("Bellsprout"), 25, "LeafGreen's own weight, added on top");
  // Identical places are unchanged: Route 1 is just FireRed's two Pokémon at 50% each.
  const route1 = tablesFor("route-1", "land")[0];
  assert.equal(route1.slots.reduce((n, s) => n + s.weight, 0), 100);
  // No Kanto place keeps both versions as separate tables for the same map and method.
  for (const id of ["forest", "route-3", "pallet-town"]) {
    const keys = areaFor(id).tables.map((t) => `${t.method}:${t.map}`);
    assert.equal(new Set(keys).size, keys.length, id);
  }
});
