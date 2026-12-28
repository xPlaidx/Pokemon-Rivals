import test from "node:test";
import assert from "node:assert/strict";
import { encounterFor, areaFor } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";
import { rollWildHeld } from "../shared/wild-held.js";
import {
  abilityOf, leadMon, fieldContext, filterSlots, applyFieldTraits, heldBoost,
} from "../shared/field-abilities.js";
import { findFieldItem } from "../shared/field-finds.js";

const seq = (...v) => { let i = 0; return (n) => (i < v.length ? v[i++] : 0) % n; };
const slot = (species, lo, hi = lo) => ({ species, minLevel: lo, maxLevel: hi, weight: 10 });
const table = (...slots) => [{ method: "walk", slots }];
const species = (tables) => tables.flatMap((t) => t.slots.map((s) => s.species));

test("the lead is the first team member that is home, and its ability is read by name", () => {
  const p = { teamIds: ["a", "b"], party: [{ id: "a", species: "Pikachu", ability: "Static" }, { id: "b", species: "Rattata" }], idleExpedition: { away: ["a"] } };
  assert.equal(leadMon(p).id, "b");
  assert.equal(abilityOf({ ability: "Magnet Pull" }), "magnetpull");
  assert.equal(abilityOf({ species: "Pikachu" }), "static");
  assert.equal(fieldContext({ teamIds: ["b"], party: [{ id: "b", species: "Rattata", ability: "Guts" }] }), null);
});
test("Static and Magnet Pull pull Electric and Steel Pokémon half the time", () => {
  const t = table(slot("Rattata", 3), slot("Pikachu", 3), slot("Magnemite", 3));
  assert.deepEqual(species(filterSlots(t, { ability: "static" }, () => 0)), ["Pikachu", "Magnemite"]); // Magnemite is Electric too
  assert.deepEqual(species(filterSlots(t, { ability: "magnetpull" }, () => 0)), ["Magnemite"]);
  assert.equal(species(filterSlots(t, { ability: "static" }, () => 99)).length, 3);
  const none = table(slot("Rattata", 3), slot("Pidgey", 3));
  assert.equal(species(filterSlots(none, { ability: "static" }, () => 0)).length, 2);
});
test("Intimidate and Keen Eye skip wilds 5 or more levels under the lead", () => {
  const t = table(slot("Rattata", 3), slot("Pidgey", 10));
  assert.deepEqual(species(filterSlots(t, { ability: "keeneye", level: 12 }, () => 0)), ["Pidgey"]);
  assert.deepEqual(species(filterSlots(t, { ability: "intimidate", level: 5 }, () => 0)), ["Rattata", "Pidgey"]);
  assert.equal(species(filterSlots(t, { ability: "keeneye", level: 12 }, () => 99)).length, 2);
});
test("Pressure, Hustle and Vital Spirit choose the area's highest-level Pokémon", () => {
  const t = table(slot("Rattata", 3), slot("Pidgey", 10));
  for (const ability of ["pressure", "hustle", "vitalspirit"])
    assert.deepEqual(species(filterSlots(t, { ability }, () => 0)), ["Pidgey"]);
  assert.equal(species(filterSlots(t, { ability: "pressure" }, () => 50)).length, 2);
});
test("encounterFor uses the lead's ability on a real route", () => {
  const area = areaFor("route-1");
  assert.ok(area, "a Kanto route exists");
  const found = encounterFor(area.id, seq(0), { field: { ability: "pressure" } });
  assert.ok(found.species);
});
test("Synchronize copies the lead's Nature and Cute Charm picks the opposite gender", () => {
  const sync = applyFieldTraits({ species: "Rattata", nature: "Hardy" }, { ability: "synchronize", nature: "Timid" }, () => 0);
  assert.equal(sync.nature, "Timid");
  assert.equal(applyFieldTraits({ species: "Rattata", nature: "Hardy" }, { ability: "synchronize", nature: "Timid" }, () => 99).nature, "Hardy");
  assert.equal(applyFieldTraits({ species: "Rattata", gender: "M" }, { ability: "cutecharm", gender: "M" }, () => 0).gender, "F");
  assert.equal(applyFieldTraits({ species: "Rattata", gender: "F" }, { ability: "cutecharm", gender: "F" }, () => 0).gender, "M");
  assert.equal(applyFieldTraits({ species: "Rattata", gender: "M" }, { ability: "cutecharm", gender: "M" }, () => 99).gender, "M");
  // Genderless and single-gender species are never changed.
  assert.equal(applyFieldTraits({ species: "Magnemite", gender: "N" }, { ability: "cutecharm", gender: "M" }, () => 0).gender, "N");
  assert.equal(applyFieldTraits({ species: "Kangaskhan", gender: "F" }, { ability: "cutecharm", gender: "F" }, () => 0).gender, "F");
});
test("Compound Eyes raises the common item to 60% and the rare one to 20% for wild held items", () => {
  assert.ok(heldBoost({ ability: "compoundeyes" }));
  // Pikachu: Oran Berry 50, Light Ball 5. Plain: roll 40 is nothing; boosted it is Oran. Rare starts at 80.
  assert.equal(rollWildHeld("Pikachu", () => 40), null);
  assert.equal(rollWildHeld("Pikachu", () => 40, undefined, true), "oranberry");
  assert.equal(rollWildHeld("Pikachu", () => 90), "oranberry");
  assert.equal(rollWildHeld("Pikachu", () => 80, undefined, true), "lightball");
  assert.equal(rollWildHeld("Pikachu", () => 79, undefined, true), "oranberry");
  assert.equal(rollWildHeld("Snorlax", () => 0, undefined, true), "leftovers");
});
test("Pickup finds an item 10% of the time and Honey Gather 5%, only on their own lead", () => {
  const mk = (ability) => ({ teamIds: ["a"], party: [{ id: "a", species: "Meowth", ability }], items: {}, simulated: true });
  const roll = (p, ...v) => findFieldItem(p, seq(...v));
  assert.ok(roll(mk("Pickup"), 9, 0, 0, 0, 0));
  assert.equal(roll(mk("Pickup"), 10), null);
  assert.ok(roll(mk("Honey Gather"), 4, 0, 0, 0, 0));
  assert.equal(roll(mk("Honey Gather"), 5), null);
  assert.equal(roll(mk("Guts"), 0), null);
});
