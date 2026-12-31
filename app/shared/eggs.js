import { idleReservationIds, frontierReservationReason } from "./idle-sessions.js";
import { recordLegacyPokemon } from "./trainer-legacy.js";
import { bump } from "./research-extra.js";
import { partyLocked } from "./battle-safe.js";
import { logMoment } from "./timeline.js";
import { stampRegion } from "./caught-region.js";
// Eggs. An egg is a Pokémon waiting to hatch. Time and wins work together: an
// egg in an incubator fills up with real time (leave the game closed and it still
// hatches), and every wild catch, wild defeat, or completed Frontier battle adds a slice,
// so you can grind wins to hatch it sooner, wait, or mix the two. Rarity sets
// how long it takes and how good the Pokémon is: better stats, more egg moves
// and a bigger shiny chance. Eggs come from idle expeditions, quest and Oak
// rewards, Gym badges and the Champion, and from the Day Care: a male and a female
// of one species (or a Ditto and anything) left there have a small chance each
// real hour. There is no limit on how many eggs you can hold, and they do not
// need to be in your team to hatch.
import { catalog, speciesData, evolutionLive, lightBallEggMoves } from "./game-data.js";
import eggGroups from "./data/egg-groups.json" with { type: "json" };
import { regionOpen, openRegionsOf } from "./region-content.js";
import { GIFTS } from "./gifts.js";
import { speciesAvailable, isHoennNative } from "./species-availability.js";
import { noteHoennHatch } from "./hoenn-journal.js";
import { noteBabyHatched } from "./johto-journal.js";
import { noteSpecies } from "./species-log.js";
import { GEN4_IDS, GEN4_BABIES, GEN4_BABY_OF } from "./gen4-species.js";
import { tablesFor, areasOf } from "./expeditions.js";
import { randomTraits, STAT_KEYS, POWER_ITEM_STATS } from "./individuals.js";
import { registerDex } from "./trainer-progress.js";
import { projectReady } from "./items.js";
import { daycareIds } from "./daycare.js";
import { collectionSlots } from "./storage.js";
import {
  normalizeGrowth,
  experienceNeeded,
  gainExperience,
  ownedMoves,
} from "./pokemon-growth.js";
import { shinyChanceFor, rollShiny } from "./trainer-actions.js";
import { movesFor } from "./battle.js";

export const HOUR = 3600000;
export const DAY_MS = 24 * HOUR;
// How long an egg takes on its own, how many wins would do it with no waiting,
// the rarity's three IV chances (see inheritedIvs and hatchIvs), the chance of a shiny (a multiple of the usual
// odds) and how many egg moves it knows (the fraction is the chance of one more: 1.33 is one move and a 33% chance of a second). "Legendary" is the best egg, not a
// legendary Pokémon.
export const TIERS = {
  common: {
    label: "Common",
    days: [1, 1],
    winsToHatch: 100,
    ivBetterParent: 0,
    ivExtraCopy: 0,
    ivLucky: 0,
    shiny: 1.25,
    eggMoves: 0,
  },
  uncommon: {
    label: "Uncommon",
    days: [3, 3],
    winsToHatch: 250,
    ivBetterParent: 0.25,
    ivExtraCopy: 0.2,
    ivLucky: 0.25,
    shiny: 1.5,
    eggMoves: 0.5,
  },
  rare: {
    label: "Rare",
    days: [5, 5],
    winsToHatch: 400,
    ivBetterParent: 0.5,
    ivExtraCopy: 0.35,
    ivLucky: 0.5,
    shiny: 2.5,
    eggMoves: 1.33,
    perfect: 1,
  },
  legendary: {
    label: "Legendary",
    days: [7, 10],
    winsToHatch: 600,
    ivBetterParent: 1,
    ivExtraCopy: 0.5,
    ivLucky: 1,
    shiny: 4,
    eggMoves: 2.25,
    perfect: 2,
  },
};
export const TIER_ORDER = Object.keys(TIERS);
// Oak can upgrade every incubator twice, which makes eggs hatch faster by the clock. Magma Armor and
// Flame Body are the abilities that hatch eggs faster in the games (Flame Body twice as fast).
export const INCUBATOR_GRADES = [
  { id: "basic", name: "Basic", speed: 1 },
  { id: "silver", name: "Magma Armor", speed: 1.25 },
  { id: "gold", name: "Flame Body", speed: 2 },
];
export const incubatorGrade = (p) =>
  Math.min(INCUBATOR_GRADES.length - 1, Math.max(0, p?.eggs?.incubator || 0));
export const eggSpeed = (p) => INCUBATOR_GRADES[incubatorGrade(p)].speed;
// Oak's egg studies slightly improve the rarity of the eggs you get (up to 3 levels).
export const LUCK_STEP = { legendary: 0.004, rare: 0.01, uncommon: 0.015 };
export const eggLuck = (p) => Math.min(3, Math.max(0, p?.eggs?.luck || 0));
// What Professor Oak pays (research points) for an egg you sell him. Eggs cannot be bought.
export const SELL_VALUE = {
  common: 100,
  uncommon: 300,
  rare: 800,
  legendary: 2500,
};
export const BREED_CHANCE_PER_HOUR = 0.125;
// Oak's Comfier Beds research (one per Day Care pair, "beds1" to "beds3") makes that pair's eggs 50% likelier each hour
// (12.5% an hour becomes 18.75%).
export const BREEDING_RESEARCH_BOOST = 1.5;
export const BED_PROJECTS = ["beds1", "beds2", "beds3"];
export const comfierBeds = (p, index = 0) => projectReady(p, BED_PROJECTS[index] || "beds1");
export const breedChance = (p, index = 0) => BREED_CHANCE_PER_HOUR * (comfierBeds(p, index) ? BREEDING_RESEARCH_BOOST : 1);
export const DAYCARE_EGG_CAPACITY = 3;
// What a Day Care egg inherits from its two parents (chosen when the egg is made, from the parents as they are then).
// Nature: random, unless a parent holds an Everstone. One Everstone: a 50% chance of that parent's Nature, otherwise random.
// Two Everstones: the shared Nature always when both agree, otherwise a 50% chance of either parent's. Returns a Nature or null
// (null = a random one when it hatches).
export function inheritedNature(x, y, rand) {
  const holders = [x, y].filter((c) => c?.heldItem === "everstone" && c.nature);
  if (!holders.length) return null;
  if (holders.length === 2) {
    if (holders[0].nature === holders[1].nature) return holders[0].nature;
    return rand() < 0.5 ? holders[0].nature : holders[1].nature;
  }
  return rand() < 0.5 ? holders[0].nature : null;
}
// IVs: three of the six stats are copied from a random parent each; with a Destiny Knot on either parent, five. Rarity adds
// two chances of its own on top (Rivals): each copied stat takes the better of the two parents' values instead of a random
// parent's (ivBetterParent), and one extra stat is copied (ivExtraCopy, per egg, never with a Destiny Knot: that is already
// five). Returns { stat: value } for the copied stats only.
export const INHERITED_IVS = 3;
export const INHERITED_IVS_KNOT = 5;
export function inheritedIvs(x, y, rand, tier = "common") {
  const t = TIERS[tier] || TIERS.common;
  const knot = [x, y].some((c) => c?.heldItem === "destinyknot");
  const count = knot ? INHERITED_IVS_KNOT : INHERITED_IVS + (rand() < t.ivExtraCopy ? 1 : 0);
  const open = [...STAT_KEYS],
    out = {};
  // A power item (Gen 4) makes sure its holder passes down that stat.
  for (const parent of [x, y]) {
    const stat = POWER_ITEM_STATS[parent?.heldItem];
    if (stat && open.includes(stat) && Number.isFinite(parent.ivs?.[stat])) {
      out[stat] = parent.ivs[stat];
      open.splice(open.indexOf(stat), 1);
    }
  }
  for (let i = Object.keys(out).length; i < count; i++) {
    const stat = open.splice(Math.floor(rand() * open.length), 1)[0];
    const better = rand() < t.ivBetterParent;
    const parent = rand() < 0.5 ? x : y;
    const values = [x, y].map((c) => c?.ivs?.[stat]).filter(Number.isFinite);
    const value = better && values.length ? Math.max(...values) : parent?.ivs?.[stat];
    if (Number.isFinite(value)) out[stat] = value;
  }
  return out;
}
// How the pieces fit together when an egg hatches (inherited IVs and the rarity effects):
//  1. Every IV is rolled at random. Copied stats are overwritten with the parents' values, exactly as they were.
//  2. Lucky roll: each stat that was not copied is rolled a second time and keeps the better of the two, with the
//     rarity's chance (ivLucky). Eggs with no parents have no copied stats, so every stat can get it.
//  3. The rarity guarantees perfect IVs (Rare 1, Legendary 2). Perfect IVs already there, copied or rolled, count. If
//     more are needed they go to stats that were not copied first, then to the lowest copied stats. Nothing is lowered.
export function hatchIvs(rolled, tier, inherited = {}, rand = Math.random) {
  const t = TIERS[tier] || TIERS.common;
  const copied = inherited || {};
  const ivs = {};
  for (const k of STAT_KEYS) {
    if (k in copied) ivs[k] = copied[k];
    else {
      ivs[k] = rolled[k] ?? 0;
      if (rand() < t.ivLucky) ivs[k] = Math.max(ivs[k], Math.floor(rand() * 32));
    }
  }
  const want = t.perfect || 0;
  let have = STAT_KEYS.filter((k) => ivs[k] === 31).length;
  const free = STAT_KEYS.filter((k) => !(k in copied) && ivs[k] !== 31);
  const taken = STAT_KEYS.filter((k) => k in copied && ivs[k] !== 31).sort((a, b) => ivs[a] - ivs[b]);
  while (have < want && (free.length || taken.length)) {
    const k = free.length ? free.splice(Math.floor(rand() * free.length), 1)[0] : taken.shift();
    ivs[k] = 31;
    have++;
  }
  return ivs;
}
// Undiscovered includes babies, which can hatch but cannot breed.
const BABIES = new Set([
  "Pichu",
  "Cleffa",
  "Igglybuff",
  "Togepi",
  "Tyrogue",
  "Smoochum",
  "Elekid",
  "Magby",
  "Azurill",
  "Wynaut",
  "Budew",
  "Chingling",
  "Bonsly",
  "Mime Jr.",
  "Happiny",
  "Munchlax",
  "Mantyke",
]);
const groupsOf = (name) =>
  eggGroups.groups[speciesData(name)?.id] || speciesData(name)?.eggGroups || ["NO_EGGS_DISCOVERED"];
const NEVER = new Set(
  Object.values(catalog.pokemon)
    .filter(
      (s) =>
        groupsOf(s.name).includes("NO_EGGS_DISCOVERED") && !BABIES.has(s.name),
    )
    .map((s) => s.name),
);
// Mythicals that technically breed are still never given out in eggs.
NEVER.add("Manaphy").add("Phione");
const randomInt = (n) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};
function seeded(text) {
  let h = 1779033703;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- species and tiers ------------------------------------------------------
// Gen 4's species are in the pools too; speciesAvailable keeps them out until Sinnoh opens.
const all = Object.values(catalog.pokemon);
// A Gen 4 baby sits in front of an older species, which stays a first stage of its own for players without Sinnoh.
const evolutionsOf = (s) => (GEN4_BABY_OF[s.name] ? [] : s.evolutions || []).filter(evolutionLive);
const evolvedInto = new Set(all.flatMap((s) => evolutionsOf(s).map((e) => e.target)));
// The first stage of every family; legendaries and Ditto do not hatch.
export const BASE_SPECIES = all
  .filter(
    (s) =>
      (!evolvedInto.has(s.name) || ["Marill", "Wobbuffet"].includes(s.name)) &&
      !NEVER.has(s.name) &&
      !["Ditto", "Shedinja"].includes(s.name),
  )
  .map((s) => s.name);
const parentOf = new Map();
for (const s of all)
  for (const e of evolutionsOf(s))
    if (!parentOf.has(e.target))
      parentOf.set(e.target, s.name);
const baseOfName = (name) => {
  let cur = name;
  for (let i = 0; i < 4; i++) {
    const parent = parentOf.get(cur);
    if (!parent) break;
    cur = parent;
  }
  return cur;
};
export const baseSpeciesOf = (name) => {
  const own = speciesData(name)?.name || name;
  // A Gen 4 baby belongs to the family it was added to.
  return baseOfName(GEN4_BABY_OF[own] || own);
};
// Preserve Johto-only reward families until Hoenn opens.
const rewardBase = (p, name) => {
  const base = baseSpeciesOf(name);
  return !regionOpen(p, "hoenn")
    ? { Azurill: "Marill", Wynaut: "Wobbuffet" }[base] || base
    : base;
};
// How hard a family is to catch, for choosing what a reward egg holds.
export const tierOfSpecies = (name) => {
  const base = ["Marill", "Wobbuffet"].includes(name)
    ? name
    : baseSpeciesOf(name);
  if (new Set(["Bulbasaur","Charmander","Squirtle","Chikorita","Cyndaquil","Totodile","Treecko","Torchic","Mudkip","Eevee","Omanyte","Kabuto","Aerodactyl","Lileep","Anorith","Dratini","Larvitar","Bagon","Beldum"]).has(base)) return "rare";
  const rate = speciesData(base)?.catchRate ?? 255;
  return rate >= 200 ? "common" : rate >= 120 ? "uncommon" : "rare";
};
const POOLS = Object.fromEntries(
  ["common", "uncommon", "rare"].map((t) => [
    t,
    BASE_SPECIES.filter((n) => tierOfSpecies(n) === t),
  ]),
);
// Reward eggs: the harder the family to catch, the rarer the egg (legendary eggs draw from the hardest).
export const SPECIES_BY_TIER = { ...POOLS, legendary: POOLS.rare };
// These babies come from breeding their catchable adult families, not random eggs.
const DAYCARE_ONLY_BABIES = new Set(["Elekid", "Magby", "Bonsly", "Mime Jr.", "Igglybuff", "Happiny"]);
// What this player may be given: Johto's own species only once Johto is open.
export const rewardEggSpecies = (p, tier) =>
  SPECIES_BY_TIER[tier].filter(
    (n) =>
      speciesAvailable(p, n) && !DAYCARE_ONLY_BABIES.has(n) &&
      !(regionOpen(p, "hoenn") && ["Marill", "Wobbuffet"].includes(n)),
  );

export const eggLabel = egg => egg.special ? "Special" : TIERS[egg.tier].label;
const specialFamilies = new Map();
for (const s of all) {
  const root = baseSpeciesOf(s.name);
  if (!specialFamilies.has(root)) specialFamilies.set(root, []);
  specialFamilies.get(root).push(s);
}
const wildFamilyCache = new Map();
const wildFamilies = region => {
  const areas = areasOf(region), cached = wildFamilyCache.get(region);
  if (cached?.areas === areas) return cached.families;
  const families = new Set(areas.flatMap(a => a.tables.flatMap(t => t.slots.map(s => baseSpeciesOf(s.species)))));
  wildFamilyCache.set(region, { areas, families });
  return families;
};
// Only families without a wild or gift route in the player's open regions need
// this guarantee. Permanent caught entries survive release and evolution.
export function specialEggSpecies(p, { includeReserved = false } = {}) {
  const open = openRegionsOf(p);
  const direct = new Set(open.flatMap(r => [...wildFamilies(r)]));
  for (const gift of GIFTS) if (open.some(r => areasOf(r).some(a => a.id === gift.area))) direct.add(baseSpeciesOf(gift.species));
  const caught = new Set([...(p.pokedex?.caught || []), ...(p.party || []).map(c => speciesData(c.species)?.id)]);
  const reserved = new Set(includeReserved ? [] : (p.eggs?.list || []).filter(e => e.special).map(e => baseSpeciesOf(e.species)));
  const eligible = new Set(["common", "uncommon", "rare"].flatMap(t => rewardEggSpecies(p, t)));
  return BASE_SPECIES.filter(base => {
    const root = baseSpeciesOf(base);
    if (!eligible.has(base) || direct.has(root) || reserved.has(root)) return false;
    const family = (specialFamilies.get(root) || []).filter(s => speciesAvailable(p, s.name));
    // The Hitmon branches need separate Tyrogue opportunities until each is
    // registered. A single Tyrogue or Hitmonlee must not exclude Hitmonchan.
    if (base === "Tyrogue") return family.some(s => s.name !== base && !caught.has(s.id));
    return !family.some(s => caught.has(s.id));
  });
}

// A Special Egg turns up after a hidden number of ordinary hatches, drawn again after each one, so it can't be counted down to.
export const SPECIAL_EGG_MIN = 10;
export const SPECIAL_EGG_MAX = 20;
// Leans a little towards the shorter waits: 10 hatches has weight 15, each step up one less, down to 5 for 20 (14 on average).
const SPECIAL_WEIGHTS = Array.from({ length: SPECIAL_EGG_MAX - SPECIAL_EGG_MIN + 1 }, (_, i) => 15 - i);
const SPECIAL_WEIGHT_TOTAL = SPECIAL_WEIGHTS.reduce((a, b) => a + b, 0);
export function specialEggTarget(rand = randomInt) {
  let roll = rand(SPECIAL_WEIGHT_TOTAL);
  return SPECIAL_EGG_MIN + SPECIAL_WEIGHTS.findIndex((weight) => (roll -= weight) < 0);
}

function specialEggAfterHatch(p, egg, now) {
  const state = p.eggs;
  if (!specialEggSpecies(p, { includeReserved: true }).length) {
    state.specialHatchProgress = 0;
    return;
  }
  if (egg.special) return;
  state.specialHatchTarget ??= specialEggTarget();
  state.specialHatchProgress = Math.min(SPECIAL_EGG_MAX, state.specialHatchProgress + 1);
  if (state.specialHatchProgress < state.specialHatchTarget) return;
  const pool = specialEggSpecies(p);
  if (!pool.length) return; // Already-promised families cannot be awarded twice.
  const special = addEgg(p, { species: pool[randomInt(pool.length)], exactSpecies: true, tier: "rare", source: "special", now });
  special.special = true;
  state.specialReceivedCount = (state.specialReceivedCount || 0) + 1;
  state.specialDiscoveries.push({ eggId: special.id });
  state.specialHatchProgress = 0;
  state.specialHatchTarget = specialEggTarget();
}

export const LEGENDARY_EGG_SPECIES = ["Articuno","Zapdos","Moltres","Mewtwo","Mew","Raikou","Entei","Suicune","Lugia","Ho-Oh","Celebi","Regirock","Regice","Registeel","Latias","Latios","Kyogre","Groudon","Rayquaza","Jirachi","Deoxys","Uxie","Mesprit","Azelf","Dialga","Palkia","Heatran","Regigigas","Giratina","Cresselia","Phione","Manaphy","Darkrai","Shaymin","Arceus"];
export const caughtLegendaryEggSpecies = p => LEGENDARY_EGG_SPECIES.filter(n => speciesAvailable(p,n) && (p.pokedex?.caught || []).includes(speciesData(n)?.id));
const poolFor = (p,tier) => tier === "legendary" ? [...rewardEggSpecies(p,tier), ...caughtLegendaryEggSpecies(p)] : rewardEggSpecies(p,tier);

// ---- state ------------------------------------------------------------------
export function ensureEggState(p) {
  p.eggs ??= { list: [], counter: 0, breed: {}, hatched: [] };
  p.eggs.list ??= [];
  p.eggs.breed ??= {};
  p.eggs.hatched ??= [];
  p.eggs.counter ??= 0;
  // Existing saves start this new feature from zero, without a retroactive flood.
  p.eggs.specialHatchProgress ??= 0;
  p.eggs.specialDiscoveries ??= [];
  // Each egg in an incubator keeps its own slot (0 is the first incubator), so placing an egg in the
  // second one leaves the first empty. Older saves get slots in their list order.
  const taken = new Set();
  for (const e of p.eggs.list) {
    if (e.since == null) delete e.slot;
    else if (Number.isInteger(e.slot) && !taken.has(e.slot)) taken.add(e.slot);
    else delete e.slot;
  }
  for (const e of p.eggs.list)
    if (e.since != null && e.slot == null) {
      let i = 0;
      while (taken.has(i)) i++;
      e.slot = i;
      taken.add(i);
    }
  return p.eggs;
}
// The Shiny Incubator is the Grand Champion's extra, final slot: a bonus shiny roll at half speed.
export const shinyIncubatorOwned = (p) => !!(p?.eggs?.shinyIncubator || p?.grandChampionAt);
export const normalIncubatorSlots = (p) =>
  p.simulated
    ? 3
    : 1 +
      (projectReady(p, "incubator1") ? 1 : 0) +
      (projectReady(p, "incubator2") ? 1 : 0);
export const incubatorSlots = (p) => normalIncubatorSlots(p) + (shinyIncubatorOwned(p) ? 1 : 0);
export const shinySlotIndex = (p) => (shinyIncubatorOwned(p) ? normalIncubatorSlots(p) : -1);
export const SHINY_INCUBATOR_SLOWDOWN = 0.5;
export const SHINY_INCUBATOR_CHANCE = 0.25;
// How fast this egg hatches by the clock: the incubator grade, halved in the Shiny Incubator.
export const eggSpeedFor = (p, egg) => eggSpeed(p) * (egg?.since != null && egg.slot === shinySlotIndex(p) ? SHINY_INCUBATOR_SLOWDOWN : 1);
export const eggCount = (p) => p.eggs?.list?.length || 0;
export const incubating = (p) =>
  (p.eggs?.list || []).filter((e) => e.since != null);

// Hatch progress: real time in an incubator plus a slice for every win.
export const winCredit = (egg) => egg.needMs / TIERS[egg.tier].winsToHatch;
export function eggStatus(egg, now = Date.now(), speed = 1) {
  const t = TIERS[egg.tier],
    timeMs =
      (egg.doneMs || 0) +
      (egg.since != null ? Math.max(0, now - egg.since) * speed : 0),
    winMs = Math.min(egg.needMs, (egg.winsDone || 0) * winCredit(egg)),
    doneMs = Math.min(egg.needMs, timeMs + winMs),
    remainingMs = Math.max(0, egg.needMs - doneMs);
  return {
    needMs: egg.needMs,
    progress: egg.needMs ? doneMs / egg.needMs : 1,
    timeMs,
    winMs,
    remainingMs,
    wins: egg.winsDone || 0,
    winsToHatch: t.winsToHatch,
    incubating: egg.since != null,
    ready: remainingMs <= 0,
    // When it finishes if no more wins come (null when it is not in an incubator).
    timeReadyAt: egg.since != null ? now + remainingMs / speed : null,
  };
}

// ---- making eggs ------------------------------------------------------------
// Picks how good a surprise egg is: mostly common, a little legendary; Gym badges nudge it up.
export function rollTier(p, rand) {
  const badges = p.badges?.length || 0,
    luck = eggLuck(p),
    legendary =
      Math.min(0.08, 0.02 + 0.004 * badges) + LUCK_STEP.legendary * luck,
    rare = Math.min(0.2, 0.08 + 0.01 * badges) + LUCK_STEP.rare * luck,
    uncommon = Math.min(0.45, 0.25 + 0.02 * badges) + LUCK_STEP.uncommon * luck,
    // Egg Study level 3 (luck 3) takes Common eggs away: their share is spread over the other three in proportion to
    // their own odds (with every badge and all of Oak's study that is about 60.6% Uncommon, 28.2% Rare, 11.3% Legendary).
    noCommon = luck >= 3,
    r = rand() * (noCommon ? legendary + rare + uncommon : 1);
  return r < legendary
    ? "legendary"
    : r < legendary + rare
      ? "rare"
      : noCommon || r < legendary + rare + uncommon
        ? "uncommon"
        : "common";
}
const needFor = (tier, rand) => {
  const [lo, hi] = TIERS[tier].days;
  return Math.round((lo + (hi - lo) * rand()) * DAY_MS);
};
// Adds an egg. There is no limit on how many you hold.
export function addEgg(
  p,
  {
    species,
    tier,
    source = "reward",
    nature = null,
    ivs, parent = null,
    parentMoves,
    now = Date.now(),
    rand = Math.random,
    exactSpecies = false,
  } = {},
) {
  const state = ensureEggState(p);
  const t = tier || rollTier(p, rand),
    pool = source === "reward" ? poolFor(p, t) : rewardEggSpecies(p, t),
    name = species
      ? exactSpecies
        ? species
        : rewardBase(p, species)
      : pool[Math.floor(rand() * pool.length)];
  if (
    !speciesData(name) ||
    (NEVER.has(name) && !(source === "reward" && t === "legendary" && caughtLegendaryEggSpecies(p).includes(name))) ||
    ["Ditto", "Shedinja"].includes(name) ||
    !speciesAvailable(p, name)
  )
    throw Error("That species cannot be received as an egg.");
  const egg = {
    id: `egg-${++state.counter}-${Math.floor(now / 1000).toString(36)}`,
    species: name,
    tier: t,
    source,
    createdAt: now,
    needMs: needFor(t, rand),
    since: null,
    doneMs: 0,
    winsDone: 0,
    ...(nature ? { nature } : {}),
    ...(ivs && Object.keys(ivs).length ? { ivs } : {}),
    ...(parentMoves?.length ? { parentMoves } : {}),
    // A bred egg remembers which Pokémon it came from, to show beside it.
    ...(parent ? { parent } : {}),
  };
  state.list.push(egg);
  // Receipt counter catches every acquisition, even if an egg hatches before the next UI refresh.
  state.receivedCount = (state.receivedCount || 0) + 1;
  return egg;
}
// An egg of a given tier (or a surprise) for a reward; null when full.
export const rewardEgg = (p, tier, now = Date.now()) =>
  addEgg(p, { tier, source: "reward", now, rand: Math.random });

// ---- incubators -------------------------------------------------------------
export function incubateEgg(p, id, now = Date.now(), slot) {
  const state = ensureEggState(p),
    egg = state.list.find((e) => e.id === id);
  if (!egg) throw Error("Egg not found.");
  if (egg.since != null) throw Error("That egg is already in an incubator.");
  if (incubating(p).length >= incubatorSlots(p))
    throw Error(
      incubatorSlots(p) < 3
        ? "Every incubator is in use. Oak's Lab can unlock more."
        : "Every incubator is in use.",
    );
  const used = new Set(
    state.list.filter((e) => e.since != null).map((e) => e.slot),
  );
  let at = slot;
  if (at == null) {
    // Without a choice, eggs go to the ordinary incubators; the Shiny Incubator is only used on purpose.
    at = 0;
    while (used.has(at)) at++;
    if (at === shinySlotIndex(p)) throw Error("Every ordinary incubator is in use. Choose the Shiny Incubator yourself.");
  } else if (
    !Number.isInteger(at) ||
    at < 0 ||
    at >= incubatorSlots(p) ||
    used.has(at)
  )
    throw Error("That incubator is in use.");
  egg.since = now;
  egg.slot = at;
  return egg;
}
export function removeEgg(p, id, now = Date.now()) {
  const egg = ensureEggState(p).list.find((e) => e.id === id);
  if (!egg) throw Error("Egg not found.");
  if (egg.since == null) throw Error("That egg is not in an incubator.");
  // The time it has had is kept; wins only count while it is in.
  egg.doneMs = (egg.doneMs || 0) + Math.max(0, now - egg.since) * eggSpeedFor(p, egg);
  egg.since = null;
  delete egg.slot;
}
// Puts the waiting eggs in the order given (ids not listed keep their relative order at the end).
// Eggs in incubators stay first, in their slots.
export function reorderEggs(p, ids) {
  const state = ensureEggState(p),
    waiting = state.list.filter((e) => e.since == null),
    first = ids.map((id) => waiting.find((e) => e.id === id)).filter(Boolean),
    rest = waiting.filter((e) => !first.includes(e));
  state.list = [
    ...state.list.filter((e) => e.since != null),
    ...first,
    ...rest,
  ];
}
// Takes one egg out of an incubator and puts a waiting one in, in the same slot.
export function swapEgg(p, inId, outId, now = Date.now()) {
  const state = ensureEggState(p),
    inEgg = state.list.find((e) => e.id === inId),
    outEgg = state.list.find((e) => e.id === outId);
  if (!inEgg || !outEgg) throw Error("Egg not found.");
  if (inEgg.since != null) throw Error("That egg is already in an incubator.");
  if (outEgg.since == null) throw Error("That egg is not in an incubator.");
  const slot = outEgg.slot;
  removeEgg(p, outId, now);
  incubateEgg(p, inId, now, slot);
  const i = state.list.indexOf(inEgg),
    o = state.list.indexOf(outEgg);
  state.list[i] = outEgg;
  state.list[o] = inEgg;
}
// One activity credit for each egg in an incubator.
export function eggWin(p) {
  for (const egg of p.eggs?.list || [])
    if (egg.since != null)
      egg.winsDone = Math.min(
        TIERS[egg.tier].winsToHatch,
        (egg.winsDone || 0) + 1,
      );
}

// Sells an egg (even one in an incubator) to Professor Oak for research points by rarity.
export function sellEgg(p, id) {
  const state = ensureEggState(p),
    egg = state.list.find((e) => e.id === id);
  if (!egg) throw Error("Egg not found.");
  if (egg.special) throw Error("Special Eggs must be hatched and cannot be sold.");
  const points = SELL_VALUE[egg.tier];
  state.list = state.list.filter((e) => e.id !== id);
  p.research = (p.research || 0) + points;
  return points;
}
// ---- hatching ---------------------------------------------------------------
// Egg moves a species can be born knowing (moves only learnt by breeding).
export const eggMovesOf = (species) =>
  (speciesData(species)?.gen3Learnable || [])
    .filter((e) => e.methods.includes("egg") && !e.methods.includes("level"))
    .map((e) => e.move);
// Egg moves a parent has equipped right now that the baby can be born with. They are passed down first when the egg hatches
// (the rarity decides how many egg moves it gets; the rest are random). Returns move ids, without repeats.
export function inheritedEggMoves(x, y, species) {
  const pool = new Set(eggMovesOf(species));
  const inherited = [...new Set([x, y].flatMap((c) => c?.moveIds || []))].filter((m) => pool.has(m));
  // Volt Tackle is a special Gen IV breeding move, not a random egg draw.
  if ([x,y].some(c => ["Pikachu","Raichu"].includes(c?.species) && c.heldItem === "lightball"))
    inherited.push(...lightBallEggMoves(species));
  return [...new Set(inherited)];
}
export function hatchEgg(p, egg, now = Date.now(), rollInt = randomInt) {
  const state = ensureEggState(p);
  if (!state.list.some(e => e.id === egg.id)) throw Error("Egg not found.");
  // If another reward supplied this family while the egg waited, prefer a
  // different missing family. A fully completed pool keeps the promised egg.
  if (egg.special) {
    const missing = specialEggSpecies(p, { includeReserved: true });
    if (!missing.includes(egg.species)) {
      const alternatives = specialEggSpecies(p);
      if (alternatives.length) egg.species = alternatives[randomInt(alternatives.length)];
    }
  }
  const t = TIERS[egg.tier],
    species = egg.species,
    traits = randomTraits(species, randomInt);
  if (egg.nature) traits.nature = egg.nature;
  // Better eggs: a floor under every stat, perfect stats for Rare and Legendary, and whatever the Day Care parents passed down.
  traits.ivs = hatchIvs(traits.ivs, egg.tier, egg.ivs, () => randomInt(1000) / 1000);
  noteHoennHatch(p, species);
  noteSpecies(p, speciesData(species)?.name || species, "hatched");
  noteBabyHatched(p, species); // Johto's Baby Pokémon Study counts it
  bump(p, "hatched", 1, now);
  const shinySlot = shinySlotIndex(p);
  const inShinyIncubator = shinySlot >= 0 && egg.since != null && egg.slot === shinySlot;
  const chance = Math.min(1, shinyChanceFor(p, species) * t.shiny * (projectReady(p, "shinyresearch") ? 1.25 : 1));
  const mon = {
    ...traits,
    id: crypto.randomUUID(),
    species,
    level: 5,
    xp: 0,
    shiny: egg.testShiny || egg.guaranteedShiny || rollShiny(chance, rollInt) ||
      (inShinyIncubator && rollShiny(SHINY_INCUBATOR_CHANCE, rollInt)),
    hatched: true,
    hatchedAt: now,
    eggTier: egg.tier,
  };
  // Egg moves: known from birth (and always available to relearn).
  const pool = eggMovesOf(species),
    picks = egg.source === "breeding"
      ? lightBallEggMoves(species).filter(m => (egg.parentMoves || []).includes(m))
      : [];
  const wanted =
    Math.floor(t.eggMoves) + (randomInt(1000) / 1000 < t.eggMoves % 1 ? 1 : 0);
  // Egg moves a parent had equipped come first, in random order; the rest are random.
  const fromParents = (egg.parentMoves || []).filter((m) => pool.includes(m));
  while (picks.length < wanted && fromParents.length) picks.push(fromParents.splice(randomInt(fromParents.length), 1)[0]);
  while (picks.length < wanted && pool.length > picks.length) {
    const m = pool[randomInt(pool.length)];
    if (!picks.includes(m)) picks.push(m);
  }
  if (mon.shiny) bump(p, "shinies", 1, now);
  mon.eggMoveIds = [...picks];
  if (picks.length) {
    const base = movesFor(species, 5);
    mon.moveIds = [...base, ...picks].slice(-4);
    mon.learnedMoveIds = [...new Set([...base, ...picks])];
  }
  stampRegion(p, mon);
  p.party.push(mon);
  if (!p.gymRun?.active && !partyLocked() && (p.teamIds || []).length < 6) p.teamIds.push(mon.id);
  registerDex(p, species, true);
  logMoment(p, "hatch", { species, shiny: !!mon.shiny, tier: egg.tier }, now);
  recordLegacyPokemon(p, "hatch", mon, {}, now);
  state.list = state.list.filter((e) => e.id !== egg.id);
  state.hatchedTotal = (state.hatchedTotal || 0) + 1;
  if (egg.tier === "rare" || egg.tier === "legendary")
    state.hatchedRare = (state.hatchedRare || 0) + 1;
  state.hatched.push({
    eventId: (state.hatchSequence = (state.hatchSequence || 0) + 1),
    id: mon.id,
    species,
    shiny: mon.shiny,
    tier: egg.tier,
    special: !!egg.special,
    eggMoves: picks.map((m) => catalog.moves[m]?.name || m),
    at: now,
  });
  specialEggAfterHatch(p, egg, now);
  return mon;
}

// ---- the Day Care -----------------------------------------------------------
// Pokémon left at the Day Care (see shared/daycare.js) train while they are there. A pair
// that can breed (a male and a female of one species, or a Ditto with anything else) has a
// chance each real hour of making an egg. Up to three wait per pair until collected.
export const TRAIN_EXP_PER_HOUR = 0.08; // of the EXP the next level needs
export const TRAIN_MAX_LEVELS = 10; // levels a Pokémon can earn in one Day Care stay
const TRAIN_CATCHUP_HOURS = 72;
// Day Care stops at Lv. 100 or ten levels above the start of this stay.
const trainCeiling = (c) => {
  c.daycareFrom ??= c.level;
  return Math.min(100, c.daycareFrom + TRAIN_MAX_LEVELS);
};
const breedable = (c) =>
  c && !groupsOf(c.species).includes("NO_EGGS_DISCOVERED");
export const daycarePairs = (p) =>
  p.simulated
    ? 3
    : (projectReady(p, "daycare") ? 1 : 0) +
      (projectReady(p, "daycare2") ? 1 : 0) +
      (projectReady(p, "daycare3") ? 1 : 0);
// Can these two make an egg together? Returns the species of the egg, or null.
export function breedSpecies(x, y) {
  if (!breedable(x) || !breedable(y) || x.id === y.id) return null;
  if (x.species === "Ditto" && y.species === "Ditto") return null;
  if (x.species === "Ditto") return y.species;
  if (y.species === "Ditto") return x.species;
  if (
    x.species === y.species &&
    ((x.gender === "M" && y.gender === "F") ||
      (x.gender === "F" && y.gender === "M"))
  )
    return x.species;
  return null;
}
export function offspringSpecies(x, y) {
  const species = breedSpecies(x, y);
  if (!species) return null;
  const base = baseSpeciesOf(species);
  const held = [x.heldItem, y.heldItem];
  if (base === "Azurill" && !held.includes("seaincense")) return "Marill";
  if (base === "Wynaut" && !held.includes("laxincense")) return "Wobbuffet";
  // The incense can only be held once Sinnoh is open.
  const baby = GEN4_BABIES[base];
  if (baby && held.includes(baby[0])) return baby[1];
  return base;
}
// Preserve the first waiting egg for older installed clients; the queue owns state.
export const daycareEggs = pair => Array.isArray(pair?.eggs) ? pair.eggs : pair?.egg ? [pair.egg] : [];
export function ensureDaycare(p) {
  p.daycare ??= { pairs: [] };
  p.daycare.pairs ??= [];
  while (p.daycare.pairs.length < daycarePairs(p))
    p.daycare.pairs.push({
      a: null,
      b: null,
      last: null,
      eggs: [],
      egg: null,
    });
  for (const pair of p.daycare.pairs) {
    pair.eggs = daycareEggs(pair);
    pair.egg = pair.eggs[0] || null;
    delete pair.cooldownUntil;
  }
  return p.daycare;
}
const ownedIn = (p, id) => p.party.find((c) => c.id === id);
// The preview and the actual Day Care use the same offspring and unlock rules.
export function daycareBreedingSpecies(p, x, y) {
  const candidate = x && y ? offspringSpecies(x, y) : null;
  return candidate && speciesAvailable(p, candidate) ? candidate : null;
}
// What a pair is doing: who is in it, whether they can make an egg, and the species.
export function pairInfo(p, pair) {
  const x = ownedIn(p, pair.a), y = ownedIn(p, pair.b);
  return { x, y, species: daycareBreedingSpecies(p, x, y) };
}
// Training uses the actual pre-evolution graph. Breeding/hatching intentionally
// handle later regional babies differently; never reuse that graph here.
const trainingParents = new Map();
for (const parent of all) {
  for (const evolution of parent.evolutions || []) {
    if (!evolutionLive(evolution)) continue;
    const child = speciesData(evolution.target).name;
    if (!trainingParents.has(child)) trainingParents.set(child, new Set());
    trainingParents.get(child).add(parent.name);
  }
}

const trainingPools = new WeakMap();
export function daycareEggMovesOf(species, form) {
  const own = speciesData(species, form);
  if (!own) return [];
  if (!trainingPools.has(own)) {
    const pending = [own.name];
    const seen = new Set();
    const pool = new Set();
    while (pending.length) {
      const stage = pending.pop();
      if (seen.has(stage)) continue;
      seen.add(stage);
      const data = stage === own.name ? own : speciesData(stage);
      // Level-up eligibility does not disqualify a listed egg move.
      for (const special of lightBallEggMoves(stage)) pool.add(special);
      for (const entry of data?.gen3Learnable || []) {
        if (entry.methods.includes("egg") && Object.hasOwn(catalog.moves, entry.move)) pool.add(entry.move);
      }
      pending.push(...(trainingParents.get(stage) || []));
    }
    trainingPools.set(own, Object.freeze([...pool]));
  }
  return trainingPools.get(own);
}
// Training checks the recipient's egg learnset, not the parents' breeding
// rules. The partner must have the move equipped, not just unlocked.
export function daycareTransferMoves(recipient, partner) {
  if (!recipient || !partner || recipient.id === partner.id) return [];
  const legal = new Set(daycareEggMovesOf(recipient.species, recipient.form));
  const byLevel = speciesData(recipient.species, recipient.form)?.levelUp
    ?.filter(entry => entry.level <= recipient.level).map(entry => entry.move) || [];
  const known = new Set([...ownedMoves(recipient), ...byLevel, ...(recipient.learnedMoveIds || []), ...(recipient.daycareMoveIds || [])]);
  return [...new Set(ownedMoves(partner))].filter(move => Object.hasOwn(catalog.moves, move) && legal.has(move) && !known.has(move));
}
export function daycareTrainingOffers(p, pair) {
  const { x, y } = pairInfo(p, pair);
  if (!x || !y) return [];
  return [[x, y], [y, x]].flatMap(([recipient, donor]) =>
    daycareTransferMoves(recipient, donor).map(move => ({ id: recipient.id, donor: donor.id, move }))
  );
}
export function isDaycareTraining(p, pair) {
  return !!(pair?.a && pair.b) && (pair.mode === "training" || !pairInfo(p, pair).species);
}
export function setDaycareMode(p, index, mode, now = Date.now()) {
  const pair = Number.isInteger(index) && ensureDaycare(p).pairs[index];
  if (!pair?.a || !pair.b || !["breed", "training"].includes(mode))
    throw Error("Choose an activity for a complete Day Care pair.");
  if (mode === "breed" && !pairInfo(p, pair).species)
    throw Error("These Pokémon can't make eggs together.");
  if (isDaycareTraining(p, pair) === (mode === "training")) return;
  daycareTick(p, now); // preserve eggs already earned before switching
  pair.mode = mode;
  pair.last = now;
}
export function reviewDaycareTraining(p, index, choices) {
  const pair = Number.isInteger(index) && p.daycare?.pairs?.[index];
  if (!isDaycareTraining(p, pair)) throw Error("Put this Day Care pair in move training first.");
  const offers = daycareTrainingOffers(p, pair);
  if (!offers.length || !Array.isArray(choices) || choices.length !== offers.length)
    throw Error("The training offers changed. Reopen the review.");
  const pending = new Map(offers.map(o => [JSON.stringify([o.id, o.donor, o.move]), o]));
  const drafts = new Map();
  for (const choice of choices) {
    const key = JSON.stringify([choice?.id, choice?.donor, choice?.move]);
    const match = pending.get(key);
    if (!match) throw Error("The training offers changed. Reopen the review.");
    pending.delete(key);
    const mon = ownedIn(p, match.id);
    if (p.teamIds?.includes(mon.id) || idleReservationIds(p).has(mon.id))
      throw Error("That Pokémon isn't available for Day Care training.");
    const draft = drafts.get(mon.id) || {
      mon, moves: [...ownedMoves(mon)],
      learned: new Set([...(mon.learnedMoveIds || []), ...ownedMoves(mon)]),
      training: new Set(mon.daycareMoveIds || []),
    };
    if (choice.equip === "add") {
      if (draft.moves.length >= 4) throw Error("Choose a move to replace.");
      draft.moves.push(match.move);
    } else if (choice.equip !== null) {
      const slot = typeof choice.equip === "string" && ownedMoves(mon).includes(choice.equip)
        ? draft.moves.indexOf(choice.equip) : -1;
      if (slot < 0) throw Error("Choose a different move to replace for each new move.");
      draft.moves[slot] = match.move;
    }
    draft.learned.add(match.move);
    draft.training.add(match.move);
    drafts.set(mon.id, draft);
  }
  // Apply both Pokémon's choices together, after every choice passes.
  for (const { mon, moves, learned, training } of drafts.values()) {
    mon.moveIds = moves;
    mon.learnedMoveIds = [...learned];
    mon.daycareMoveIds = [...training];
  }
}
function checkDaycareIncoming(p, id) {
  const c = ownedIn(p, id);
  if (!c) throw Error("Choose an owned Pokémon.");
  if (daycareIds(p).includes(id))
    throw Error("That Pokémon is already at the Day Care.");
  if (idleReservationIds(p).has(id))
    throw Error("That Pokémon is on an expedition.");
  if (partyLocked() && p.teamIds.includes(id)) throw Error("Pokémon in your party can't be changed during a battle.");
  const frontier = p.tower || {};
  const runs = [frontier.run, frontier.hall?.run, frontier.castle?.run, frontier.arcade?.run, p.tournament?.run];
  if (runs.some(run => run?.team?.some(mon => mon.id === id))) throw Error("Finish or leave this Pokémon’s Frontier or tournament run first.");
  if(frontierReservationReason(p,id)) throw Error("Finish or leave this Pokémon’s Frontier run first.");
  if (p.gymRun?.active) throw Error("Finish or leave your Gym run first.");
  if (p.leagueRun?.active) throw Error("Finish or end your League run first.");
  return c;
}
export function depositDaycare(p, id, index, now = Date.now(), side = null) {
  const state = ensureDaycare(p);
  if (!state.pairs.length) throw Error("Oak's Day Care research is not finished yet.");
  const c = checkDaycareIncoming(p, id);
  if (p.teamIds.includes(id) && p.teamIds.length <= 1)
    throw Error("Keep at least one Pokémon in your party.");
  const pair = Number.isInteger(index)
    ? state.pairs[index]
    : state.pairs.find((x) => !x.a || !x.b);
  if (!pair) throw Error("That Day Care pair does not exist.");
  if (side && !["a", "b"].includes(side))
    throw Error("Choose an open Day Care slot.");
  const slot = side || ["a", "b"].find(key => !pair[key]);
  if (!slot || pair[slot]) throw Error(slot ? "That Day Care slot is taken." : "That pair is full.");
  settleTraining(p, now);
  p.boxSlots = collectionSlots(p);
  pair[slot] = id;
  c.daycareFrom = c.level;
  c.daycareXpFraction = 0;
  p.teamIds = p.teamIds.filter((x) => x !== id);
  p.boxSlots = collectionSlots(p);
  pair.last = now;
  pair.expAt = now;
  return pair;
}
// Swap in one action so a failed pick cannot leave the original Pokémon withdrawn.
export function swapDaycare(p, id, index, side, expected, now = Date.now()) {
  if (!Number.isInteger(index) || !["a", "b"].includes(side) || typeof expected !== "string" || !expected)
    throw Error("Choose an occupied Day Care slot.");
  const pair = p.daycare?.pairs?.[index];
  const outgoing = pair?.[side] === expected && ownedIn(p, expected);
  if (!outgoing) throw Error("That Day Care slot changed. Open it again to choose a replacement.");
  const incoming = checkDaycareIncoming(p, id);
  const partyIndex = p.teamIds.indexOf(id);
  settleTraining(p, now);
  p.boxSlots = collectionSlots(p);
  pair[side] = id;
  delete pair.mode;
  delete pair.key;
  pair.last = now;
  pair.expAt = now;
  delete outgoing.daycareFrom;
  delete outgoing.daycareXpFraction;
  incoming.daycareFrom = incoming.level;
  incoming.daycareXpFraction = 0;
  // Preserve party size and order when swapping a party member, including the last one.
  if (partyIndex >= 0) p.teamIds[partyIndex] = expected;
  else if (!partyLocked() && p.teamIds.length < 6) p.teamIds.push(expected);
  p.boxSlots = collectionSlots(p);
  return pair;
}
export function withdrawDaycare(p, id, now = Date.now()) {
  const state = ensureDaycare(p),
    pair = state.pairs.find((x) => x.a === id || x.b === id);
  if (!pair) throw Error("That Pokémon is not at the Day Care.");
  settleTraining(p, now);
  p.boxSlots = collectionSlots(p);
  if (pair.a === id) pair.a = null;
  else pair.b = null;
  delete pair.mode;
  const left = ownedIn(p, id);
  if (left) delete left.daycareFrom;
  pair.last = now;
  // Back into the party if there is room, otherwise into the box.
  if (!p.gymRun?.active && !partyLocked() && p.teamIds.length < 6) p.teamIds.push(id);
  p.boxSlots = collectionSlots(p);
}
export function collectDaycareEgg(p, index, now = Date.now()) {
  daycareTick(p, now);
  const pair = ensureDaycare(p).pairs[index];
  if (!pair?.egg) throw Error("There is no egg to collect.");
  const e = pair.eggs[0];
  const collected = addEgg(p, {
    species: e.species,
    tier: e.tier,
    source: "breeding",
    nature: e.nature,
    ivs: e.ivs,
    parentMoves: e.parentMoves,
    parent: e.parent || [pairInfo(p, pair).x, pairInfo(p, pair).y].find((c) => c && c.species !== "Ditto")?.species,
    now,
    exactSpecies: true,
  });
  pair.eggs.shift();
  pair.egg = pair.eggs[0] || null;
  return collected;
}
export function collectDaycareEggs(p, index, now = Date.now()) {
  daycareTick(p, now);
  const pair = ensureDaycare(p).pairs[index];
  if (!pair?.eggs.length) throw Error("There is no egg to collect.");
  return Array.from({ length: pair.eggs.length }, () => collectDaycareEgg(p, index, now));
}
// Trains the Pokémon at the Day Care for the hours since they were last counted.
function settleTraining(p, now) {
  for (const pair of p.daycare?.pairs || []) {
    const from = Math.max(pair.expAt || now, now - TRAIN_CATCHUP_HOURS * HOUR),
      hours = Math.max(0, now - from) / HOUR;
    for (const id of [pair.a, pair.b]) {
      const c = id && ownedIn(p, id);
      if (!c || hours <= 0) continue;
      normalizeGrowth(c);
      // Integrate each level separately and retain fractional XP. Checking
      // every few seconds must earn the same training as one offline check.
      let remaining = hours;
      let fraction = Math.max(0, Math.min(1, c.daycareXpFraction || 0));
      const ceiling = trainCeiling(c);
      while (remaining > 1e-10 && c.level < ceiling) {
        const needed = experienceNeeded(c), rate = needed * TRAIN_EXP_PER_HOUR;
        const toLevel = Math.max(0, needed - c.xp - fraction);
        const step = Math.min(remaining, toLevel / rate);
        const earned = fraction + step * rate;
        const whole = Math.floor(earned + 1e-8);
        fraction = Math.max(0, earned - whole);
        if (whole > 0) gainExperience(p, c, whole, undefined, undefined, false);
        remaining -= step;
        if (step === 0 && whole === 0) break;
      }
      c.daycareXpFraction = c.level >= ceiling ? 0 : fraction;
    }
    pair.expAt = now;
  }
}
// Rolls each real hour since the last check. Deterministic, so every engine agrees.
export function daycareTick(p, now = Date.now()) {
  const state = ensureDaycare(p);
  if (!state.pairs.length) return;
  settleTraining(p, now);
  for (const [i, pair] of state.pairs.entries()) {
    const { x, y, species } = pairInfo(p, pair);
    if (pair.mode === "training" || !species || pair.eggs.length >= DAYCARE_EGG_CAPACITY) {
      pair.last = now;
      continue;
    }
    const key = `${pair.a}+${pair.b}`;
    if (pair.key !== key) {
      pair.key = key;
      pair.last = now;
      continue;
    }
    const from = Math.max(pair.last || now, now - 48 * HOUR);
    for (
      let hour = Math.floor(from / HOUR) + 1;
      hour <= Math.floor(now / HOUR);
      hour++
    ) {
      const rand = seeded(
        `${p.trainerId || p.name || ""}:daycare:${i}:${hour}:${key}`,
      );
      if (rand() >= breedChance(p, i)) continue;
      const tier = rollTier(p, rand),
        nature = inheritedNature(x, y, rand),
        ivs = inheritedIvs(x, y, rand, tier),
        parentMoves = inheritedEggMoves(x, y, species);
      pair.eggs.push({
        species,
        parent: x.species === "Ditto" ? y.species : x.species,
        tier,
        nature,
        ivs,
        ...(parentMoves.length ? { parentMoves } : {}),
        madeAt: hour * HOUR,
      });
      pair.egg = pair.eggs[0];
      if (pair.eggs.length >= DAYCARE_EGG_CAPACITY) break;
    }
    pair.last = now;
  }
}

// When a pair's next egg will appear if nothing changes (the rolls are deterministic), or
// null: no compatible pair, a full queue, or none within the horizon.
export function daycareNextEgg(
  p,
  index,
  now = Date.now(),
  horizonHours = 7 * 24,
) {
  const pair = p.daycare?.pairs?.[index];
  if (!pair || pair.mode === "training" || daycareEggs(pair).length >= DAYCARE_EGG_CAPACITY) return null;
  const { species } = pairInfo(p, pair);
  if (!species) return null;
  const key = `${pair.a}+${pair.b}`;
  // A pair that has not been checked yet starts counting from now.
  const from = pair.key === key ? Math.max(pair.last || now, now) : now;
  for (
    let hour = Math.floor(from / HOUR) + 1;
    hour <= Math.floor(from / HOUR) + horizonHours;
    hour++
  ) {
    const rand = seeded(
      `${p.trainerId || p.name || ""}:daycare:${index}:${hour}:${key}`,
    );
    if (rand() < breedChance(p, index)) return { at: hour * HOUR, species };
  }
  return null;
}

// ---- idle expeditions -------------------------------------------------------
// A finished expedition can turn up an egg of something found there.
export function idleEggRoll(p, region, encounters, seed, now = Date.now()) {
  if (!encounters) return null;
  // 4% to 10%, a little better for a full 32-encounter run.
  const rand = seeded(`${seed}:egg`),
    chance = 0.04 + 0.06 * Math.min(1, encounters / 32);
  if (rand() >= chance) return null;
  const here = [
    ...new Set(
      tablesFor(region, undefined, undefined, p).flatMap((t) =>
        t.slots.map((s) => rewardBase(p, s.species)),
      ),
    ),
  ].filter((n) => BASE_SPECIES.includes(n) && !DAYCARE_ONLY_BABIES.has(n));
  const pool = [
    ...new Set(
      (here.length ? here : BASE_SPECIES).map((n) => rewardBase(p, n)),
    ),
  ].filter((n) => speciesAvailable(p, n) && !DAYCARE_ONLY_BABIES.has(n));
  return addEgg(p, {
    species: pool[Math.floor(rand() * pool.length)],
    tier: rollTier(p, rand),
    source: "idle",
    now,
    rand,
  });
}

// ---- keeping it all up to date ---------------------------------------------
// Hatches ready eggs and rolls breeding. Safe to call whenever the player is read.
export function ensureEggs(p, now = Date.now()) {
  const state = ensureEggState(p);
  // Simulated accounts start with two eggs of every rarity for testing.
  if (p.simulated && !state.testSeeded) {
    state.testSeeded = true;
    for (const tier of Object.keys(TIERS))
      for (let i = 0; i < 2; i++) addEgg(p, { tier, source: "reward", now });
  }
  for (const egg of [...state.list])
    if (egg.since != null && eggStatus(egg, now, eggSpeedFor(p, egg)).ready)
      hatchEgg(p, egg, now);
  daycareTick(p, now);
  return state;
}
export const dismissHatch = (p, eventId) => {
  const state = ensureEggState(p);
  state.hatched = state.hatched.filter((h) => h.eventId !== eventId);
};
export const dismissSpecialEgg = (p, eggId) => {
  const state = ensureEggState(p);
  state.specialDiscoveries = state.specialDiscoveries.filter(e => e.eggId !== eggId);
};
