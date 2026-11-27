import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { areasOf, areaFor, assertArea, tablesFor } from "../shared/expeditions.js";
import { levelUpEvolution } from "../shared/pokemon-growth.js";
import { speciesData } from "../shared/game-data.js";
import { areaUnlocked } from "../shared/trainer-progress.js";
import progress from "../shared/data/region-progress.json" with { type: "json" };

const areas = areasOf("sinnoh");

test("every Sinnoh place has a scene, sane wild tables and a journey gate", () => {
  assert.ok(areas.length >= 80);
  assert.equal(new Set(areas.map((a) => a.id)).size, areas.length);
  for (const a of areas) {
    assert.ok(existsSync(new URL(`../public/emerald/scenes/${a.id}.png`, import.meta.url)), a.id);
    for (const t of a.tables) {
      assert.ok(t.slots.length, `${a.id} ${t.method}`);
      for (const s of t.slots) {
        assert.ok(speciesData(s.species), `${a.id} ${s.species}`);
        assert.ok(s.minLevel >= 1 && s.maxLevel >= s.minLevel && s.maxLevel <= 100, `${a.id} ${s.species} ${s.minLevel}-${s.maxLevel}`);
      }
      if (t.method === "land") assert.equal(t.slots.reduce((n, s) => n + s.weight, 0), 100, a.id);
    }
  }
  for (const b of progress.sinnoh.badges) assert.ok(areaFor(b.gym), b.gym);
  assert.ok(tablesFor("sinnoh-route-201", "land", "night").length);
});

test("Sinnoh stays closed until it is opened", () => {
  const closed = { regionsOpen: ["johto", "hoenn"], badges: [] };
  assert.throws(() => assertArea("sinnoh-route-201", "land", closed), /coming soon/);
  assert.ok(assertArea("sinnoh-route-201", "land", { regionsOpen: ["sinnoh"], badges: [] }));
  assert.equal(areaUnlocked({ regionsOpen: ["sinnoh"], badges: [] }, areaFor("sinnoh-route-217")), false);
});

test("Leafeon, Glaceon, Magnezone and Probopass evolve at their places", () => {
  const p = { regionsOpen: ["sinnoh"] };
  const at = (species, place, extra = {}) => levelUpEvolution({ species, level: 35, friendship: 0, ...extra }, 12, p, place)?.target;
  assert.equal(at("Eevee", "sinnoh-eterna-forest"), "Leafeon");
  assert.equal(at("Eevee", "sinnoh-route-217"), "Glaceon");
  assert.equal(at("Magneton", "sinnoh-mt-coronet"), "Magnezone");
  assert.equal(at("Nosepass", "sinnoh-mt-coronet"), "Probopass");
  assert.equal(at("Magneton", "route-1"), undefined);
  assert.equal(levelUpEvolution({ species: "Eevee", level: 35, friendship: 0 }, 12, { regionsOpen: [] }, "sinnoh-eterna-forest"), undefined);
});
