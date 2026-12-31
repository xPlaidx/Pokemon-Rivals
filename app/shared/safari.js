import { recordLegacyPokemon } from "./trainer-legacy.js";
import { recordItemUse } from "./item-usage.js";
// The Safari Zone: a short, active expedition where the fun is deciding where to look and how long to risk
// staying with a rare Pokémon. One ticket buys one run (23 steps and 24 Safari Balls). There is no battle:
// the party stays out of it, and the Pokémon's mood is read from cues (Eating, Looks ready to bolt).
// This is kept apart from the regular Shiny Chain on purpose: nothing here breaks or builds a chain, because
// leaving or losing an encounter is part of managing a Safari budget.
import { areaFor, availableTables } from "./expeditions.js";
import { banWildMoves } from "./battle.js";
import { stampRegion } from "./caught-region.js";
import { speciesData } from "./game-data.js";
import { registerDex, assertAreaUnlocked, approachBlock } from "./trainer-progress.js";
import { rodEarned, rodQuestFor } from "./area-quests.js";
import { recordResearch } from "./research-quests.js";
import { awardWildResearch, shinyChance, rollShiny, charmMultiplier, SHINY_CEILING } from "./trainer-actions.js";
import { awardCatchCandy, familyCandyLabel, isRepeatCatch } from "./catch-candy.js";
import { ensureItems, ITEMS } from "./items.js";
import { grantRewards } from "./rewards.js";
import { recordAreaEncounter } from "./area-encounters.js";
import { timeOfDayFor } from "./time-of-day.js";
import { swarmDay, dayHash } from "./swarms.js";
import { regionChampion } from "./region-content.js";
import marshDailies from "./data/great-marsh-daily.json" with { type: "json" };

// A run is a budget of steps (each walk or cast spends one) and Safari Balls. Not every walk turns up a Pokémon:
// some find something lying in the grass, some find nothing. Changing area costs one extra step to get there.
export const SAFARI_SEARCHES = 23;
export const SAFARI_BALLS = 24;
// Safari Balls exist only inside a run: they are not Bag items, not sold and not a reward (see balls.js, which has no
// entry for them). A Pokémon caught with one keeps this ball.
export const SAFARI_BALL_ID = "safariball";
export const SAFARI_TRAVEL = 1;
// What a walk can turn up (out of 100): a Pokémon, then a hidden find, then nothing. Water is less generous with finds.
export const SAFARI_ODDS = {
  grass: { pokemon: 60, find: 25 }, fishing: { pokemon: 72, find: 8 },
  surf: { pokemon: 72, find: 8 }, oldrod: { pokemon: 72, find: 8 }, goodrod: { pokemon: 72, find: 8 },
  rocksmash: { pokemon: 60, find: 25 },
};
// Rustling grass: this share of Pokémon encounters comes from a pool that favours the rare ones.
export const SAFARI_RUSTLE_PERCENT = 12;
export const SAFARI_RUSTLE_BOOST = 4;
export const SAFARI_AREA_ID = "safari-zone";
// The four Safari Zone maps in the Kanto data, and the two ways to look around in each.
export const SAFARI_AREAS = [
  { id: "center", name: "Center", map: "MAP_SAFARI_ZONE_CENTER", note: "The wide middle: a bit of everything." },
  { id: "east", name: "East", map: "MAP_SAFARI_ZONE_EAST", note: "Kangaskhan and Scyther country." },
  { id: "north", name: "North", map: "MAP_SAFARI_ZONE_NORTH", note: "Where Tauros and Chansey roam." },
  { id: "west", name: "West", map: "MAP_SAFARI_ZONE_WEST", note: "Tauros, Kangaskhan and the Nidos." },
];
export const SAFARI_LOCATIONS = {
  "safari-zone": SAFARI_AREAS,
  "johto-safari-zone": [
    { id: "grassland", name: "Grassland", map: "MAP_JOHTO_SAFARI_GRASSLAND" },
    { id: "woodland", name: "Woodland", map: "MAP_JOHTO_SAFARI_WOODLAND" },
    { id: "highlands", name: "Highlands", map: "MAP_JOHTO_SAFARI_HIGHLANDS" },
    { id: "wetlands", name: "Wetlands", map: "MAP_JOHTO_SAFARI_WETLANDS" },
  ],
  "hoenn-safari-zone": ["south", "southwest", "north", "northwest", "southeast", "northeast"].map((id) => ({
    id, name: id[0].toUpperCase() + id.slice(1), map: `MAP_SAFARI_ZONE_${id.toUpperCase()}`,
  })),
  "sinnoh-great-marsh": Array.from({ length: 6 }, (_, i) => ({
    id: `area-${i + 1}`, name: `Area ${i + 1}`, map: `MAP_SINNOH_GREAT_MARSH_${i + 1}`,
  })),
};
export const isSafariLocation = (id) => Object.hasOwn(SAFARI_LOCATIONS, id);
// ── The Great Marsh's daily visitors (Platinum, pokeplatinum great_marsh_daily_encounters.c) ──
// Once a day the game rolls a 32-bit number. Area N (0-5) reads 5 bits of it (bits 5N..5N+4) as an index into a 32-entry
// list and swaps that species into land slots 6 and 7, the two 5% slots, so a visitor turns up about 10% of the time.
// The first list is for players without the National Dex, the second for those with it. Rivals rolls the number from the
// player's own calendar day (the same clock the swarms use) and counts the Sinnoh champion as having the National Dex.
export const GREAT_MARSH_ID = "sinnoh-great-marsh";
export const MARSH_DAILY_SLOTS = [6, 7];
export const marshDailyRoll = (day) => dayHash(`sinnoh:marsh:${day}`);
export function marshDailySpecies(day, areaId, national = false) {
  const n = Number(/(\d+)$/.exec(areaId)?.[1]) - 1;
  if (!Number.isInteger(n) || n < 0 || n > 5) return null;
  return marshDailies[national ? "after" : "before"][(marshDailyRoll(day) >>> (5 * n)) & 31];
}
/**
 * What changes with the clock in a Safari location, or null if nothing does: Johto's tables follow the time of day, and
 * the Great Marsh follows it too and also has today's visitors. Pass the result as the `view` of safariPool and friends.
 */
export function safariView(p, location, now = Date.now()) {
  if (location === "johto-safari-zone") return { time: timeOfDayFor(p, now) };
  if (location === GREAT_MARSH_ID) return { time: timeOfDayFor(p, now), day: swarmDay(p, now), national: regionChampion(p, "sinnoh") };
  return null;
}
export const safariAreas = (location = SAFARI_AREA_ID, player) => {
  const areas = SAFARI_LOCATIONS[location] || [];
  if (!player) return areas;
  const tables = availableTables(areaFor(location), player);
  return areas.filter(area => tables.some(table => table.map === area.map));
};
export const SAFARI_MODES = {
  grass: { label: "Grass", method: "land", verb: "Search the grass" },
  fishing: { label: "Super Rod", method: "super-rod", verb: "Cast the Super Rod" },
  surf: { label: "Water", method: "surf", verb: "Search the water" },
  oldrod: { label: "Old Rod", method: "old-rod", verb: "Cast the Old Rod" },
  goodrod: { label: "Good Rod", method: "good-rod", verb: "Cast the Good Rod" },
  rocksmash: { label: "Rock Smash", method: "rock-smash", verb: "Search the rocks" },
};
// A Safari run uses the same region-specific rod unlocks as expeditions.
export function safariModeBlock(p, location, mode) {
  const method = SAFARI_MODES[mode]?.method;
  if (!method || !["old-rod", "good-rod", "super-rod"].includes(method)) return null;
  const area = areaFor(location);
  const block = approachBlock(p, method, area);
  if (block) return block;
  if (!rodEarned(p, method, area?.region || "kanto")) {
    const rod = rodQuestFor(method, area?.region || "kanto");
    return `You need the ${rod?.name || "fishing rod"} to fish here.`;
  }
  return null;
}

// Things lying in the Safari Zone. The area adds its own stone to the usual finds.
const AREA_STONE = { center: "leaf_stone", east: "thunder_stone", north: "fire_stone", west: "water_stone" };
// Weights are out of 1000: the egg is the rarest find at 2%, then Ultra Ball and Max Revive at about 5% each.
const FIND_TABLE = [
  { weight: 245, reward: { great: 2 } },
  { weight: 245, reward: { balls: 3 } },
  { weight: 196, reward: "research" }, // 50 to 100 points, in steps of 5
  { weight: 49, reward: { items: { rarecandy: 1 } } },
  { weight: 49, reward: "research" },
  { weight: 98, reward: "stone" },
  { weight: 49, reward: { ultra: 1 } },
  { weight: 49, reward: { items: { maxrevive: 1 } } },
  { weight: 20, reward: "egg" }, // 2%; usually a common egg, now and then better
];
export const FIND_RESEARCH_MIN = 50,
  FIND_RESEARCH_MAX = 100,
  FIND_RESEARCH_STEP = 5;
export const FIND_EGG_PERCENT = 2;
const FIND_EGG_TIERS = [["common", 70], ["uncommon", 25], ["rare", 5]];
export const WARDEN_RESEARCH_PER_CATCH = 50;
const resolveFind = (reward, area, randomInt) => {
  if (reward === "stone") return { items: { [AREA_STONE[area] || "leaf_stone"]: 1 } };
  if (reward === "research")
    return { research: FIND_RESEARCH_MIN + FIND_RESEARCH_STEP * randomInt((FIND_RESEARCH_MAX - FIND_RESEARCH_MIN) / FIND_RESEARCH_STEP + 1) };
  if (reward === "egg") {
    let roll = randomInt(100);
    for (const [tier, share] of FIND_EGG_TIERS) {
      if (roll < share) return { egg: tier };
      roll -= share;
    }
    return { egg: "common" };
  }
  return reward;
};
const NOTHING = {
  grass: ["You wandered through the tall grass, but nothing stirred.", "Only footprints here. Whatever made them is long gone.", "A cool breeze rustles the grass. Nothing else."],
  fishing: ["No bites. The water is still.", "Your line comes back empty.", "Something swam past, but did not bite."],
};
const REWARD_NAMES = { balls: "Poké Ball", great: "Great Ball", ultra: "Ultra Ball", master: "Master Ball", tickets: "Expedition ticket" };
const itemName = (id) => ITEMS[id]?.name || id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
// "2 Great Balls, 1 Rare Candy": what a reward was, for the log and the report.
export function describeRewards(given = {}) {
  const parts = [];
  for (const [key, label] of Object.entries(REWARD_NAMES)) if (given[key]) parts.push(`${given[key]} ${label}${given[key] > 1 ? "s" : ""}`);
  for (const [id, n] of Object.entries(given.items || {})) parts.push(`${n} ${itemName(id)}${n > 1 && !/s$/.test(itemName(id)) ? "s" : ""}`);
  if (given.research) parts.push(`${given.research} research points`);
  if (given.egg) parts.push("an egg");
  return parts.join(", ");
}
const pickFind = (area, randomInt) => {
  const total = FIND_TABLE.reduce((n, f) => n + f.weight, 0);
  let roll = randomInt(total);
  for (const f of FIND_TABLE) {
    if (roll < f.weight) return resolveFind(f.reward, area, randomInt);
    roll -= f.weight;
  }
  return resolveFind(FIND_TABLE[0].reward, area, randomInt);
};

export const hasRun = (p) => !!p?.safari && !p.safari.ended;
const must = (p) => {
  if (!hasRun(p)) throw Error("You are not on a Safari run.");
  return p.safari;
};
const nameOf = (species) => speciesData(species)?.name || species;
const idOf = (species) => speciesData(species)?.id;

// ── What can be found ────────────────────────────────────────────────────────────────────────────────────────
// `view` is a time of day ("morning", "day", "night"), or what safariView gives: { time, day, national }. Without a day the
// Great Marsh shows Platinum's plain table, with its two daily slots as they sit in the data.
export function safariPool(areaId, mode, location = SAFARI_AREA_ID, view = null) {
  const area = safariAreas(location).find((a) => a.id === areaId),
    method = SAFARI_MODES[mode]?.method;
  if (!area || !method) throw Error("Choose a Safari area and how to look.");
  const { time = null, day = null, national = false } = typeof view === "string" ? { time: view } : view || {};
  const visitor = location === GREAT_MARSH_ID && method === "land" && day != null ? marshDailySpecies(day, areaId, national) : null;
  return areaFor(location).tables
    .filter((t) => t.map === area.map && t.method === method && (!time || !t.time || t.time === "any" || t.time.split("+").includes(time)))
    .flatMap((t) => (visitor ? t.slots.map((s, i) => (MARSH_DAILY_SLOTS.includes(i) ? { ...s, species: visitor } : s)) : t.slots));
}
// Each species the area can show, with its share of the encounters, rarest last.
export function safariFinds(areaId, mode, location = SAFARI_AREA_ID, view = null) {
  const pool = safariPool(areaId, mode, location, view),
    total = pool.reduce((n, s) => n + s.weight, 0),
    by = new Map();
  for (const s of pool) by.set(s.species, (by.get(s.species) || 0) + s.weight);
  return [...by]
    .map(([species, weight]) => {
      const share = weight / total;
      return { species, share, rarity: share >= 0.15 ? "common" : share >= 0.05 ? "uncommon" : "rare" };
    })
    .sort((a, b) => b.share - a.share);
}
// Display only. An arrow is encounter frequency, never Safari Ball catch
// chance. In a timed Safari, compare the SAME habitat and method across the
// three periods. A best period may tie another, but must improve on at least
// one; an always-present species with identical shares gets no arrow.
const SAFARI_WINDOWS = ["morning", "day", "night"];
const shareMap = (area, mode, location, view) => new Map(safariFinds(area, mode, location, view).filter(f=>f.share>0).map(f=>[f.species,f.share]));
const SHARE_EPSILON = 1e-10;
export function safariBoostReasons(areaId, mode, location = SAFARI_AREA_ID, view = null, player = null) {
  const available = safariAreas(location, player);
  if (!available.some(a=>a.id===areaId) || (player && safariModeBlock(player,location,mode))) return new Map();
  const here = shareMap(areaId, mode, location, view);
  const boosts = new Map();
  const timed = location === "johto-safari-zone" || location === GREAT_MARSH_ID;
  const clock = typeof view === "string" ? {time:view} : view || {};
  if (timed) {
    if (!SAFARI_WINDOWS.includes(clock.time)) return boosts;
    const windows = SAFARI_WINDOWS.map(time=>shareMap(areaId,mode,location,{...clock,time}));
    for (const [species,share] of here) {
      const shares = windows.map(m=>m.get(species)||0);
      if (share >= Math.max(...shares)-SHARE_EPSILON && share > Math.min(...shares)+SHARE_EPSILON)
        boosts.set(species,"window");
    }
    // The Marsh replaces two ordinary land slots with a daily visitor.
    // A visitor that does not actually raise the current share is not a boost.
    if (location === GREAT_MARSH_ID && mode === "grass" && clock.day != null) {
      const visitor = marshDailySpecies(clock.day,areaId,clock.national);
      const baseline = shareMap(areaId,mode,location,{...clock,day:null});
      if ((here.get(visitor)||0) > (baseline.get(visitor)||0)+SHARE_EPSILON)
        boosts.set(visitor,"daily");
    }
    return boosts;
  }
  // Static Kanto/Hoenn habitats keep their genuine area differences, relative
  // only to habitats that are unlocked and have this same search method.
  const shares=available.map(a=>shareMap(a.id,mode,location,view)).filter(m=>m.size);
  for (const [species,share] of here) {
    const average=shares.reduce((sum,m)=>sum+(m.get(species)||0),0)/shares.length;
    if (share > average+SHARE_EPSILON && share >= 1.4*average-SHARE_EPSILON) boosts.set(species,"area");
  }
  return boosts;
}
export function safariBoosted(areaId, mode, location = SAFARI_AREA_ID, view = null, player = null) {
  return new Set(safariBoostReasons(areaId,mode,location,view,player).keys());
}
const draw = (areaId, mode, randomInt, rustle = false, location = SAFARI_AREA_ID, view = null) => {
  const pool = safariPool(areaId, mode, location, view).map((s) => ({ ...s })),
    total = pool.reduce((n, s) => n + s.weight, 0);
  if (!total) throw Error("Choose an available way to look in this area.");
  // Rustling grass favours the rare species: the ones with under 15% of the encounters count extra.
  if (rustle) {
    const by = new Map();
    for (const s of pool) by.set(s.species, (by.get(s.species) || 0) + s.weight);
    for (const s of pool) if ((by.get(s.species) || 0) / total < 0.15) s.weight *= SAFARI_RUSTLE_BOOST;
  }
  const sum = pool.reduce((n, s) => n + s.weight, 0);
  let roll = randomInt(sum);
  for (const s of pool) {
    if (roll < s.weight) {
      const level = s.minLevel === s.maxLevel ? s.minLevel : s.minLevel + randomInt(s.maxLevel - s.minLevel + 1);
      return { species: s.species, level };
    }
    roll -= s.weight;
  }
  throw Error("Invalid Safari table.");
};

// ── Catching and fleeing: FireRed's Safari rules (pokefirered battle_main.c, battle_ai_script_commands.c) ──
// Each Pokémon has a catch factor (catch rate x 100 / 1275, so 0-20) and an escape factor (its Safari flee
// rate x 100 / 1275, at least 2). A Rock doubles the catch factor (max 20) and makes it angry for 2-6 turns
// (added up, max 6), which doubles its flee chance (max 100%); when the anger wears off the catch factor goes
// back to normal. Bait halves the catch factor but never below 3 (so for Chansey, Tauros, Scyther, Dratini and
// the like it doesn't lower it, and for Chansey it raises it) and makes it eat for 2-6 turns, which cuts its
// flee chance to a quarter; the halved catch factor stays after it stops eating. Bait and Rock cancel each other.
// It decides whether to run at the start of the turn, so your Bait or Rock changes its odds from the next turn.
export const SAFARI_FLEE_RATES = {
  nidoranf: 50, nidorina: 75, nidoranm: 50, nidorino: 75, paras: 50, parasect: 75, venonat: 50, venomoth: 75,
  psyduck: 50, poliwag: 50, slowpoke: 50, doduo: 50, exeggcute: 75, rhyhorn: 75, chansey: 125, kangaskhan: 125,
  goldeen: 50, seaking: 75, scyther: 125, pinsir: 125, tauros: 125, magikarp: 25, dratini: 100, dragonair: 125,
};
export const baseCatchFactor = (species) => Math.floor(((speciesData(species)?.catchRate ?? 45) * 100) / 1275);
export const escapeFactor = (species) => Math.max(2, Math.floor(((SAFARI_FLEE_RATES[idOf(species)] || 0) * 100) / 1275));
// The current state of an encounter (older saves only kept a mood, so fill in from that).
function safariState(species, s = {}) {
  const base = baseCatchFactor(species);
  return {
    catchFactor: s.catchFactor ?? (s.mood === "angry" ? Math.min(20, base * 2) : s.mood === "eating" ? Math.max(3, base >> 1) : base),
    rock: s.rock ?? (s.mood === "angry" ? s.moodTurns || 1 : 0),
    bait: s.bait ?? (s.mood === "eating" ? s.moodTurns || 1 : 0),
  };
}
const moodOf = (s) => (s.rock ? "angry" : s.bait ? "eating" : "calm");
// The "odds" value of Gen 3's catch formula for a Safari Ball (1.5x) at full health.
export function safariOdds(species, state) {
  const { catchFactor } = safariState(species, state);
  const rate = Math.min(255, Math.floor((catchFactor * 1275) / 100));
  return Math.floor(Math.floor((rate * 15) / 10) / 3);
}
// The chance that one Safari Ball catches it (all four shakes succeed).
export function safariCatchChance(species, { shiny = false, ...state } = {}) {
  const odds = safariOdds(species, state);
  if (odds >= 255) return 1;
  if (!odds) return 0;
  const root = Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / odds)))));
  const check = Math.floor(1048560 / root);
  return Math.min(1, (check / 65536) ** 4 * (shiny ? 2 : 1));
}
// The chance it runs on its turn: its escape factor x 5%, doubled while angry, a quarter while eating.
export function fleeChance(species, state) {
  const s = safariState(species, typeof state === "string" ? { mood: state } : state);
  const e = escapeFactor(species);
  const rate = s.rock ? Math.min(20, e * 2) : s.bait ? Math.max(1, Math.floor(e / 4)) : e;
  return (rate * 5) / 100;
}
// What the player can see: the mood, and how close it is to running. (The numbers stay hidden.)
export function safariCues(species, state) {
  const s = safariState(species, typeof state === "string" ? { mood: state } : state);
  const mood = moodOf(s),
    f = fleeChance(species, s),
    base = baseCatchFactor(species);
  const catchNote = s.catchFactor > base ? "Easier to catch" : s.catchFactor < base ? "Harder to catch" : "";
  const fleeNote = mood === "eating" ? "less likely to leave" : mood === "angry" ? "more likely to leave" : "";
  const hint = [catchNote, fleeNote].filter(Boolean).join(", ");
  return {
    mood: mood === "eating" ? "Eating" : mood === "angry" ? "Angry" : "Watching you",
    bolt: f >= 0.45 ? "Looks ready to bolt" : f >= 0.25 ? "Restless" : f <= 0.1 ? "Settled" : "Wary",
    boltLevel: f >= 0.45 ? 3 : f >= 0.25 ? 2 : f <= 0.1 ? 0 : 1,
    hint: hint ? hint[0].toUpperCase() + hint.slice(1) + "." : "",
  };
}
// The shiny chance here ignores the regular chain on purpose (the Shiny Charm still counts).
export const safariShinyChance = (p) => Math.min(SHINY_CEILING, shinyChance(0) * charmMultiplier(p));

// ── The run ──────────────────────────────────────────────────────────────────────────────────────────────────
export function startSafari(p, { now = Date.now(), location = SAFARI_AREA_ID } = {}) {
  if (p.gymRun?.active) throw Error("Finish or leave your Gym run first.");
  if (hasRun(p)) throw Error("You already have a Safari run in progress.");
  if (!isSafariLocation(location)) throw Error("Choose a Safari location.");
  assertAreaUnlocked(p, location);
  if (!p.simulated) {
    if ((p.tickets || 0) < 1) throw Error("A Safari run needs one Expedition ticket.");
    p.tickets--;
    recordItemUse(p, "ticket");
  }
  p.safari = {
    id: `${now.toString(36)}`,
    startedAt: now,
    location,
    searches: SAFARI_SEARCHES,
    balls: SAFARI_BALLS,
    area: safariAreas(location)[0].id,
    mode: "grass",
    encounter: null,
    log: "You entered the Safari Zone.",
    ended: false,
    report: { catches: [], sightings: [], escaped: [], searches: 0, balls: 0, finds: [], warden: null },
  };
  return p.safari;
}
export function safariSearch(p, { area, mode }, { creature, randomInt, now = Date.now() }) {
  const run = must(p);
  if (run.encounter) throw Error("Deal with the Pokémon in front of you first.");
  if (run.searches < 1) throw Error("You are out of steps.");
  const location = run.location || SAFARI_AREA_ID;
  if (!safariAreas(location, p).some(candidate => candidate.id === area))
    throw Error("This Safari area is not unlocked yet.");
  const block = safariModeBlock(p, location, mode);
  if (block) throw Error(block);
  if (location === "johto-safari-zone" && run.area === "center") run.area = "grassland";
  const view = safariView(p, location, now);
  const found = draw(area, mode, randomInt, false, location, view); // also checks the area and mode // also checks the area and mode
  // Walking to another area costs extra steps (the very first walk of the run is free to place).
  const travel = run.report.searches > 0 && run.area !== area ? SAFARI_TRAVEL : 0;
  if (travel && run.searches < 1 + travel) throw Error("Not enough steps left to reach that area. Stay where you are for the last one.");
  run.searches -= 1 + travel;
  run.report.searches += 1 + travel;
  run.area = area;
  run.mode = mode;
  // The transient find receipt drives item artwork only; the report keeps its existing text.
  run.lastFind = null;
  const odds = SAFARI_ODDS[mode],
    outcome = randomInt(100);
  const wayThere = travel ? `You made your way to the ${safariAreas(location).find((a) => a.id === area).name} area. ` : "";
  if (outcome >= odds.pokemon) {
    if (outcome < odds.pokemon + odds.find) {
      const reward = pickFind(area, randomInt),
        given = grantRewards(p, reward),
        text = describeRewards(given) || "something, but your bag was full";
      run.lastFind = given;
      run.report.finds.push(text);
      run.log = `${wayThere}You spotted something in the ${["fishing", "surf", "oldrod", "goodrod"].includes(mode) ? "water" : mode === "rocksmash" ? "rocks" : "grass"}: ${text}!`;
    } else {
      const lines = NOTHING[mode === "rocksmash" ? "grass" : mode === "grass" ? "grass" : "fishing"];
      run.log = wayThere + lines[randomInt(lines.length)];
    }
    if (run.searches < 1) endSafari(p, "searches");
    return run;
  }
  // A Pokémon. In the grass, sometimes it is the rustling kind that favours rare species.
  const rustle = mode === "grass" && randomInt(100) >= 100 - SAFARI_RUSTLE_PERCENT;
  const pick = rustle ? draw(area, mode, randomInt, true, location, view) : found;
  const mon = banWildMoves(creature(pick.species, pick.level, safariShinyChance(p)));
  mon.area = location;
  mon.method = SAFARI_MODES[mode].method;
  mon.safari = true;
  // Unfamiliar species are silhouettes until the encounter is over (the same rule as the area sightings).
  const known = !!p.pokedex?.seen?.includes(idOf(pick.species));
  run.encounter = { mon, known, mood: "calm", catchFactor: baseCatchFactor(pick.species), rock: 0, bait: 0, turns: 0, area, mode, rustle };
  recordAreaEncounter(p, location, pick.species, "active");
  run.log =
    wayThere +
    (rustle ? "The grass is rustling hard! " : "") +
    (known
      ? ["fishing", "oldrod", "goodrod"].includes(mode)
        ? `You got a bite! A wild ${nameOf(pick.species)} appeared!`
        : `A wild ${nameOf(pick.species)} appeared!`
      : ["fishing", "oldrod", "goodrod"].includes(mode)
        ? "You got a bite! Something is on the line."
        : mode === "surf" ? "Something is moving in the water." : mode === "rocksmash" ? "Something is moving among the rocks." : "Something is moving in the grass!");
  return run;
}
// Skip and take exactly one normal search in the same area/method, in one saved action.
export function safariKeepSearching(p, { encounterId } = {}, { creature, randomInt, now = Date.now() }) {
  const run = must(p), enc = run.encounter;
  if (!enc) throw Error("There is no Pokémon in front of you. Search first.");
  if (!encounterId || enc.mon.id !== encounterId) throw Error("This encounter has changed. Try again.");
  if (run.searches < 1) throw Error("You are out of steps.");
  if (run.balls < 1) throw Error("You have no Safari Balls.");
  const location = run.location || SAFARI_AREA_ID;
  const storedArea = enc.area || run.area;
  const area = location === "johto-safari-zone" && storedArea === "center" ? "grassland" : storedArea;
  const mode = enc.mode || run.mode || "grass";
  if (!safariAreas(location,p).some(a=>a.id===area)) throw Error("This Safari area is not unlocked yet.");
  const block = safariModeBlock(p,location,mode);
  if (block) throw Error(block);
  if (!safariPool(area,mode,location,safariView(p,location,now)).some(entry=>entry.weight>0)) throw Error("Choose an available way to look in this area.");
  safariAct(p,"leave",{randomInt});
  // The saved encounter identifies the current area; never charge travel for this shortcut.
  run.area=area;
  return safariSearch(p,{area,mode},{creature,randomInt,now});
}

const them = (enc) => (enc.known ? nameOf(enc.mon.species) : "It");
const theirs = (enc) => (enc.known ? nameOf(enc.mon.species) : "The Pokémon");

// Ends the encounter in front of the player, recording how it ended, and ends the run if nothing is left to spend.
function resolve(p, how, caught = false) {
  const run = p.safari,
    enc = run.encounter,
    species = enc.mon.species,
    id = idOf(species);
  run.encounter = null;
  const firstSight = !p.pokedex?.seen?.includes(id);
  registerDex(p, species, caught, false);
  if (caught) run.report.catches.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, first: !enc.known });
  else {
    const sighting = firstSight || !enc.known;
    run.report.escaped.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, how, sighting });
    if (sighting) run.report.sightings.push({ species });
  }
  if (run.searches < 1 || run.balls < 1) endSafari(p, run.balls < 1 ? "balls" : "searches");
}
// The Warden pays for what you caught: a little per Pokémon, more for a big haul or a rare one.
function wardenReward(p, run) {
  const caught = run.report.catches,
    rare = caught.some((c) => safariFindsAnywhere(c.species, run.location || SAFARI_AREA_ID, safariView(p, run.location, run.startedAt)) || c.shiny);
  const reward = {};
  if (caught.length) reward.research = WARDEN_RESEARCH_PER_CATCH * caught.length;
  if (caught.length >= 2) reward.great = 3;
  if (caught.length >= 4 || rare) {
    reward.ultra = 2;
    reward.items = { rarecandy: 1 };
  }
  if (!Object.keys(reward).length) return { given: {}, text: "" };
  const given = grantRewards(p, reward);
  return { given, text: describeRewards(given) };
}
// A species counts as a rare catch if it is rare in any Safari area.
const safariFindsAnywhere = (species, location, view = null) =>
  safariAreas(location).some((a) => (location === SAFARI_AREA_ID ? ["grass", "fishing"] : Object.keys(SAFARI_MODES)).some((m) => safariFinds(a.id, m, location, view && view.day != null ? { day: view.day, national: view.national } : null).some((f) => f.species === species && f.rarity === "rare")));
export function endSafari(p, reason = "left") {
  const run = p.safari;
  if (!run || run.ended) return run;
  if (run.encounter) {
    const enc = run.encounter,
      species = enc.mon.species;
    run.encounter = null;
    registerDex(p, species, false, false);
    run.report.escaped.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, how: "left", sighting: !enc.known });
    if (!enc.known) run.report.sightings.push({ species });
  }
  run.ended = true;
  run.endReason = reason;
  run.report.warden = wardenReward(p, run);
  const thanks = run.report.warden.text ? ` The Warden thanks you: ${run.report.warden.text}.` : "";
  run.log =
    (reason === "balls" ? "You are out of Safari Balls. The run is over." : reason === "searches" ? "You are out of steps. The run is over." : "You left the Safari Zone.") + thanks;
  return run;
}
// Caught: the Pokémon joins the collection. Repeat catches pay like regular ones, and the party gets no EXP.
function award(p, mon) {
  const location = p.safari?.location || SAFARI_AREA_ID;
  const first = !isRepeatCatch(p, mon.species);
  const research = first ? awardWildResearch(p, "firstCatch") : awardWildResearch(p, "catch", { active: true });
  ensureItems(p);
  const candy = awardCatchCandy(p, mon.species, !first);
  registerDex(p, mon.species, true);
  recordResearch(p, { kind: "catch", species: mon.species, level: mon.level, area: location, active: true, safari: true, shiny: !!mon.shiny, ball: SAFARI_BALL_ID });
  stampRegion(p, mon, location);
  mon.ball = SAFARI_BALL_ID;
  recordLegacyPokemon(p, "catch", mon, { label: location });
  p.party.push(mon);
  if (p.teamIds && p.teamIds.length < 6) p.teamIds.push(mon.id);
  return { first, research, ...candy };
}
export function safariAct(p, action, { randomInt }) {
  const run = must(p),
    enc = run.encounter;
  if (!enc) throw Error("There is no Pokémon in front of you. Search first.");
  const mon = enc.mon,
    species = mon.species;
  const chance = (r) => randomInt(100000) / 100000 < r;
  if (action === "leave") {
    run.log = `You left ${them(enc) === "It" ? "it" : nameOf(species)} alone.`;
    resolve(p, "left");
    return run;
  }
  if (!["ball", "bait", "rock"].includes(action)) throw Error("Choose Throw Ball, Bait, Rock or Leave.");
  enc.turns++;
  Object.assign(enc, safariState(species, enc));
  delete enc.moodTurns;
  // It makes up its mind to run (or stay) at the start of the turn, before your move.
  const flees = chance(fleeChance(species, enc));
  let message = "";
  if (action === "ball") {
    if (run.balls < 1) throw Error("You have no Safari Balls.");
    run.balls--;
    run.report.balls++;
    const thrown = "You threw a Safari Ball!";
    const odds = safariCatchChance(species, { ...enc, shiny: mon.shiny });
    // Four shake checks; together they are the catch chance.
    const shake = odds ** 0.25;
    let shakes = 0;
    while (shakes < 4 && chance(shake)) shakes++;
    if (shakes === 4) {
      const r = award(p, mon);
      const bonus = r.candy ? " +1 Rare Candy." : r.familyCandy ? ` +1 ${familyCandyLabel(r.familyCandy)}.` : "";
      run.log = `${thrown} Gotcha! ${nameOf(species)} was caught!` + (r.first ? " New Pokédex entry." : bonus);
      resolve(p, "caught", true);
      return run;
    }
    message = `${thrown} ` + [`Oh no! ${theirs(enc)} broke free!`, "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Shoot! It was so close, too!"][shakes];
    if (run.balls < 1) {
      run.log = `${message} You are out of Safari Balls.`;
      resolve(p, "noBalls");
      return run;
    }
  } else if (action === "bait") {
    run.report.bait = (run.report.bait || 0) + 1;
    enc.bait = Math.min(6, enc.bait + 2 + randomInt(5));
    enc.rock = 0;
    enc.catchFactor = Math.max(3, enc.catchFactor >> 1);
    message = `You tossed some bait. ${them(enc)} is eating!`;
  } else {
    run.report.rocks = (run.report.rocks || 0) + 1;
    enc.rock = Math.min(6, enc.rock + 2 + randomInt(5));
    enc.bait = 0;
    enc.catchFactor = Math.min(20, enc.catchFactor << 1);
    message = `You threw a rock. ${them(enc)} is angry!`;
  }
  // Its turn: it runs if it decided to, or else watches, and its anger or appetite wears off by one turn.
  if (flees) {
    run.log = `${message} ${theirs(enc)} ran away!`;
    resolve(p, "fled");
    return run;
  }
  if (enc.rock) {
    if (--enc.rock === 0) enc.catchFactor = baseCatchFactor(species);
  } else if (enc.bait) enc.bait--;
  enc.mood = moodOf(enc);
  run.log = message;
  return run;
}
export function closeSafari(p) {
  if (p.safari?.ended) p.safari = null;
  return null;
}
