// Writes shared/data/competitive-sets.json from the pkmn project's copy of Smogon's sets (https://data.pkmn.cc/sets/gen3.json;
// Gen 4: gen4.json when the game moves to Gen 4). Download the file first, then:
//   node scripts/build-competitive-sets.mjs /path/to/gen3.json     (run from the app folder)
// Only moves, items, Natures, EVs and abilities are kept. A move slot lists its options, best first; Hidden Power keeps its
// type as "hiddenpower:Ice". Adjustments for what this game has are made when the sets are shown (shared/build-advice.js).
import { readFileSync, writeFileSync } from "node:fs";
import { catalog, speciesData } from "../shared/game-data.js";

const source = process.argv[2];
if (!source) throw Error("Give the path to the downloaded sets file.");
const data = JSON.parse(readFileSync(source, "utf8"));
// Singles tiers, the one that matters most first. Doubles and Little Cup sets are left out.
const TIERS = ["ou", "uu", "ru", "nu", "pu", "zu", "ubers"];
const idOf = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const moveId = (name) => {
  const hp = /^Hidden Power (\w+)$/.exec(name);
  if (hp) return `hiddenpower:${hp[1]}`;
  const id = idOf(name);
  return catalog.moves[id] ? id : null;
};
const STATS = ["hp", "atk", "def", "spa", "spd", "spe"];
const MAX_SETS = 4;
const species = {};
for (const [name, formats] of Object.entries(data)) {
  const known = speciesData(name);
  if (!known) continue;
  const sets = [];
  for (const tier of TIERS)
    for (const [title, s] of Object.entries(formats[tier] || {})) {
      if (sets.length >= MAX_SETS) break;
      const moves = list(s.moves).map((slot) => list(slot).map(moveId).filter(Boolean)).filter((slot) => slot.length);
      const spread = list(s.evs)[0] || {};
      const evs = Object.fromEntries(STATS.filter((k) => Number.isInteger(spread[k]) && spread[k] > 0).map((k) => [k, Math.min(252, spread[k])]));
      if (!moves.length || !Object.keys(evs).length) continue;
      sets.push({ tier, name: String(title).slice(0, 40), moves, items: list(s.item).map(String), natures: list(s.nature).map(String), evs, abilities: list(s.ability).map(String) });
    }
  if (sets.length) species[known.id] = sets;
}
const out = { provenance: { source: "Smogon sets, as published by the pkmn project (pkmn/smogon)", url: "https://data.pkmn.cc/sets/gen3.json", generation: 3, built: new Date().toISOString().slice(0, 10) }, species };
writeFileSync("shared/data/competitive-sets.json", JSON.stringify(out) + "\n");
console.log(`${Object.keys(species).length} species, ${Object.values(species).reduce((n, s) => n + s.length, 0)} sets`);
