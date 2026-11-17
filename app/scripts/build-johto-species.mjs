/**
 * The Johto-only species (#152-251 that are not Kanto enhancements: Chikorita, Cyndaquil, Totodile, Hoothoot, Togepi, Marill...) as
 * shared/data/gen3-johto.json and pokedex-johto.json. They are part of the catalog for everyone so the code can run Johto, but
 * nothing offers them (Pokédex, eggs, trades, wild tables) until the player has opened Johto: see shared/johto-species.js.
 * Usage: node scripts/build-johto-species.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
const read = async (f) => JSON.parse(await readFile(new URL(`../shared/data/${f}`, import.meta.url)));
const later = await read("gen3-later.json"), dex = await read("pokedex-later.json"), enh = await read("gen3-enhancements.json");
const pokemon = Object.fromEntries(Object.entries(later.pokemon).filter(([id, s]) => s.number >= 152 && s.number <= 251 && !enh.ids.includes(id)));
const abilities = Object.fromEntries(Object.entries(later.abilities).filter(([, a]) => Object.values(pokemon).some((p) => p.abilities.includes(a.name))));
await writeFile(new URL("../shared/data/gen3-johto.json", import.meta.url), JSON.stringify({ notice: "Johto-only species, in the catalog for everyone but offered only once Johto is open. See scripts/build-johto-species.mjs.", ids: Object.keys(pokemon), pokemon, abilities }, null, 2) + "\n");
await writeFile(new URL("../shared/data/pokedex-johto.json", import.meta.url), JSON.stringify({ entries: Object.fromEntries(Object.keys(pokemon).map((id) => [id, dex.entries[id]])) }, null, 2) + "\n");
console.log(`${Object.keys(pokemon).length} Johto-only species`);
