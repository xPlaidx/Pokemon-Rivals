import test from "node:test";
import assert from "node:assert/strict";
import { stampRegion, caughtRegion, currentRegion } from "../shared/caught-region.js";
import { recordCatch } from "../shared/trainer-actions.js";

test("a Pokémon gets the region of the place it was caught, once", () => {
  const p = { party: [], pokedex: { seen: [], caught: [] } };
  const c = { id: "a", species: "Pidgey", area: "route-1" };
  recordCatch(p, c);
  assert.equal(c.region, "kanto");
  // Never changed afterwards (a traded Pokémon keeps the region it was caught in).
  c.region = "johto";
  stampRegion(p, c, "route-1");
  assert.equal(c.region, "johto");
});

test("without a known place it takes the current region; old saves count as Kanto", () => {
  assert.equal(currentRegion({}), "kanto");
  assert.equal(stampRegion({ currentRegion: "johto" }, { species: "Togepi" }).region, "johto");
  assert.equal(stampRegion({}, { species: "Togepi" }, "nowhere").region, "kanto");
  assert.equal(caughtRegion({ species: "Rattata" }), "kanto");
});
