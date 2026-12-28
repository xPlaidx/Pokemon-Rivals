import { holdHuntTrainerXp } from "./hunt-reward-bank.js";
import { bump } from "./research-extra.js";
import { ensureAreaQuests, rodEarned, rodQuestFor, ROD_LEVELS } from "./area-quests.js";
import { speciesData } from "./game-data.js";
import { areaFor, kantoAreas, areasOf, tablesFor, METHOD_NAMES } from "./expeditions.js";
import { regionOpen, regionChampion } from "./region-content.js";
import trainerData from "./data/trainers.json" with { type: "json" };
import regionData from "./data/region-progress.json" with { type: "json" };
import { logMoment } from "./timeline.js";
export const APPROACH_LEVELS = {
  land: 1,
  ...ROD_LEVELS,
};
// Surf opens with a Gym badge instead, as in FireRed: the Soul Badge (badge 5), which also gives HM03 Surf.
export const APPROACH_BADGES = { surf: 5 };
const APPROACH_ORDER = { land: 1, "old-rod": 3, "good-rod": 10, surf: 20, "super-rod": 20, "rock-smash": 35, dive: 40 };
// Hoenn field methods use its own badges; rods share quest and Trainer-level gates across regions.
export const HOENN_APPROACH_BADGES = { "rock-smash": "dynamo", surf: "balance", dive: "mind" };
export function approachBlock(p, method, area) {
  if (p?.simulated) return null;
  const required = APPROACH_LEVELS[method];
  if (required && trainerLevel(p || {}) < required) return `${METHOD_NAMES[method]} unlocks at Trainer Lv. ${required}.`;
  const region = area?.region || "kanto",
    rod = rodQuestFor(method, region);
  if (rod && region === "kanto") {
    if (p?.areaQuests && !rodEarned(p, method)) return `Complete ${rod.title.toLowerCase()} in ${rod.place} to receive the ${rod.name}.`;
  } else if (rod && !rodEarned(p, method, region))
    return `You need the ${rod.name}: complete “${rod.title}” in ${rod.place} (${rod.badges} badge${rod.badges === 1 ? "" : "s"}).`;
  // Johto's Rock Smash comes with the Plain Badge, as the story hands over its HM after Whitney.
  if (region === "johto" && method === "rock-smash" && !(p?.badges || []).includes("plain")) return `${METHOD_NAMES[method]} needs the Plain Badge.`;
  // Platinum: Rock Smash with the Coal Badge, Surf with the Fen Badge.
  if (area?.region === "sinnoh") {
    const badge = { "rock-smash": { id: "coal", name: "Coal Badge" }, surf: { id: "fen", name: "Fen Badge" } }[method];
    if (badge && !(p?.badges || []).includes(badge.id)) return `${METHOD_NAMES[method]} needs the ${badge.name}.`;
  } else if (area?.region === "hoenn") {
    const badge = regionData.hoenn.badges.find((b) => b.id === HOENN_APPROACH_BADGES[method]);
    if (badge && !(p?.badges || []).includes(badge.id)) return `${METHOD_NAMES[method]} needs the ${badge.name}.`;
  } else if (method === "surf") {
    const badge = area?.region === "johto" ? { id: "fog", name: "Fog Badge" } : { id: "soul", name: "Soul Badge" };
    if (!(p?.badges || []).includes(badge.id)) return `${METHOD_NAMES[method]} needs the ${badge.name}.`;
  }
  return null;
}
// Gym badges unlock Kanto in story order (see `badges` on each location).
export const BADGES = trainerData.gyms.map((g) => ({
  id: g.badge,
  name: g.badgeName,
  gym: g.id,
  leader: g.name,
  number: g.number,
}));
// Level caps: Pokémon cannot level past the strongest Pokémon of the next Gym
// leader you have not beaten (then the Champion; no cap once the League is won).
// Simulated accounts are capped the same way, by the badges they hold.
const aceLevel = (party) => Math.max(...party.map((m) => m.level));
const GYM_CAPS = trainerData.gyms.map((g) => aceLevel(g.party));
const champion = trainerData.rival.find((r) => r.kind === "champion");
const CHAMPION_CAP = Math.max(
  ...Object.values(champion.parties).map((party) => aceLevel(party)),
);
export function levelCap(p) {
  if (!p) return 100;
  if (p.trainerBattles?.rival?.done?.includes("champion")) return 100;
  const next = trainerData.gyms.findIndex((g) => !(p.badges || []).includes(g.badge));
  return next < 0 ? CHAMPION_CAP : GYM_CAPS[next];
}
// What the level cap is now and what beating the next leader raises it to.
export function capInfo(p) {
  if (!p) return null;
  if (p.trainerBattles?.rival?.done?.includes("champion")) return null;
  const next = trainerData.gyms.findIndex((g) => !(p.badges || []).includes(g.badge));
  if (next < 0)
    return { cap: CHAMPION_CAP, leader: "the Champion", raised: null };
  return {
    cap: GYM_CAPS[next],
    leader: trainerData.gyms[next].name,
    raised: next + 1 < GYM_CAPS.length ? GYM_CAPS[next + 1] : CHAMPION_CAP,
  };
}
export const badgeIds = (p) => [...new Set(p?.badges || [])];
export const badgeCount = (p) => badgeIds(p).length;
// Badges held from one region's own eight (Kanto's unless told otherwise); a later region's places open with its own.
const regionBadgeIds = (region) => (region === "kanto" ? BADGES.map((b) => b.id) : (regionData[region]?.badges || []).map((b) => b.id));
export const badgeCountIn = (p, region = "kanto") => badgeIds(p).filter((id) => regionBadgeIds(region).includes(id)).length;
export const hasAllBadges = (p) => BADGES.every(b => badgeIds(p).includes(b.id));
const gymNamed = (area) => kantoAreas.find((a) => a.id === area)?.name || area;
// Named field milestones may intentionally skip optional Gyms. Count-only
// milestones require the actual preceding regional badges, not interchangeable wins.
const travelBadgeIds = a => a.requiredBadges?.length ? a.requiredBadges : regionBadgeIds(a.region || "kanto").slice(0, a.badges || 0);
// Simulated accounts (testing) can travel anywhere.
export function areaUnlocked(p, area) {
  const a = typeof area === "string" ? areaFor(area) : area;
  // A place of a region the player has not opened is never open to them, whatever badges they hold.
  return !a || !!p?.simulated || (regionOpen(p, a.region) && (!a.requiresChampion || regionChampion(p, a.region)) && travelBadgeIds(a).every(id => badgeIds(p).includes(id)) && badgeCountIn(p, a.region || "kanto") >= (a.badges || 0));
}
export function lockText(area) {
  const a = typeof area === "string" ? areaFor(area) : area;
  if (a?.requiresChampion) return `Become ${a.region[0].toUpperCase() + a.region.slice(1)} Champion to unlock.`;
  if (a?.requiredBadges?.length) {
    const badges = a.region === "kanto" ? BADGES : regionData[a.region]?.badges || [];
    return `Requires ${a.requiredBadges.map(id => badges.find(b => b.id === id)?.name || id).join(" and ")}.`;
  }
  const gym = (a?.region && a.region !== "kanto" ? regionData[a.region]?.badges || [] : BADGES).find((b) => b.number === a?.badges);
  return gym
    ? `Beat ${gym.leader} at ${areaFor(gym.gym)?.name || gymNamed(gym.gym)} to unlock.`
    : "Earn more Gym badges to unlock.";
}
export function assertAreaUnlocked(p, id) {
  const a = areaFor(id);
  if (a && !areaUnlocked(p, a)) throw Error(lockText(a));
}
// Locations a badge count opens: those needing more than `before` and at most `after`.
export const areasUnlockedBetween = (before, after) =>
  typeof before === "object" && typeof after === "object"
    ? ["kanto", "johto", "hoenn", "sinnoh"].flatMap(areasOf).filter(a => !areaUnlocked(before, a) && areaUnlocked(after, a))
    : kantoAreas.filter((a) => (a.badges || 0) > before && (a.badges || 0) <= after);
// A location is "new" until the trainer opens it after a Gym win unlocked it.
export const isNewArea = (p, area) =>
  !p?.simulated &&
  (area.badges || 0) > 0 &&
  areaUnlocked(p, area) &&
  !(p?.areasSeen || []).includes(area.id);
// New places in every region the player has opened.
export const newAreas = (p) => ["kanto", "johto", "hoenn", "sinnoh"].filter((r) => regionOpen(p, r)).flatMap((r) => areasOf(r)).filter((a) => isNewArea(p, a));
export function markAreaSeen(p, id) {
  const a = areaFor(id);
  if (!a) throw Error("Unknown location.");
  p.areasSeen ??= [];
  if (!p.areasSeen.includes(a.id)) p.areasSeen.push(a.id);
}
// Encounter methods a trainer can use at a location, earliest unlock first.
export function fieldMethodUnlocks(p) {
  return Object.fromEntries(["kanto", "johto", "hoenn", "sinnoh"].map(region => [region, Object.keys(METHOD_NAMES).filter(method => !approachBlock(p, method, { region }))]));
}
export function unlockedMethods(area, p, online = false) {
  return Object.keys(METHOD_NAMES)
    .filter((m) => tablesFor(area.id, m, undefined, p).length > 0)
    .filter((m) => !approachBlock(p, m, area))
    .filter(m => {
      const authoritative = p?.fieldMethods?.[area.region || "kanto"];
      if (Array.isArray(authoritative)) return authoritative.includes(m);
      // Older account servers use the original rod levels. Until they expose
      // capabilities, do not offer a newly lowered unlock they would reject.
      const legacyLevel = { "old-rod": 5, "good-rod": 15, "super-rod": 30 }[m];
      return !online || p?.simulated || !legacyLevel || trainerLevel(p) >= legacyLevel;
    })
    .sort((a, b) => (APPROACH_ORDER[a] || 1) - (APPROACH_ORDER[b] || 1));
}
// Wild level range across every method the trainer has unlocked there, so
// unlocking a rod (or Surf) widens the range. null when nothing is unlocked.
export function unlockedLevelRange(area, p, online = false) {
  const levels = unlockedMethods(area, p, online).flatMap((m) =>
    tablesFor(area.id, m, undefined, p).flatMap((t) =>
      t.slots.flatMap((s) => [s.minLevel, s.maxLevel]),
    ),
  );
  return levels.length
    ? { min: Math.min(...levels), max: Math.max(...levels) }
    : null;
}
// Lowest Trainer level that unlocks any method at the location (null if none exist).
export function firstUnlockLevel(area) {
  const needs = Object.keys(METHOD_NAMES)
    .filter((m) => tablesFor(area.id, m).length > 0)
    .map((m) => APPROACH_LEVELS[m] || 1);
  return needs.length ? Math.min(...needs) : null;
}
// Deliberately slower than Pokémon growth: level 5 needs 1,800 EXP; level 100 needs 514,800.
// Trainer levels come 50 per region: Kanto Lv. 1-50, Johto 51-100, Hoenn 101-150. Each region's 50 levels
// use the same curve, sized to Kanto's content: everything Kanto offers once (trainers ~15k, Pokédex ~15k,
// goal chains ~10k, exploring and levelling ~6k) plus daily and weekly goals. Gym 8 asks Lv. 28 (~35k),
// the Champion Lv. 36 (~56k) and Lv. 50 (~106k) means Kanto is done with a few weeks of daily play.
export const LEVELS_PER_REGION = 50;
const regionCurve = (n) => 40 * (n - 1) ** 2 + 200 * (n - 1); // n = 1-50 within a region
export const trainerThreshold = (level) => {
  const region = Math.floor((level - 1) / LEVELS_PER_REGION),
    within = level - region * LEVELS_PER_REGION;
  return region * regionCurve(LEVELS_PER_REGION) + regionCurve(within);
};
// How many regions are open to this trainer: Kanto, then each next one once it exists in the app and the
// trainer is Champion of the one before. The Trainer level cap is 50 per region.
export function regionsUnlocked(p) {
  if (p?.simulated) return 1 + ["johto", "hoenn", "sinnoh"].filter((r) => (p?.regionsOpen || []).includes(r)).length;
  let n = 1;
  const champion = !!p?.trainerBattles?.rival?.done?.includes("champion");
  if (champion && (p?.regionsOpen || []).includes("johto")) n = 2;
  if (n === 2 && p?.regionChampions?.includes("johto") && p?.regionsOpen?.includes("hoenn")) n = 3;
  if (n === 3 && p?.regionChampions?.includes("hoenn") && p?.regionsOpen?.includes("sinnoh")) n = 4;
  return n;
}
export const trainerLevelCap = (p) => LEVELS_PER_REGION * regionsUnlocked(p);
export function trainerLevel(p) {
  let level = 1;
  const xp = p.trainer?.xp || 0,
    cap = trainerLevelCap(p);
  while (level < cap && xp >= trainerThreshold(level + 1)) level++;
  return level;
}
export function addTrainerXP(p, amount, source) {
  ensureTrainer(p);
  if (!Number.isSafeInteger(amount) || amount <= 0) return;
  if (holdHuntTrainerXp(p, amount, source)) return;
  const before = trainerLevel(p);
  // Trainer EXP stops at the current region's cap (Lv. 50 in Kanto) until the next region opens.
  p.trainer.xp = Math.min(trainerThreshold(trainerLevelCap(p)), p.trainer.xp + amount);
  const after = trainerLevel(p);
  if (after > before && !p.simulated) logMoment(p, "level", { level: after });
  p.trainer.sources[source] = (p.trainer.sources[source] || 0) + amount;
}
export function ensureTrainer(p) {
  if (!p.trainer)
    p.trainer = {
      xp: 0,
      sources: {},
      monLevels: Object.fromEntries(
        (p.party || []).map((c) => [c.id, c.level]),
      ),
      areas: [],
    };
  const legacyLevel = trainerLevel(p);
  ensureAreaQuests(p, legacyLevel >= 15, Object.entries({ "old-rod": 5, "good-rod": 15, "super-rod": 30 }).filter(([, level]) => legacyLevel >= level).map(([method]) => method));
  p.trainer.sources ||= {};
  p.trainer.monLevels ||= {};
  p.trainer.areas ||= [];
  if (!p.pokedex) {
    p.pokedex = { seen: [], caught: [] };
    // The default partner is only a placeholder until the starter is chosen, so it is not in the Pokédex yet.
    if (!p.starterPending) for (const c of p.party || []) registerDex(p, c.species, true, false);
  }
  return p.trainer;
}
export function registerDex(p, species, caught = false, reward = true) {
  ensureTrainer(p);
  const s = speciesData(species);
  if (!s) return;
  if (!p.pokedex.seen.includes(s.id)) {
    p.pokedex.seen.push(s.id);
    bump(p, "sightings");
  }
  if (caught && !p.pokedex.caught.includes(s.id)) {
    p.pokedex.caught.push(s.id);
    bump(p, "newdex");
    if (reward) logMoment(p, "dex", { species: s.name, number: p.pokedex.caught.length });
    if (reward) addTrainerXP(p, 100, "pokedex");
  }
}
// The Shiny Dex: a species is registered once a shiny of it has been owned (caught, hatched, traded or evolved).
// It stays registered if the Pokémon is later released or traded away.
export function registerShinyDex(p, species) {
  ensureTrainer(p);
  const s = speciesData(species);
  if (!s) return false;
  p.pokedex.shiny ??= [];
  if (p.pokedex.shiny.includes(s.id)) return false;
  p.pokedex.shiny.push(s.id);
  return true;
}
// Once per save: shinies caught, hatched or evolved before the Shiny Dex existed (and since released) still count,
// as far as the Journal timeline remembers them. Shinies you still own are added by syncTrainer.
export function backfillShinyDex(p) {
  ensureTrainer(p);
  if (p.pokedex.shinyBackfill) return 0;
  p.pokedex.shinyBackfill = true;
  let added = 0;
  for (const m of p.timeline || []) {
    const species = m.kind === "shiny" ? m.species : m.kind === "hatch" && m.shiny ? m.species : m.kind === "evolve" && m.shiny ? m.to : null;
    if (species && registerShinyDex(p, species)) added++;
  }
  return added;
}
// Takes a species back out of the Pokédex (and the 100 trainer XP it paid) when the placeholder starter is swapped.
export function unregisterDex(p, species) {
  ensureTrainer(p);
  const s = speciesData(species);
  if (!s) return;
  p.pokedex.seen = p.pokedex.seen.filter((id) => id !== s.id);
  if (p.pokedex.caught.includes(s.id)) {
    p.pokedex.caught = p.pokedex.caught.filter((id) => id !== s.id);
    p.trainer.xp = Math.max(0, p.trainer.xp - 100);
    p.trainer.sources.pokedex = Math.max(0, (p.trainer.sources.pokedex || 0) - 100);
  }
}
export function syncTrainer(p) {
  ensureTrainer(p);
  backfillShinyDex(p);
  let levels = 0;
  for (const c of p.party || []) {
    if (!p.starterPending) registerDex(p, c.species, true);
    if (c.shiny) registerShinyDex(p, c.species);
    const previous = p.trainer.monLevels[c.id];
    if (previous !== undefined) levels += Math.max(0, c.level - previous);
    p.trainer.monLevels[c.id] = Math.max(previous || 0, c.level);
  }
  addTrainerXP(p, levels * 5, "pokemon");
  if (p.encounter) registerDex(p, p.encounter.species);
  return p;
}
export function awardExploration(p, id) {
  ensureTrainer(p);
  const area = areaFor(id);
  if (!area || p.trainer.areas.includes(area.id)) return;
  p.trainer.areas.push(area.id);
  addTrainerXP(p, 50, "exploration");
}
export function assertApproach(p, id, method) {
  assertAreaUnlocked(p, id);
  const chosen = method || areaFor(id)?.defaultMethod;
  const block = approachBlock(p, chosen, areaFor(id));
  if (block) throw Error(block);
}
