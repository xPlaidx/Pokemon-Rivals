// Who you send on an idle expedition matters. Pokémon whose type matches the area's wild Pokémon earn a little more
// EXP, and some types bring a perk of their own. Every bonus is capped, so sending six of one type cannot break the
// game; the real cost is that the Pokémon you send are away and cannot be used in active play.
import { tablesFor } from "./expeditions.js";
import { speciesData } from "./game-data.js";

export const CATCH_XP_MULTIPLIER = 0.5; // a catch pays half the EXP of a win, in active and idle play
export const IDLE_PARTY_MAX = 6; // an Expedition Party is at most one party of six
export const MATCH = { per: 0.05, cap: 4 }; // +5% EXP for each Pokémon matching the area, up to 4
export const PERKS = [
  { id: "trainer", types: ["Normal", "Fighting"], label: "Catch rate", per: 0.06, cap: 3 },
  { id: "forager", types: ["Grass", "Water", "Bug"], label: "Extra item finds", per: 0.1, cap: 3 },
  { id: "scout", types: ["Psychic", "Flying"], label: "Rarer Pokémon", per: 0.15, cap: 3 },
];
export const NO_BONUS = Object.freeze({ xp: 1, catch: 1, find: 0, rare: 0, favored: [], match: 0, perks: [] });
const typesOf = (species) => speciesData(species)?.types || [];
const matchType = (types, eligible) => types.some((type) => eligible.includes(type));

// Keep picker labels separate from their rule IDs; eligibility uses the same
// species type lookup as the expedition reward calculation (not display form types).
export const IDLE_BONUS_FILTERS = Object.freeze([
  { id: "bonus-exp", label: "+EXP" },
  { id: "bonus-trainer", label: "+Catch" },
  { id: "bonus-forager", label: "+Items" },
  { id: "bonus-scout", label: "+Rare" },
]);
export const isIdleBonusFilter = (id) => IDLE_BONUS_FILTERS.some((filter) => filter.id === id);
export function matchesIdleBonusFilter(mon, id, favored = []) {
  const eligible = id === "bonus-exp" ? favored : PERKS.find((perk) => `bonus-${perk.id}` === id)?.types;
  return !!eligible && matchType(typesOf(mon?.species), eligible);
}

// The two types that make up most of the area's wild Pokémon.
export function favoredTypes(region, method, player) {
  const weight = new Map();
  for (const t of tablesFor(region, method, undefined, player))
    for (const s of t.slots) for (const type of typesOf(s.species)) weight.set(type, (weight.get(type) || 0) + s.weight);
  return [...weight].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([type]) => type);
}
// How common a species is in the area (a share between 0 and 1); lower means rarer.
export function rarityShare(region, method, species, player) {
  let mine = 0,
    total = 0;
  for (const t of tablesFor(region, method, undefined, player))
    for (const s of t.slots) {
      total += s.weight;
      if (s.species === species) mine += s.weight;
    }
  return total ? mine / total : 1;
}
export function idleBonus(team, region, method, player) {
  const favored = favoredTypes(region, method, player),
    mons = team.map((c) => typesOf(c.species));
  const match = Math.min(MATCH.cap, mons.filter((ts) => matchType(ts, favored)).length);
  const perks = PERKS.map((pk) => {
    const count = Math.min(pk.cap, mons.filter((ts) => matchType(ts, pk.types)).length);
    return { id: pk.id, label: pk.label, types: pk.types, count, percent: Math.round(count * pk.per * 100) };
  });
  const n = (id) => perks.find((x) => x.id === id).count;
  return {
    favored,
    match,
    xp: 1 + match * MATCH.per,
    catch: 1 + n("trainer") * PERKS[0].per,
    find: n("forager") * PERKS[1].per,
    rare: n("scout") * PERKS[2].per,
    perks,
  };
}
