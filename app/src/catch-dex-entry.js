import { isRepeatCatch } from "../shared/catch-candy.js";
import { speciesData } from "../shared/game-data.js";

// Only a confirmed catch with a newly owned species earns the reveal. Comparing
// the existing player snapshots keeps this presentation compatible with older servers.
export function caughtDexEntry(before, after, pokemon) {
  if (typeof pokemon?.species !== "string") return null;
  const species = speciesData(pokemon.species);
  if (!species || !Array.isArray(before?.pokedex?.caught)
    || !after?.pokedex?.caught?.includes(species.id)
    || isRepeatCatch(before, pokemon.species)) return null;
  return { number: String(species.number).padStart(3, "0"), name: species.name };
}
