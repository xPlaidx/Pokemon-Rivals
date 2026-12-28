import { speciesData } from "./game-data.js";
import { formSpecies } from "./forms.js";
const keys = ["hp", "atk", "def", "spa", "spd", "spe"];
// These are the same defaults supplied to the Gen III simulator for legacy saves.
export function valuesFor(c, dex, includeReferenceData = true) {
  const species = dex.species.get(formSpecies(c.species, c.form)),
    nature = dex.natures.get(c.nature || "Serious");
  const ivs = Object.fromEntries(keys.map((k) => [k, c.ivs?.[k] ?? 31]));
  const evs = Object.fromEntries(keys.map((k) => [k, c.evs?.[k] ?? 0]));
  const level = Math.min(100, c.level),
    stats = {};
  for (const k of keys) {
    const core = Math.floor(
      ((2 * species.baseStats[k] + ivs[k] + Math.floor(evs[k] / 4)) * level) /
        100,
    );
    stats[k] =
      k === "hp"
        ? species.num === 292 ? 1 : core + level + 10 // Shedinja's fixed HP, as in Emerald's CalculateMonStats.
        : Math.floor(
            (core + 5) *
              (nature.plus === k ? 1.1 : nature.minus === k ? 0.9 : 1),
          );
  }
  return {
    ...(includeReferenceData ? { referenceData: speciesData(c.species, c.form) } : {}),
    stats,
    baseStats: species.baseStats,
    ivs,
    evs,
    nature: c.nature || "Serious",
    height: species.heightm,
    weight: species.weightkg,
  };
}
