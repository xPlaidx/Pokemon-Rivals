// Goals for long-term players: far bigger than the ordinary chains, and several appear only once Johto, Hoenn or Sinnoh opens,
// so they take one to two regions to finish. They use the chain system (claiming, Claim All, Home) with `long: true`.
import { completedSpeciesResearch, masteredAreas } from "./field-research.js";

const caughtCount = (p) => p.pokedex?.caught?.length || 0;
const badges = (p) => (p.badges || []).length;
const legends = (p) => p.quests?.caughtLegends?.length || 0;

const step = (target, text, rewards) => ({ target, text, rewards });
const SMALL = { research: 600, tickets: 2, ultra: 10 };
const MIDDLE = { research: 1200, tickets: 3, ultra: 20, egg: "rare" };
const BIG = { research: 2500, tickets: 5, ultra: 30, egg: "legendary" };
const chain = (id, title, blurb, species, value, targets, say, extra = {}) => ({
  id, title, blurb, species, value, long: true, ...extra,
  steps: targets.map((target, i) => step(target, say(target), [SMALL, MIDDLE, BIG][i])),
});

export const LONG_CHAINS = [
  chain("lcatch", "Lifetime Collector", "Every wild catch you have ever made.", "Snorlax", (p) => p.quests?.totals?.catches || 0, [500, 1500, 4000], (n) => `Catch ${n.toLocaleString("en-US")} wild Pokémon.`),
  chain("lbattle", "Seasoned Battler", "Every Pokémon you have ever defeated.", "Machamp", (p) => p.quests?.totals?.defeats || 0, [1000, 3000, 7500], (n) => `Defeat ${n.toLocaleString("en-US")} Pokémon.`),
  chain("lresearch", "Species Scholar", "Finish species research on many families.", "Alakazam", completedSpeciesResearch, [3, 10, 30], (n) => `Complete species research for ${n} families.`),
  chain("lmaster", "Cartographer", "Master places all over the world.", "Pidgeot", (p) => masteredAreas(p), [5, 20, 50], (n) => `Master ${n} areas.`),
  chain("ljdex", "Two-Region Dex", "Fill the National Pokédex across regions.", "Togetic", caughtCount, [200, 260, 320], (n) => `Register ${n} Pokémon.`, { region: "johto" }),
  chain("ljbadges", "Sixteen Badges", "Gym badges from every region count.", "Ampharos", badges, [10, 13, 16], (n) => `Hold ${n} Gym badges.`, { region: "johto" }),
  chain("ljmaster", "Johto Cartographer", "Master Johto's places.", "Noctowl", (p) => masteredAreas(p, "johto"), [3, 10, 25], (n) => `Master ${n} areas in Johto.`, { region: "johto" }),
  chain("lhdex", "Three-Region Dex", "Close in on a full National Pokédex.", "Flygon", caughtCount, [340, 360, 375], (n) => `Register ${n} Pokémon.`, { region: "hoenn" }),
  chain("lhbadges", "Twenty-Four Badges", "Gym badges from every region count.", "Aggron", badges, [18, 21, 24], (n) => `Hold ${n} Gym badges.`, { region: "hoenn" }),
  chain("lhmaster", "Hoenn Cartographer", "Master Hoenn's places.", "Swellow", (p) => masteredAreas(p, "hoenn"), [3, 10, 25], (n) => `Master ${n} areas in Hoenn.`, { region: "hoenn" }),
  chain("lhlegend", "Legend Keeper", "Legendary Pokémon from every region.", "Salamence", legends, [10, 15, 19], (n) => `Catch ${n} legendary Pokémon.`, { region: "hoenn" }),
  chain("lsdex", "Four-Region Dex", "The National Pokédex reaches 493.", "Lucario", caughtCount, [420, 450, 470], (n) => `Register ${n} Pokémon.`, { region: "sinnoh" }),
  chain("lsbadges", "Thirty-Two Badges", "Gym badges from every region count.", "Garchomp", badges, [26, 29, 32], (n) => `Hold ${n} Gym badges.`, { region: "sinnoh" }),
  chain("lsmaster", "Sinnoh Cartographer", "Master Sinnoh's places.", "Staraptor", (p) => masteredAreas(p, "sinnoh"), [3, 10, 25], (n) => `Master ${n} areas in Sinnoh.`, { region: "sinnoh" }),
  chain("lslegend", "Myth Keeper", "Legends from four regions.", "Dialga", legends, [22, 26, 30], (n) => `Catch ${n} legendary Pokémon.`, { region: "sinnoh" }),
];
