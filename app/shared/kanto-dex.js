// The Kanto Pokédex: the first 151 species. Kanto's own Gen II evolutions and babies (Crobat, Espeon, Pichu...) are live too and
// can be registered, but they are not part of the 151 that "Complete the Kanto Pokédex" asks for.
import base from "./data/gen3.json" with { type: "json" };
export const KANTO_DEX_IDS = new Set(Object.values(base.pokemon).filter((s) => s.number <= 151).map((s) => s.id));
export const kantoCaught = (p) => (p?.pokedex?.caught || []).filter((id) => KANTO_DEX_IDS.has(id)).length;
