// The Gen 4 species and what they change for older families. Everything here belongs to Sinnoh: it is in the
// catalog for lookups, and nothing offers it until a player has opened Sinnoh.
import species from "./data/gen4-species.json" with { type: "json" };

export const GEN4_IDS = new Set(species.ids);
// Baby forms Gen 4 added in front of older families; breeding one needs the parent to hold the incense.
export const GEN4_BABIES = {
  Chansey: ["luckincense", "Happiny"],
  Chimecho: ["pureincense", "Chingling"],
  Mantine: ["waveincense", "Mantyke"],
  "Mr. Mime": ["oddincense", "Mime Jr."],
  Roselia: ["roseincense", "Budew"],
  Snorlax: ["fullincense", "Munchlax"],
  Sudowoodo: ["rockincense", "Bonsly"],
};
export const GEN4_BABY_OF = Object.fromEntries(Object.entries(GEN4_BABIES).map(([adult, [, baby]]) => [baby, adult]));
