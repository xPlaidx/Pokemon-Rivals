// Journal chains for the Shiny Dex. They appear once the first Shiny Charm is held (the Shiny Dex is unlocked),
// pay research points (never converted to money) and balls, and finishing a regional Shiny Dex pays a Shiny Legendary Egg.
import { SHINY_REGIONS, MASTER_REGIONS, shinyCount, shinyDexIds, shinyDexUnlocked, shinyDexesDone } from "./shiny-dex.js";

const NAMES = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" };
const ICON = { kanto: "Eevee", johto: "Togepi", hoenn: "Skitty", sinnoh: "Pachirisu" };
const ids = { kanto: "snotes", johto: "jsnotes", hoenn: "hsnotes", sinnoh: "psnotes" };
const reward = (i, last) =>
  last
    ? { ultra: 15, master: 1, tickets: 3, research: 800, shinyEggs: { tier: "legendary", n: 1 } }
    : [
        { great: 5, research: 60 },
        { great: 8, ultra: 3, research: 120 },
        { ultra: 6, tickets: 1, research: 250 },
        { ultra: 10, tickets: 2, research: 400, egg: "rare" },
      ][i];
const regionChain = (region) => {
  const total = shinyDexIds(region).length;
  return {
    id: ids[region],
    region,
    requires: shinyDexUnlocked,
    keepResearch: true,
    shiny: true,
    title: `${NAMES[region]} Shiny Dex`,
    blurb: `Own a shiny of each species in the ${NAMES[region]} Pokédex.`,
    species: ICON[region],
    value: (p) => shinyCount(p, region),
    steps: [10, 25, 50, 100, total].map((target, i) => ({
      target,
      text: i === 4 ? `Complete the ${NAMES[region]} Shiny Dex.` : `Own shinies of ${target} ${NAMES[region]} Pokémon.`,
      rewards: reward(i, i === 4),
    })),
  };
};
export const SHINY_CHAINS = [
  ...SHINY_REGIONS.map(regionChain),
  {
    id: "smaster",
    requires: shinyDexUnlocked,
    keepResearch: true,
    shiny: true,
    title: "Shiny Dex Master",
    blurb: "Complete every regional Shiny Dex.",
    species: "Mew",
    value: shinyDexesDone,
    steps: [{ target: MASTER_REGIONS.length, text: "Complete the Kanto, Johto and Hoenn Shiny Dexes.", rewards: { research: 3000, master: 2, tickets: 5 } }],
  },
];
