// Species research (per evolution family, so evolved forms and starters can still be finished) and area mastery.
// Both are slow, permanent goals; only catches, hatches, wins and encounters recorded by the game count.
import { speciesData } from "./game-data.js";
import { baseSpeciesOf } from "./eggs.js";
import { areasOf, speciesAt } from "./expeditions.js";
import { areaEncounterCounts } from "./area-encounters.js";
import { openRegionsOf } from "./region-content.js";
import { grantRewards } from "./rewards.js";

// ── Species research ──
export const SPECIES_POINTS = { caught: 3, hatched: 3, defeated: 1, shiny: 30 };
export const SPECIES_RANK_POINTS = [10, 40, 100, 200, 350];
export const SPECIES_TOP_LEVEL = 50; // the last rank also needs a family member raised this high
export const SPECIES_RANK_REWARDS = [
  { money: 500, candy: 2 },
  { money: 1000, candy: 4 },
  { money: 2000, candy: 6, research: 50 },
  { money: 3000, candy: 10, research: 100 },
  { money: 5000, candy: 15, research: 200 },
];
// One-of-a-kind Pokémon cannot be studied over and over.
const SINGLE = new Set(["Articuno", "Zapdos", "Moltres", "Mewtwo", "Mew", "Raikou", "Entei", "Suicune", "Lugia", "Ho-Oh", "Celebi", "Regirock", "Regice", "Registeel", "Latias", "Latios", "Kyogre", "Groudon", "Rayquaza", "Jirachi", "Deoxys", "Uxie", "Mesprit", "Azelf", "Dialga", "Palkia", "Heatran", "Regigigas", "Giratina", "Cresselia", "Phione", "Manaphy", "Darkrai", "Shaymin", "Arceus"]);

export const researchFamily = (species) => {
  const name = speciesData(species)?.name;
  if (!name) return null;
  const family = baseSpeciesOf(name);
  return SINGLE.has(family) ? null : family;
};

// Every family the player has anything on, added up in one pass over the save.
function familyTotals(p) {
  const totals = new Map();
  const row = (family) => {
    if (!totals.has(family)) totals.set(family, { caught: 0, hatched: 0, defeated: 0, shiny: false, level: 0 });
    return totals.get(family);
  };
  for (const [species, counts] of Object.entries(p?.speciesLog || {})) {
    const family = researchFamily(species);
    if (!family) continue;
    const r = row(family);
    for (const k of ["caught", "hatched", "defeated"]) r[k] += counts[k] || 0;
  }
  for (const c of p?.party || []) {
    const family = researchFamily(c.species);
    if (!family) continue;
    const r = row(family);
    r.level = Math.max(r.level, c.level || 0);
    r.shiny ||= !!c.shiny;
  }
  return totals;
}

function viewOf(p, family, t) {
  const points = t.caught * SPECIES_POINTS.caught + t.hatched * SPECIES_POINTS.hatched + t.defeated * SPECIES_POINTS.defeated + (t.shiny ? SPECIES_POINTS.shiny : 0);
  const claimed = p?.speciesResearch?.[family] || 0;
  const raised = t.level >= SPECIES_TOP_LEVEL;
  const top = SPECIES_RANK_POINTS.length;
  let rank = SPECIES_RANK_POINTS.filter((need) => points >= need).length;
  if (rank === top && !raised) rank = top - 1;
  rank = Math.max(rank, claimed); // a claimed rank is never lost
  return { family, ...t, points, rank, claimed, ranks: top, raised, next: SPECIES_RANK_POINTS[Math.min(rank, top - 1)], ready: rank - claimed };
}

export function speciesResearch(p, species) {
  const family = researchFamily(species);
  if (!family) return null;
  return viewOf(p, family, familyTotals(p).get(family) || { caught: 0, hatched: 0, defeated: 0, shiny: false, level: 0 });
}
export const allSpeciesResearch = (p) => [...familyTotals(p)].map(([family, t]) => viewOf(p, family, t));
export const completedSpeciesResearch = (p) => Object.values(p?.speciesResearch || {}).filter((n) => n >= SPECIES_RANK_POINTS.length).length;

function addInto(total, given) {
  for (const [key, value] of Object.entries(given)) {
    if (key === "items") for (const [id, n] of Object.entries(value)) total.items = { ...total.items, [id]: (total.items?.[id] || 0) + n };
    else if (typeof value === "number") total[key] = (total[key] || 0) + value;
  }
}

// Claims every reached rank of one family, or of all families when none is named.
export function claimSpeciesResearch(p, species = null) {
  const views = species ? [speciesResearch(p, species)].filter(Boolean) : allSpeciesResearch(p);
  const ready = views.filter((v) => v.ready > 0);
  if (!ready.length) throw Error("No species research is ready to claim.");
  const total = {};
  for (const v of ready) {
    for (let rank = v.claimed; rank < v.rank; rank++) {
      const { candy, ...rewards } = SPECIES_RANK_REWARDS[rank];
      addInto(total, grantRewards(p, rewards));
      p.pokemonCandies ??= {};
      p.pokemonCandies[v.family] = (p.pokemonCandies[v.family] || 0) + candy;
      total.candy = (total.candy || 0) + candy;
    }
    p.speciesResearch = { ...p.speciesResearch, [v.family]: v.rank };
  }
  return total;
}

// ── Area mastery: as far as the weaker of two things, the share of its Pokémon you have caught and your encounters there ──
export const MASTERY_ENCOUNTERS = 150;
export const MASTERY_TIERS = [25, 50, 75, 100];
export const MASTERY_REWARDS = [{ money: 500 }, { money: 1000 }, { money: 2000 }, { money: 3000, research: 150 }];

function masteryOf(p, area, caught) {
  const species = speciesAt(area, p);
  if (!species.length) return null;
  const have = species.filter((name) => caught.has(speciesData(name)?.id)).length;
  const met = Object.values(areaEncounterCounts(p, area.id)).reduce((n, row) => n + (row.active || 0) + (row.idle || 0), 0);
  // Both count, so a full Pokédex alone does not hand over rewards for places never worked.
  const percent = Math.floor(100 * Math.min(have / species.length, Math.min(met, MASTERY_ENCOUNTERS) / MASTERY_ENCOUNTERS));
  const claimed = p?.areaMastery?.[area.id] || 0;
  const tier = Math.max(claimed, MASTERY_TIERS.filter((need) => percent >= need).length);
  return { id: area.id, name: area.name, region: area.region || "kanto", percent, have, total: species.length, encounters: met, claimed, tier, ready: tier - claimed };
}
const caughtSet = (p) => new Set(p?.pokedex?.caught || []);
const openAreas = (p) => openRegionsOf(p).flatMap((region) => areasOf(region));
export function areaMastery(p, areaId) {
  const area = openAreas(p).find((a) => a.id === areaId);
  return area ? masteryOf(p, area, caughtSet(p)) : null;
}
export function allAreaMastery(p) {
  const caught = caughtSet(p);
  return openAreas(p).map((area) => masteryOf(p, area, caught)).filter(Boolean);
}
export const masteredAreas = (p, region = null) =>
  Object.entries(p?.areaMastery || {}).filter(([id, n]) => n >= MASTERY_TIERS.length && (!region || id.startsWith(`${region}-`))).length;

export function claimAreaMastery(p, areaId = null) {
  const views = areaId ? [areaMastery(p, areaId)].filter(Boolean) : allAreaMastery(p);
  const ready = views.filter((v) => v.ready > 0);
  if (!ready.length) throw Error("No area mastery reward is ready to claim.");
  const total = {};
  for (const v of ready) {
    for (let tier = v.claimed; tier < v.tier; tier++) addInto(total, grantRewards(p, MASTERY_REWARDS[tier]));
    p.areaMastery = { ...p.areaMastery, [v.id]: v.tier };
  }
  return total;
}
