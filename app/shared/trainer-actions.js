import { recordLegacyPokemon } from "./trainer-legacy.js";
import { recordAreaCatch } from "./area-quests.js";
import { speciesData } from "./game-data.js";
import { MAX_SHINY_CHARMS, CHARM_MULTIPLIERS, charmMultiplier } from "./charms.js";
import { logMoment } from "./timeline.js";
import { stampRegion } from "./caught-region.js";
import { registerDex, addTrainerXP } from "./trainer-progress.js";
import { kantoAreas } from "./expeditions.js";
import { spendBudget } from "./active-budget.js";
export const pools = Object.fromEntries(
  kantoAreas.map((a) => [
    a.id,
    [...new Set(a.tables.flatMap((t) => t.slots.map((s) => s.species)))],
  ]),
);
pools.coast = pools["route-19"];
export function trackSpecies(p, species) {
  // Any species you have caught can be hunted, even if that one has since evolved, been traded or released.
  if (species !== null && !p.party.some((c) => c.species === species) && !(p.pokedex?.caught || []).includes(speciesData(species)?.id))
    throw Error("Choose a Pokémon you have already caught.");
  if (p.huntTarget !== species) breakChain(p);
  p.huntTarget = species;
  p.huntCatches ||= {};
}
export function encounterSpecies(p, pool, randomInt) {
  return pool.includes(p.huntTarget)
    ? p.huntTarget
    : pool[randomInt(pool.length)];
}
export function breakChain(p) {
  p.huntChain = null;
}
export function chainCountFor(p, species = p.huntTarget) {
  return species &&
    p.huntTarget === species &&
    p.huntChain?.species === species &&
    Number.isSafeInteger(p.huntChain.count) &&
    p.huntChain.count > 0
    ? p.huntChain.count
    : 0;
}
// A shiny-hunt chain also improves the Pokémon you find, as in the Poké Radar chains: 20 in a row guarantees 1 perfect
// (31) IV, 30 guarantees 2, 40 guarantees 3 and 100 guarantees 5. The perfect stats are picked at random.
export const chainPerfectIVs = (chain) => (chain >= 100 ? 5 : chain >= 40 ? 3 : chain >= 30 ? 2 : chain >= 20 ? 1 : 0);
export function applyChainIVs(p, mon, randomInt) {
  const n = chainPerfectIVs(chainCountFor(p, mon?.species));
  if (!n || !mon?.ivs) return mon;
  const open = Object.keys(mon.ivs).filter((k) => mon.ivs[k] < 31);
  for (let i = 0; i < n && open.length; i++) mon.ivs[open.splice(randomInt(open.length), 1)[0]] = 31;
  return mon;
}
export function recordCatch(p, c) {
  recordAreaCatch(p, { ...c, area: c.area || p.expeditionLocation });
  stampRegion(p, c, c.area || p.expeditionLocation);
  recordLegacyPokemon(p, "catch", c, { label: c.area || p.expeditionLocation });
  registerDex(p, c.species, true);
  if (c.shiny) logMoment(p, "shiny", { species: c.species });
  if (c.species === p.huntTarget) {
    p.huntChain = {
      species: c.species,
      count: chainCountFor(p, c.species) + 1,
    };
    p.huntCatches ||= {};
    p.huntCatches[c.species] = (p.huntCatches[c.species] || 0) + 1;
  } else breakChain(p);
}
export const SHINY_BASE = 8192;
export const CHAIN_CAP = 40;
export const SHINY_SCALE = 10;
export function shinyChance(chain = 0) {
  const count =
    Number.isSafeInteger(chain) && chain > 0 ? Math.min(CHAIN_CAP, chain) : 0;
  return SHINY_SCALE / (SHINY_BASE * SHINY_SCALE - 1948 * count);
}
// The Shiny Charm multiplies the final chance, so it stacks with the chain.
export const SHINY_CHARM_MULTIPLIER = 2;
export const hasShinyCharm = (p) => (p?.items?.shinycharm || 0) > 0;
export { MAX_SHINY_CHARMS, CHARM_MULTIPLIERS, charmMultiplier };
// However many charms and however long the chain, the shiny chance never gets better than 1 in 25.
export const SHINY_CEILING = 1 / 25;
export function shinyChanceFor(p, species) {
  const chance = shinyChance(chainCountFor(p, species));
  return Math.min(SHINY_CEILING, chance * charmMultiplier(p));
}
export function rollShiny(chance, randomInt) {
  // Denominators are represented in tenths: 10 / integerDenominator.
  // This samples the exact probability without rounding the displayed odds.
  return randomInt(Math.round(SHINY_SCALE / chance)) < SHINY_SCALE;
}

// catch = another copy of a species already caught; firstCatch = new Pokédex species.
// (10 / 20 / 6 before the research raise; see research-gain.js.)
export const RESEARCH_REWARDS = Object.freeze({
  catch: 15,
  firstCatch: 30,
  defeat: 5,
});
// A shiny-hunt chain pays research points for its first 40 catches only: catching the hunted species again after that
// pays none until the chain is broken and started over. Everything else a catch gives is unchanged.
export const HUNT_RESEARCH_CATCHES = 40;
export const huntResearchDone = (p, species) => chainCountFor(p, species) >= HUNT_RESEARCH_CATCHES;
// Active play spends hidden budgets (see active-budget.js); idle passes no
// `active` flag and is paid in full. Returns the research points paid.
export function awardWildResearch(p, reason, { active = false, capped = false } = {}) {
  const amount = RESEARCH_REWARDS[reason];
  if (typeof amount !== "number") throw Error("Unknown research reward.");
  if (active ? spendBudget(p, "trainerXp") : true)
    addTrainerXP(p, amount, "research");
  if (capped || !(active ? spendBudget(p, "research") : true)) return 0;
  p.research = (p.research || 0) + amount;
  return amount;
}
