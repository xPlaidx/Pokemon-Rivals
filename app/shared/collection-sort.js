// How the sorted Collection views order Pokémon. They only change what is shown: the saved box layout is never rearranged.
import { speciesData, speciesLabel } from "./game-data.js";
import { trainedEVs } from "./build-training.js";
import { EV_STAT_MAX } from "./ev-limits.js";
import { STAT_KEYS } from "./individuals.js";

// A stat with no saved IV counts as 31, as it does in battle.
const ivsOf = (c) => STAT_KEYS.map((k) => c.ivs?.[k] ?? 31);
export const MAX_IV_TOTAL = STAT_KEYS.length * 31;
export const ivTotal = (c) => ivsOf(c).reduce((sum, v) => sum + v, 0);
// Full training is the earned EV bank, never the currently allocated 510-EV spread.
export const isEVMax = (c) => !!c && Object.values(trainedEVs(c)).every(v => v === EV_STAT_MAX);
export const isIVMax = (c) => !!c && ivsOf(c).every(v => v === 31);
export const matchesTraining = (c, evMax = false, ivMax = false) =>
  !!c && (!evMax || isEVMax(c)) && (!ivMax || isIVMax(c));
const perfectIvs = (c) => ivsOf(c).filter((v) => v === 31).length;
// Higher total first; then more perfect IVs, then the higher level.
const byIvs = (a, b) =>
  ivTotal(b) - ivTotal(a) || perfectIvs(b) - perfectIvs(a) || (b.level || 0) - (a.level || 0) || String(a.id).localeCompare(String(b.id));

export const sortByIvs = (list) => [...list].sort(byIvs);
// A to Z by species, the better IVs first within each species.
export const sortBySpecies = (list) =>
  [...list].sort((a, b) => speciesLabel(a.species).localeCompare(speciesLabel(b.species)) || byIvs(a, b));

// Idle expedition fit: how many of a Pokémon's types suit the place (1 = Good Fit, 2 = Great Fit). "Best Fit" keeps Good and Great.
export const expeditionFit = (c, favored = []) => speciesData(c.species, c.form).types.filter((t) => favored.includes(t)).length;
export const isBestFit = (c, favored = []) => expeditionFit(c, favored) > 0;
