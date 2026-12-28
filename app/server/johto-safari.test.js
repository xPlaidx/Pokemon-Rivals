import test from "node:test";
import assert from "node:assert/strict";
import expected from "../tests/fixtures/johto-safari-cartridge-species.json" with { type: "json" };
import { safariAreas, safariPool, SAFARI_MODES, startSafari, safariSearch } from "../shared/safari.js";
import { speciesAt, areaFor } from "../shared/expeditions.js";

const location = "johto-safari-zone";
const player = () => ({
  name: "Safari", simulated: true, tzOffset: 0, badges: [], tickets: 5,
  party: [{ id: "starter", species: "Squirtle", level: 5, xp: 0 }], teamIds: ["starter"],
  pokedex: { seen: [], caught: [] }, items: {},
});
const creature = (species, level) => ({ id: "wild", species, level, shiny: false });

test("all 153 cartridge Safari species are obtainable and visible to location discovery", () => {
  const actual = new Set(safariAreas(location).flatMap(area =>
    Object.keys(SAFARI_MODES).flatMap(mode => safariPool(area.id, mode, location).map(s => s.species))));
  assert.deepEqual([...actual].sort(), expected);
  const discoveries = new Set(speciesAt(areaFor(location)));
  assert.deepEqual(expected.filter(name => !discoveries.has(name)), []);
  assert.equal(safariAreas(location).length, 4);
});

test("the server and picker use the player's time of day for Johto Safari", () => {
  const morning = safariPool("grassland", "grass", location, "morning").map(s => s.species);
  const night = safariPool("grassland", "grass", location, "night").map(s => s.species);
  assert.ok(morning.includes("Nidoran-F"));
  assert.ok(!night.includes("Nidoran-F"));
  assert.ok(night.includes("Nidorina"));
  for (const [hour, species] of [[8, "Rattata"], [22, "Raticate"]]) {
    const p = player();
    startSafari(p, { location });
    safariSearch(p, { area: "grassland", mode: "grass" }, {
      creature, randomInt: () => 0, now: Date.UTC(2026, 10, 29, hour),
    });
    assert.equal(p.safari.encounter.mon.species, species);
  }
});

test("a saved Johto Safari run from the prior version resumes without a travel surcharge", () => {
  const p = player();
  startSafari(p, { location });
  p.safari.area = "center";
  p.safari.report.searches = 1;
  safariSearch(p, { area: "grassland", mode: "grass" }, { creature, randomInt: () => 0 });
  assert.equal(p.safari.searches, 22);
  assert.equal(p.safari.area, "grassland");
});
