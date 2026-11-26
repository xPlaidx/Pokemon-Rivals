import { speciesData } from "./game-data.js";
import { baseSpeciesOf } from "./eggs.js";
import { releasePokemon } from "./storage.js";
import { daycareIds } from "./daycare.js";
import { STAT_KEYS } from "./individuals.js";
export const CANDIES_PER_RELEASE = 2;
export const EVS_PER_CANDY = 4;
// Updated accounts advertise their authoritative rate. Older account servers
// awarded three; local Guest/Simulated games use the current shared rule.
export const researchReleaseRate = (p) =>
  Number.isSafeInteger(p?.researchCandyRate) &&
  p.researchCandyRate > 0 &&
  p.researchCandyRate <= 100
    ? p.researchCandyRate
    : p?.guest || p?.simulated
      ? CANDIES_PER_RELEASE
      : 3;
export const candyFamily = (species) => baseSpeciesOf(species);
export const candyCount = (p, species) =>
  p.pokemonCandies?.[candyFamily(species)] || 0;
export function researchBlock(p, c) {
  if (!c) return "Choose an owned Pokémon.";
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active)
    return "Finish your battle or challenge first.";
  if (c.favorite) return "Remove this Pokémon from favorites first.";
  if ((p.teamIds || []).includes(c.id))
    return "Move this Pokémon into a box first.";
  if (daycareIds(p).includes(c.id))
    return "Take this Pokémon back from Day Care first.";
  if (
    [
      ...(p.idleExpedition?.team || []).map((x) => x.id),
      ...(p.idleExpedition?.away || []),
    ].includes(c.id)
  )
    return "This Pokémon is on an expedition.";
  return null;
}
export function researchCandyRewards(p, ids, rate = CANDIES_PER_RELEASE) {
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 100 ||
    new Set(ids).size !== ids.length
  )
    throw Error("Choose up to 100 different owned Pokémon.");
  const rewards = {};
  for (const id of ids) {
    const c = p.party.find((x) => x.id === id),
      why = researchBlock(p, c);
    if (why) throw Error(why);
    if (!speciesData(c.species)) throw Error("Unknown Pokémon.");
    const family = candyFamily(c.species);
    rewards[family] = (rewards[family] || 0) + rate;
  }
  return rewards;
}
export function releaseForResearch(p, ids) {
  const rewards = researchCandyRewards(p, ids);
  for (const [family, n] of Object.entries(rewards))
    if (!Number.isSafeInteger((p.pokemonCandies?.[family] || 0) + n))
      throw Error("Candy storage is full.");
  // Release validates held-item capacity before removing anything. Credit only
  // after it succeeds, keeping failed batches atomic and retries ownership-bound.
  releasePokemon(p, ids);
  p.pokemonCandies ??= {};
  for (const [family, n] of Object.entries(rewards))
    p.pokemonCandies[family] = (p.pokemonCandies[family] || 0) + n;
  return rewards;
}
// Releasing Pokémon from the boxes pays CANDIES_PER_RELEASE evolution-family candies each (no Oak trade any more).
// releasePokemon validates the whole batch first, so a refused release pays nothing.
export function releaseWithCandies(p, ids, closeGaps = false) {
  const species = new Map((p.party || []).map((c) => [c.id, c.species]));
  const count = releasePokemon(p, ids, closeGaps);
  p.pokemonCandies ??= {};
  const rewards = {};
  for (const id of ids) {
    const s = species.get(id);
    if (!s || !speciesData(s)) continue;
    const family = candyFamily(s);
    rewards[family] = (rewards[family] || 0) + CANDIES_PER_RELEASE;
    p.pokemonCandies[family] = (p.pokemonCandies[family] || 0) + CANDIES_PER_RELEASE;
  }
  return { count, rewards };
}
export function candyRoom(c, stat) {
  if (!STAT_KEYS.includes(stat)) return 0;
  const total = STAT_KEYS.reduce((n, k) => n + (c.evs?.[k] || 0), 0);
  return Math.max(0, Math.min(252 - (c.evs?.[stat] || 0), 510 - total));
}
export function usePokemonCandy(p, { id, stat, quantity = 1 } = {}) {
  const c = p.party.find((x) => x.id === id);
  if (!c || !STAT_KEYS.includes(stat))
    throw Error("Choose an owned Pokémon and an EV stat.");
  if (
    p.encounter ||
    p.gymRun?.active ||
    p.leagueRun?.active ||
    daycareIds(p).includes(id) ||
    [
      ...(p.idleExpedition?.team || []).map((x) => x.id),
      ...(p.idleExpedition?.away || []),
    ].includes(id)
  )
    throw Error("This Pokémon is busy. Finish its activity first.");
  const room = candyRoom(c, stat),
    stock = candyCount(p, c.species);
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > stock ||
    quantity > Math.ceil(room / EVS_PER_CANDY)
  )
    throw Error(
      "Choose candies within your stock and this Pokémon’s remaining EV room.",
    );
  c.evs = Object.fromEntries(STAT_KEYS.map((k) => [k, c.evs?.[k] || 0]));
  const amount = Math.min(room, quantity * EVS_PER_CANDY);
  c.evs[stat] += amount;
  p.pokemonCandies[candyFamily(c.species)] -= quantity;
  return amount;
}
