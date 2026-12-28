import test from "node:test";
import assert from "node:assert/strict";
import { areaFor, encounterFor } from "../shared/expeditions.js";

const additions = [
  ["johto-route-37", "land", "Murkrow", "night"],
  ["johto-mt-mortar", "land", "Tyrogue"],
  ["hoenn-route-117", "land", "Azurill"],
  ["hoenn-route-114", "land", "Zangoose"],
  ["hoenn-meteor-falls", "land", "Lunatone"],
  ["hoenn-meteor-falls", "land", "Beldum"],
  ["hoenn-route-119", "land", "Castform"],
  ...["old-rod", "good-rod", "super-rod"].map(method => ["hoenn-route-119", method, "Feebas"]),
];
test("approved rare species have a 2% chance in each applicable encounter table", () => {
  for (const [area, method, species, time] of additions) {
    const tables = areaFor(area).tables.filter(t => t.method === method && (!time || t.time === time));
    assert.ok(tables.length, area);
    for (const table of tables) {
      const total = table.slots.reduce((n, s) => n + s.weight, 0);
      assert.equal(table.slots.filter(s => s.species === species).reduce((n, s) => n + s.weight, 0) / total, 0.02, `${area} ${species}`);
    }
    const player = { regionsOpen: ["johto", "hoenn", "sinnoh"] };
    assert.equal(encounterFor(area, () => 0, { method, target: species, time, player }).species, species);
  }
  assert.ok(areaFor("johto-route-37").tables.filter(t => t.method === "land" && t.time !== "night").every(t => !t.slots.some(s => s.species === "Murkrow")));
});
