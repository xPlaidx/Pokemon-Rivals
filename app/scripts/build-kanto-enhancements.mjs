/**
 * The Gen II additions that belong to Kanto's own Pokémon: the evolutions and baby forms of Kanto species (Crobat, Espeon,
 * Umbreon, Steelix, Scizor, Kingdra, Blissey, Porygon2, Bellossom, Politoed, Slowking, Hitmontop and the babies Pichu, Cleffa,
 * Igglybuff, Tyrogue, Smoochum, Elekid, Magby). They are live for everyone, Kanto players included; the other Johto and Hoenn
 * species stay hidden until their region opens. Writes shared/data/gen3-enhancements.json and pokedex-enhancements.json
 * from the later-region data (same pinned Emerald source).
 * Usage: node scripts/build-kanto-enhancements.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
const IDS = ["pichu", "cleffa", "igglybuff", "tyrogue", "smoochum", "elekid", "magby", "crobat", "espeon", "umbreon", "steelix", "scizor", "kingdra", "blissey", "porygon2", "bellossom", "politoed", "slowking", "hitmontop"];
const read = async (f) => JSON.parse(await readFile(new URL(`../shared/data/${f}`, import.meta.url)));
const later = await read("gen3-later.json"), dex = await read("pokedex-later.json");
const pokemon = Object.fromEntries(IDS.map((id) => [id, later.pokemon[id]]));
if (Object.values(pokemon).some((p) => !p)) throw Error("A Kanto enhancement species is missing from gen3-later.json");
const abilities = Object.fromEntries(Object.values(pokemon).flatMap((p) => p.abilities).map((name) => [name, null]));
const known = Object.fromEntries(Object.entries(later.abilities).filter(([, a]) => Object.values(pokemon).some((p) => p.abilities.includes(a.name))));
await writeFile(new URL("../shared/data/gen3-enhancements.json", import.meta.url), JSON.stringify({ notice: "Gen II evolutions and babies of Kanto species, live for everyone. See scripts/build-kanto-enhancements.mjs.", ids: IDS, pokemon, abilities: known }, null, 2) + "\n");
await writeFile(new URL("../shared/data/pokedex-enhancements.json", import.meta.url), JSON.stringify({ entries: Object.fromEntries(IDS.map((id) => [id, dex.entries[id]])) }, null, 2) + "\n");
console.log(`${IDS.length} species`);
