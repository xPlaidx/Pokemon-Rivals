import test from "node:test";
import assert from "node:assert/strict";
import { ivTotal, sortByIvs, sortBySpecies } from "../shared/collection-sort.js";

const mon = (id, species, iv, extra = {}) => ({ id, species, level: 5, ivs: { hp: iv, atk: iv, def: iv, spa: iv, spd: iv, spe: iv }, ...extra });
const ids = (list) => list.map((c) => c.id);

test("the IVs sort puts the highest total first, whatever the species or level", () => {
  const list = [mon("low", "Pidgey", 5, { level: 50 }), mon("top", "Rattata", 30), mon("mid", "Eevee", 15)];
  assert.deepEqual(ids(sortByIvs(list)), ["top", "mid", "low"]);
  assert.deepEqual(ids(list), ["low", "top", "mid"], "the saved order is not changed");
  assert.equal(ivTotal({}), 186, "missing IVs count as 31, as in battle");
});

test("equal totals go to the one with more perfect IVs, then the higher level", () => {
  const flat = mon("flat", "Eevee", 20);
  const perfect = mon("perfect", "Eevee", 20, { ivs: { hp: 31, atk: 9, def: 20, spa: 20, spd: 20, spe: 20 } });
  const older = mon("older", "Eevee", 20, { level: 9 });
  assert.deepEqual(ids(sortByIvs([flat, older, perfect])), ["perfect", "older", "flat"]);
});

test("the Species sort stays A to Z and shows the better IVs first within a species", () => {
  const list = [mon("p1", "Pidgey", 10, { level: 40 }), mon("e1", "Eevee", 3, { level: 60 }), mon("p2", "Pidgey", 28), mon("e2", "Eevee", 25)];
  assert.deepEqual(ids(sortBySpecies(list)), ["e2", "e1", "p2", "p1"]);
});

test("Best Fit keeps only Good and Great fits for the expedition's favored types", async () => {
  const { expeditionFit, isBestFit } = await import("../shared/collection-sort.js");
  const grass = { species: "Bulbasaur" }, // Grass / Poison
    fire = { species: "Charmander" };
  assert.equal(expeditionFit(grass, ["Grass", "Poison"]), 2); // Great Fit
  assert.equal(expeditionFit(grass, ["Grass"]), 1); // Good Fit
  assert.equal(expeditionFit(fire, ["Grass"]), 0);
  assert.equal(isBestFit(grass, ["Grass"]), true);
  assert.equal(isBestFit(fire, ["Grass"]), false);
  assert.equal(isBestFit(grass, []), false);
});
