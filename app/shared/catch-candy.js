import { baseSpeciesOf } from "./eggs.js";
import { speciesData, speciesLabel } from "./game-data.js";

export const REPEAT_CATCHES_PER_RARE_CANDY = 5;

// Pokédex records use species IDs; also accept legacy display-name entries.
export function isRepeatCatch(p, species) {
  const data = speciesData(species);
  const name = data?.name ?? species;
  return (p.party || []).some((mon) => mon.species === name || mon.species === species)
    || !!p.pokedex?.caught?.includes(data?.id ?? species)
    || !!p.pokedex?.caught?.includes(name);
}

// One account-wide cycle, independent of hunt chains, species, or game day.
// Call only after a successful catch and before adding it to the Pokédex.
export function awardCatchCandy(p, species, repeat) {
  const none = { candy: 0, familyCandy: null };
  if (!repeat) return none;
  const previous = p.repeatCatchCandyProgress;
  const progress = Number.isInteger(previous) && previous > 0
    && previous < REPEAT_CATCHES_PER_RARE_CANDY ? previous : 0;
  p.repeatCatchCandyProgress = (progress + 1) % REPEAT_CATCHES_PER_RARE_CANDY;
  if (p.repeatCatchCandyProgress === 0) {
    p.items ??= {};
    p.items.rarecandy = (p.items.rarecandy || 0) + 1;
    return { ...none, candy: 1 };
  }
  const family = baseSpeciesOf(species);
  p.pokemonCandies ??= {};
  p.pokemonCandies[family] = (p.pokemonCandies[family] || 0) + 1;
  return { ...none, familyCandy: family };
}

export const familyCandyLabel = (family) => `${speciesLabel(family)} Family Candy`;
