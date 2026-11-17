// Split the staged Emerald import into the Hoenn roster used by the live catalog.
// Run after import-game-data.mjs and import-pokedex.py, using the pinned Emerald revision.
import { readFile, writeFile } from "node:fs/promises";
const data = (name) => new URL(`../shared/data/${name}.json`, import.meta.url);
const later = JSON.parse(await readFile(data("gen3-later")));
const dex = JSON.parse(await readFile(data("pokedex-later")));
const pokemon = Object.fromEntries(Object.entries(later.pokemon).filter(([, s]) => s.number >= 252 && s.number <= 386));
if (Object.keys(pokemon).length !== 135) throw Error("Expected all 135 Hoenn species");
for (const id of Object.keys(pokemon)) {
  if (!dex.entries[id]?.description) throw Error(`Missing Emerald Pokédex entry for ${id}`);
}
const names = new Set(Object.values(pokemon).flatMap((s) => s.abilities));
const abilities = Object.fromEntries(Object.entries(later.abilities).filter(([, a]) => names.has(a.name)));
await writeFile(data("gen3-hoenn"), JSON.stringify({
  notice: "Hoenn species from the pinned Emerald import. Offered only after Hoenn opens. See scripts/build-hoenn-species.mjs.",
  provenance: later.provenance,
  ids: Object.keys(pokemon), pokemon, abilities,
}, null, 2) + "\n");
await writeFile(data("pokedex-hoenn"), JSON.stringify({
  commit: dex.commit, sources: dex.sources,
  entries: Object.fromEntries(Object.keys(pokemon).map((id) => [id, dex.entries[id]])),
}, null, 2) + "\n");
console.log(`${Object.keys(pokemon).length} Hoenn species and Pokédex entries`);
