import {noteCoopCatch} from "./cooperative-research.js";
import { gameDay, gameWeek } from "./reset-clock.js";
import { recordItemUse } from "./item-usage.js";
import {
  addTrainerXP,
  awardExploration,
  badgeCount,
  badgeCountIn,
  trainerLevel,
  assertAreaUnlocked,
} from "./trainer-progress.js";
import { areaFor } from "./expeditions.js";
import { oakEvent } from "./oak-requests.js";
import { grantRewards, shownRewards } from "./rewards.js";
import { payInMoney } from "./money.js";
import { eggWin } from "./eggs.js";
import { speciesData } from "./game-data.js";
import { kantoCaught } from "./kanto-dex.js";
import { withResearchGain, toFive, boostRepeatableResearch } from "./research-gain.js";
import { regionOpen, regionChampion } from "./region-content.js";
import { extraGoals } from "./extra-goals.js";
import { EXTRA_CHAINS } from "./extra-journal.js";
import { bump, counters, noteBall } from "./research-extra.js";
import { timeOfDayFor } from "./time-of-day.js";
import { JOHTO_CHAINS, JOHTO_RANK_STEPS, JOHTO_MONEY_CHAINS, noteJohtoCatch } from "./johto-journal.js";
import regionalLegends from "./data/regional-legendaries.json" with { type: "json" };
import hoennLegends from "./data/hoenn-legendaries.json" with {type:"json"};
import sinnohLegends from "./data/sinnoh-legendaries.json" with { type: "json" };
import { SINNOH_CHAINS, SINNOH_RANK_STEPS, SINNOH_MONEY_CHAINS } from "./sinnoh-journal.js";
import { HOENN_CHAINS, HOENN_RANK_STEPS, HOENN_MONEY_CHAINS } from "./hoenn-journal.js";
import { SHINY_CHAINS } from "./shiny-journal.js";
import { LONG_CHAINS } from "./long-haul.js";
import { extendEndgameChains } from "./endgame-goals.js";
import { noteSpecies } from "./species-log.js";
import { SHINY_BASE, SHINY_SCALE, SHINY_CEILING, charmMultiplier, shinyChanceFor } from "./trainer-actions.js";
export const LEGENDARIES = [
  {
    id: "articuno",
    species: "Articuno",
    title: "A Chill in the Caverns",
    area: "seafoam-islands",
    location: "Seafoam Islands",
    level: 50,
    minBadges: 3, requiredBadges: ["soul"], // Surf is enabled by Soul, independent of optional Gym order
    types: ["Water", "Ice"],
  },
  {
    id: "zapdos",
    species: "Zapdos",
    title: "Unusual Electrical Activity",
    area: "power-plant",
    location: "Power Plant",
    level: 50,
    minBadges: 3, requiredBadges: ["soul"], // Surf is enabled by Soul, independent of optional Gym order
    types: ["Electric"],
  },
  {
    id: "moltres",
    species: "Moltres",
    title: "Embers Beyond the Summit",
    area: "victory-road",
    location: "Victory Road",
    level: 50,
    minBadges: 8, // Gym badges needed before permit research counts
    types: ["Fire"],
  },
  {
    id: "mewtwo",
    species: "Mewtwo",
    title: "The Cerulean Investigation",
    area: "cerulean-cave",
    location: "Cerulean Cave",
    level: 70,
    minBadges: 8, // Gym badges needed before permit research counts
    types: [],
  },
  {
    id: "mew",
    species: "Mew",
    title: "The Kanto Mystery",
    area: "pallet-town",
    location: "Pallet Town",
    level: 30, // Emerald's Faraway Island Mew (the cartridge level)
    minBadges: 8, // Gym badges needed before permit research counts
    types: [],
  },
];
export const legendaryQuestsFor = (p) => [...LEGENDARIES, ...hoennLegends.quests, ...regionalLegends.quests, ...sinnohLegends.quests].filter(l => regionOpen(p, l.region));
// Legendary clues: an investigation stays closed until enough clues have turned up on idle expeditions in its region.
export const CLUE_ENCOUNTERS = 12; // how far an expedition must get to bring a clue home
export const cluesNeeded = (l) => (l.eventOnly || l.level >= 70 || l.id === "mew" ? 5 : 3);
// Investigations already under way before clues existed stay open.
export const cluesFound = (p, l, s) =>
  !!(p.simulated || s?.discovered || s?.firstClaimed || s?.caughtCount > 0 || p.quests?.caughtLegends?.includes(l.id) || (s?.clues || 0) >= cluesNeeded(l));
// One clue per long enough expedition, for the region's first legendary still missing clues.
export function awardLegendaryClue(p, region, encounters, now = Date.now()) {
  if (encounters < CLUE_ENCOUNTERS) return null;
  const q = ensureResearch(p, now);
  const l = legendaryQuestsFor(p).find((l) => (l.region || "kanto") === region && !cluesFound(p, l, q.legends[l.id]));
  if (!l) return null;
  const s = q.legends[l.id];
  s.clues = (s.clues || 0) + 1;
  if (l.id === "mew" && s.clues >= cluesNeeded(l) && q.totals.areas.length >= 5) s.discovered = true;
  return { id: l.id, title: l.title, location: l.location, have: s.clues, need: cluesNeeded(l) };
}
// One free swap of a daily objective per day, for one that is not finished yet.
export function rerollDaily(p, body, now = Date.now(), pick = Math.random) {
  const q = ensureResearch(p, now),
    period = q.daily;
  if (body.key !== period.key) throw Error("This research period has refreshed.");
  if (period.rerolled) throw Error("You have already swapped an objective today.");
  const goals = questGoals(p, "daily", now),
    goal = goals.find((g) => g.id === body.id);
  if (!goal) throw Error("Research assignment not found.");
  if (period.claimed.includes(goal.id) || goal.value >= goal.target) throw Error("A finished objective cannot be swapped.");
  const level = levelOf(p),
    groups = new Set(period.picks.filter((id) => id !== goal.id).map((id) => POOL.daily.find((g) => g.id === id)?.group));
  const open = POOL.daily.filter((g) => level >= g.level && (!g.open || g.open(p)) && !period.picks.includes(g.id));
  const choices = open.filter((g) => !groups.has(g.group));
  const from = choices.length ? choices : open;
  // Prefer one that is not already finished, so a swap is never free money.
  const unfinished = from.filter((g) => {
    const trial = { ...p, quests: { ...q, daily: { ...period, picks: [g.id] } } };
    const view = questGoals(trial, "daily", now)[0];
    return view && view.value < view.target;
  });
  const options = unfinished.length ? unfinished : from;
  if (!options.length) throw Error("There is nothing else to swap in today.");
  const next = options[Math.floor(pick() * options.length)];
  period.picks = period.picks.map((id) => (id === goal.id ? next.id : id));
  period.rerolled = true;
  return next.id;
}
export function periodKeys(now = Date.now()) {
  return { day: gameDay(now), week: gameWeek(now) };
}
function stats() {
  return {
    catches: 0,
    defeats: 0,
    areas: [],
    types: [],
    dailyClaims: 0,
    advancedWins: 0,
    // Counters for the rotating daily and weekly goals.
    byType: {},
    defeatByType: {},
    species: [],
    kinds: [],
    terrainClears: { route: 0, settlement: 0, landmark: 0 },
    idleCatches: 0,
    defeats20: 0,
    idleRuns: 0,
  };
}
// Saves from before the quest pool lack the newer counters.
function withCounters(s) {
  const fresh = stats();
  for (const k of Object.keys(fresh)) s[k] ??= fresh[k];
  return s;
}
function add(set, value) {
  if (value && !set.includes(value)) set.push(value);
}
function initialLegend() {
  return {
    discovered: false,
    firstClaimed: false,
    permits: 0,
    attempts: 0,
    caughtCount: 0,
    // Rematch shiny chain: catches of this legendary since its last shiny (see legendaryShinyChance).
    chain: 0,
    lastAttemptAt: null,
    repeatWeek: null,
    support: 0,
    progress: {
      visits: 0,
      typedDefeats: 0,
      activeClears: 0,
      lastExpedition: null,
    },
  };
}
// Saves from before rematches have no chain. A legend caught once counts as one catch toward its chain, unless the
// player already owns a shiny of it (that catch was the shiny, so the chain starts again from zero).
function migrateLegendChain(p, l, s) {
  if (Number.isSafeInteger(s.chain) && s.chain >= 0) return;
  const ownsShiny = (p.party || []).some((c) => c.species === l.species && c.shiny);
  s.chain = s.caughtCount > 0 && !ownsShiny ? 1 : 0;
}
// A legendary's rematch chain slowly improves its own shiny odds: every catch adds one more multiple of the normal
// (non-chain) odds, so n catches in a row without the shiny make it (n + 1) times the base chance. Shiny Charms
// still multiply the result and the usual 1-in-25 ceiling applies. Only catching it advances the chain.
export function legendaryShinyChance(p, id) {
  const chain = Math.max(0, Math.floor(p.quests?.legends?.[id]?.chain || 0));
  const base = SHINY_SCALE / (SHINY_BASE * SHINY_SCALE);
  return Math.min(SHINY_CEILING, base * (1 + chain) * charmMultiplier(p));
}
// The odds a legendary encounter actually rolls: its own rematch chain, or an active hunt chain on the same species if
// that happens to be better.
export const legendEncounterChance = (p, quest) =>
  Math.min(SHINY_CEILING, Math.max(legendaryShinyChance(p, quest.id), shinyChanceFor(p, quest.species)));
export function hasCaughtLegend(p, id) {
  return (p.quests?.legends?.[id]?.caughtCount || 0) > 0 || !!p.quests?.caughtLegends?.includes(id);
}
export function ensureResearch(p, now = Date.now()) {
  const keys = periodKeys(now);
  p.quests ??= {};
  const q = p.quests;
  q.totals ??= stats();
  q.caughtLegends ??= [];
  q.legends ??= {};
  for (const l of legendaryQuestsFor(p)) {
    q.legends[l.id] ??= initialLegend();
    migrateLegendChain(p, l, q.legends[l.id]);
  }
  for (const [period, key] of [
    ["daily", keys.day],
    ["weekly", keys.week],
  ]) {
    if (q[period]?.key !== key) {
      const previous = q[period]?.picks || [];
      q[period] = { key, stats: stats(), claimed: [], previous, ...(period === "weekly" ? { balanceVersion: 3, goalLevel: levelOf(p) } : {}) };
    }
    withCounters(q[period].stats);
    if (period === "weekly") q[period].goalLevel ??= levelOf(p);
    // The day's (or week's) goals are drawn once and kept, so they never change under the player.
    if (!q[period].picks) q[period].picks = drawGoals(p, period, q[period]);
  }
  withCounters(q.totals);
  discoverMew(p, q);
  advanceInvestigations(p, q);
  return q;
}
export const GOALS_PER_PERIOD = 4;
function discoverMew(p, q) {
  const mew = LEGENDARIES.find((l) => l.id === "mew");
  if (q.totals.areas.length >= 5 && cluesFound(p, mew, q.legends.mew)) q.legends.mew.discovered = true;
}
const levelOf = (p) => (p.simulated ? 100 : trainerLevel(p));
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
// Picks this period's goals from the pool: only quests the trainer's level
// allows, one easy goal always, never two on the same counter, and goals that
// were not in the previous period come first. The date is the seed.
export function drawGoals(p, period, state) {
  const level = levelOf(p),
    rand = seeded(`${period}:${state.key}:${p.trainerId || p.name || ""}`),
    eligible = POOL[period].filter((g) => level >= g.level && (!g.open || g.open(p)));
  // Anything already claimed this period stays in the list.
  const picks = (state.claimed || []).filter((id) => eligible.some((g) => g.id === id) || POOL[period].some((g) => g.id === id));
  const order = [...eligible];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const previous = new Set(state.previous || []);
  order.sort((a, b) => Number(previous.has(a.id)) - Number(previous.has(b.id)));
  const groups = new Set(picks.map((id) => POOL[period].find((g) => g.id === id)?.group));
  const take = (g) => {
    if (picks.includes(g.id)) return;
    picks.push(g.id);
    groups.add(g.group);
  };
  const easy = order.find((g) => g.tier === "S" && !groups.has(g.group));
  if (easy && !picks.some((id) => POOL[period].find((g) => g.id === id)?.tier === "S")) take(easy);
  for (const g of order) {
    if (picks.length >= GOALS_PER_PERIOD) break;
    if (!groups.has(g.group)) take(g);
  }
  for (const g of order) if (picks.length < GOALS_PER_PERIOD) take(g);
  return picks;
}
export function questGoals(p, period, now = Date.now()) {
  const q = ensureResearch(p, now),
    s = { ...q[period].stats, x: counters(p, period, now), dayIndex: Math.floor(Date.parse(q.daily.key) / 86400000) },
    level = period === "weekly" ? q.weekly.goalLevel : levelOf(p),
    dailyVariant = Math.floor(Date.parse(q.daily.key) / 86400000) % 2;
  return q[period].picks
    .map((id) => POOL[period].find((g) => g.id === id))
    .filter(Boolean)
    .map((g) => {
      let goal = g.make(s, level, dailyVariant);
      const weeklyV2 = period === "weekly" && q.weekly.balanceVersion >= 2;
      if (weeklyV2) goal = q.weekly.balanceVersion >= 3 ? demandingWeeklyGoal(goal, s, level) : longerWeeklyGoal(goal, s);
      const tuned = tunedRewards(goal.rewards, level, g.tier, period);
      // Goals that pay in research get the raise (daily 25 / 40 / 75 by difficulty, weekly +40%); the ones that pay Pokédollars keep their money values.
      let rewards = MONEY_GOALS.has(g.id) ? payInMoney(p, tuned) : withResearchGain(tuned, period, g.tier);
      // A Large daily goal pays its research (75 at the base) as well as its Pokédollars, which keep their old values.
      if (MONEY_GOALS.has(g.id) && period === "daily" && g.tier === "L") rewards = { ...rewards, research: withResearchGain(tuned, period, g.tier).research };
      if (weeklyV2) rewards = richerWeeklyRewards(rewards, q.weekly.balanceVersion >= 3 ? 8 : 4);
      if (rewards.research) rewards = boostRepeatableResearch(rewards); // final +25%, preserving original XP basis
      const { textFor, ...shown } = goal; // the text writer stays on the server
      return { tier: g.tier, ...shown, rewards: shownRewards(p, rewards) };
    });
}
export function longerWeeklyGoal(goal, stats) {
  if (goal.fixed) return goal;
  const target = goal.target * 3;
  if (goal.textFor) return { ...goal, target, text: goal.textFor(target) };
  const texts = {
    explore: `Successfully explore ${target} different locations.`,
    daily: `Claim ${target} daily assignments.`,
    types: `Catch wild Pokémon covering ${target} different types.`,
    collector: `Catch ${target} different species.`,
    typefocus: `Catch ${target} Pokémon that share a type.`,
    idlehaul: `Catch ${target} Pokémon through idle expeditions.`,
    marathon: `Catch ${target} wild Pokémon.`,
    campaign: `Defeat ${target} wild Pokémon.`,
    survey: `Win ${target} active battles against Lv. 40+ Pokémon.`,
  };
  // Only three terrain classes exist. Require three successful encounters in
  // each, instead of asking for nine impossible unique terrain classes.
  if (goal.id === "terrain") return { ...goal, target: 9,
    value: ["route", "settlement", "landmark"].reduce((n,k) => n + Math.min(3, stats.terrainClears?.[k] || 0), 0),
    text: "Finish 3 successful wild encounters on routes, 3 in cities/towns, and 3 in landmarks." };
  return { ...goal, target, text: texts[goal.id] || goal.text };
}
const CAPPED_AT_TRIPLE = new Set(["typefocus", "survey", "idlehaul"]);
export function demandingWeeklyGoal(goal, stats, level) {
  if (goal.fixed) return goal;
  if (goal.textFor) return { ...goal, target: goal.target * 3, text: goal.textFor(goal.target * 3) };
  const targets = { explore: Math.min(32, 8 + Math.floor(level / 3)), daily: 20,
    types: Math.min(15, 8 + Math.floor(level / 5)), collector: Math.min(40, 12 + Math.floor(level / 2)),
    typefocus: Math.min(150, 60 + level * 2), idlehaul: Math.min(80, 30 + level),
    marathon: Math.min(400, 150 + level * 5), campaign: Math.min(600, 250 + level * 5), survey: Math.min(200, 60 + level * 2) };
  if (goal.id === "terrain") return { ...goal, target: 24,
    value: ["route", "settlement", "landmark"].reduce((n, k) => n + Math.min(8, stats.terrainClears?.[k] || 0), 0),
    text: "Finish 8 successful wild encounters on routes, 8 in cities/towns, and 8 in landmarks." };
  // These three get exactly 3x the previous (V2) weekly target: their level-scaled floors made them 5-8x harder for 2x the pay.
  const target = CAPPED_AT_TRIPLE.has(goal.id) ? longerWeeklyGoal(goal, stats).target * 3 : Math.max(goal.target * 3, targets[goal.id] || goal.target);
  const text = { explore: `Successfully explore ${target} different locations.`, daily: `Claim ${target} daily assignments.`,
    types: `Catch wild Pokémon covering ${target} different types.`, collector: `Catch ${target} different species.`,
    typefocus: `Catch ${target} Pokémon that share a type.`, idlehaul: `Catch ${target} Pokémon through idle expeditions.`,
    marathon: `Catch ${target} wild Pokémon.`, campaign: `Defeat ${target} wild Pokémon.`, survey: `Win ${target} active battles against Lv. 40+ Pokémon.` }[goal.id];
  return { ...goal, target, text: text || goal.text };
}
export function richerWeeklyRewards(rewards, multiplier = 4) {
  const next = Object.fromEntries(Object.entries(rewards).map(([k,v]) => [k, typeof v === "number" ? v * multiplier : v]));
  if (rewards.items) next.items = Object.fromEntries(Object.entries(rewards.items).map(([id,n]) => [id,n*multiplier]));
  if (rewards.egg) next.egg = { common: "uncommon", uncommon: "rare", rare: "legendary", legendary: "legendary" }[rewards.egg];
  return next;
}
// Rewards grow with the trainer: research and party EXP up to 2.5x by Lv. 50, Poké
// Balls turn into Great Balls from Lv. 30, the bigger goals add Rare Candy from Lv. 40,
// and the hardest goals pay Ultra Balls (and weekly tickets) as the trainer climbs.
export function tunedRewards(rewards, level, tier, period = "daily") {
  const r = { ...rewards },
    mult = 1 + 1.5 * Math.min(1, (level - 1) / 49);
  if (r.research) r.research = Math.round(r.research * mult);
  delete r.xp; // Journal goals no longer pay Pokémon EXP (older saves' goals may still carry it)
  if (level >= 30 && r.balls) {
    r.great = (r.great || 0) + Math.ceil(r.balls / 2);
    delete r.balls;
  }
  if (level >= 40 && tier !== "S")
    r.items = { ...(r.items || {}), rarecandy: tier === "L" ? 2 : 1 };
  // Harder goals pay rare things: Ultra Balls from Lv. 20, and weekly large goals pay more tickets late.
  if (period === "daily") {
    if (tier === "L" && level >= 20) r.ultra = (r.ultra || 0) + (level >= 40 ? 2 : 1);
  } else {
    if (tier === "M" && level >= 20) r.ultra = (r.ultra || 0) + 1;
    if (tier === "L" && level >= 25) r.ultra = (r.ultra || 0) + (level >= 50 ? 3 : 2);
    if (tier === "L" && level >= 40) r.tickets = (r.tickets || 0) + 1;
    if (tier === "L" && level >= 15) r.egg = level >= 40 ? "rare" : "uncommon";
  }
  return r;
}
// Extra objectives that join the Journal as the trainer levels up. Targets
// grow with the trainer so a veteran is not handed beginner tasks.
export const EXTRA_GOALS = {
  daily: [
    {
      id: "sweep",
      level: 8,
      make: (s) => ({
        id: "sweep",
        title: "Habitat sweep",
        text: "Explore 2 different locations.",
        value: s.areas.length,
        target: 2,
        level: 8,
        rewards: { balls: 3, research: 20 },
      }),
    },
    {
      id: "specialist",
      level: 12,
      make: (s) => ({
        id: "specialist",
        title: "Type specialist",
        text: "Catch Pokémon of 2 different types.",
        value: s.types.length,
        target: 2,
        level: 12,
        rewards: { balls: 3, research: 20 },
      }),
    },
    {
      id: "veteran",
      level: 20,
      make: (s, lv) => {
        const target = Math.min(10, 5 + Math.floor((lv - 20) / 6));
        return {
          id: "veteran",
          title: "Veteran's round",
          text: `Defeat ${target} wild Pokémon.`,
          value: s.defeats,
          target,
          level: 20,
          rewards: { great: 2, research: 30 },
        };
      },
    },
  ],
  weekly: [
    {
      id: "marathon",
      level: 15,
      make: (s, lv) => {
        const target = Math.min(30, 15 + 5 * Math.floor((lv - 15) / 11));
        return {
          id: "marathon",
          title: "Field marathon",
          text: `Catch ${target} wild Pokémon.`,
          value: s.catches,
          target,
          level: 15,
          rewards: { great: 3, research: 80, tickets: 1 },
        };
      },
    },
    {
      id: "campaign",
      level: 22,
      make: (s, lv) => {
        const target = Math.min(80, 40 + 10 * Math.floor((lv - 22) / 7));
        return {
          id: "campaign",
          title: "Wild campaign",
          text: `Defeat ${target} wild Pokémon.`,
          value: s.defeats,
          target,
          level: 22,
          rewards: { great: 3, research: 70 },
        };
      },
    },
    {
      id: "survey",
      level: 30,
      make: (s) => ({
        id: "survey",
        title: "Deep survey",
        text: "Win 5 active battles against Lv. 40+ Pokémon.",
        value: s.advancedWins,
        target: 5,
        level: 30,
        rewards: { great: 4, research: 100, tickets: 1 },
      }),
    },
  ],
};
function baseGoals(period, s, dailyVariant, level = 1) {
  // Count goals grow with the trainer and reach their most by Trainer Lv. 50 (Kanto's cap): catches every
  // 12 levels, defeats every 8.
  const catchN = Math.min(5, 1 + dailyVariant + Math.floor((level - 1) / 12)),
    defeatN = Math.min(8, 2 + dailyVariant + Math.floor((level - 1) / 8));
  if (period === "daily")
    return [
      {
        id: "catch",
        title: "Catch report",
        text: `Catch ${catchN} wild Pokémon.`,
        value: s.catches,
        target: catchN,
        rewards: { balls: 3, research: 15 },
      },
      {
        id: "defeat",
        title: "Wild battle study",
        text: `Defeat ${defeatN} wild Pokémon.`,
        value: s.defeats,
        target: defeatN,
        rewards: { balls: 3, research: 15 },
      },
      {
        id: "explore",
        title: "Field observations",
        text: "Finish a wild encounter with a catch or victory in any location.",
        value: s.areas.length,
        target: 1,
        rewards: { balls: 2, research: 10 },
      },
    ];
  if (period === "weekly")
    return [
      {
        id: "explore",
        title: "Across Kanto",
        text: "Successfully explore 8 different locations.",
        value: s.areas.length,
        target: 8,
        rewards: { great: 3, research: 60, tickets: 1 },
      },
      {
        id: "daily",
        title: "Steady research",
        text: "Claim 4 daily assignments.",
        value: s.dailyClaims,
        target: 4,
        rewards: { great: 3, research: 40 },
      },
      {
        id: "types",
        title: "Habitat diversity",
        text: "Catch wild Pokémon covering 4 different types.",
        value: s.types.length,
        target: 4,
        rewards: { great: 2, research: 40 },
      },
    ];
  throw Error("Choose daily or weekly research.");
}
// The pool the daily and weekly goals are drawn from. `group` is the counter a
// goal depends on (never two of one group in a period); `tier` is S (easy), M or L.
const TIER = {
  daily: { S: { balls: 3, research: 15 }, M: { great: 2, research: 25 }, L: { great: 3, research: 40, xp: 30 } },
  weekly: { S: { great: 2, research: 40 }, M: { great: 3, research: 70 }, L: { great: 4, research: 100, tickets: 1 } },
};
const sum = (o, types) => types.reduce((n, t) => n + (o?.[t] || 0), 0);
const catchType = (id, title, types, level, tier = "S") => ({
  id,
  title,
  level,
  tier,
  group: "typecatch",
  make: (s) => ({
    id,
    title,
    text: `Catch ${types.length === 1 ? `a ${types[0]}-type` : `a ${types.slice(0, -1).join(", ")} or ${types.at(-1)}-type`} Pokémon.`,
    value: sum(s.byType, types),
    target: 1,
    rewards: TIER.daily[tier],
  }),
});
const base = (period, id) => (s, lv, v) => baseGoals(period, s, v, lv).find((g) => g.id === id);
const extra = (period, id) => (s, lv) => EXTRA_GOALS[period].find((g) => g.id === id).make(s, lv);
export const POOL = {
  daily: [
    { id: "catch", level: 1, tier: "S", group: "catches", make: base("daily", "catch") },
    { id: "defeat", level: 1, tier: "S", group: "defeats", make: base("daily", "defeat") },
    { id: "explore", level: 1, tier: "S", group: "areas", make: base("daily", "explore") },
    { id: "sweep", level: 8, tier: "M", group: "areas", make: extra("daily", "sweep") },
    { id: "specialist", level: 12, tier: "M", group: "types", make: extra("daily", "specialist") },
    { id: "veteran", level: 20, tier: "L", group: "defeats", make: extra("daily", "veteran") },
    catchType("water", "Shoreline catch", ["Water"], 1),
    catchType("grass", "Green thumb", ["Grass"], 1),
    catchType("bug", "Bug hunt", ["Bug"], 1),
    catchType("flying", "Sky watch", ["Flying"], 1),
    catchType("poisonground", "Down in the dirt", ["Poison", "Ground"], 3),
    catchType("elemental", "Elemental find", ["Fire", "Electric", "Ice"], 5, "M"),
    catchType("rarefind", "Rare type find", ["Psychic", "Fighting", "Rock"], 8, "M"),
    {
      id: "normalfoe",
      level: 1,
      tier: "S",
      group: "typedefeat",
      make: (s) => ({
        id: "normalfoe",
        title: "Everyday opponents",
        text: "Defeat 2 Normal-type Pokémon.",
        value: s.defeatByType?.Normal || 0,
        target: 2,
        rewards: TIER.daily.S,
      }),
    },
    {
      id: "level20",
      level: 10,
      tier: "M",
      group: "levelfoe",
      make: (s) => ({
        id: "level20",
        title: "Tougher foes",
        text: "Defeat a wild Pokémon of Lv. 20 or higher.",
        value: s.defeats20 || 0,
        target: 1,
        rewards: TIER.daily.M,
      }),
    },
    {
      id: "level40",
      level: 20,
      tier: "L",
      group: "levelfoe",
      make: (s) => ({
        id: "level40",
        title: "Advanced report",
        text: "Win an active battle against a Lv. 40+ wild Pokémon.",
        value: s.advancedWins,
        target: 1,
        rewards: TIER.daily.L,
      }),
    },
    {
      id: "idlecatch",
      level: 5,
      tier: "M",
      group: "idle",
      make: (s) => ({
        id: "idlecatch",
        title: "Away team",
        text: "Have an idle expedition catch a Pokémon.",
        value: s.idleCatches || 0,
        target: 1,
        rewards: TIER.daily.M,
      }),
    },
  ],
  weekly: [
    { id: "explore", level: 1, tier: "M", group: "areas", make: base("weekly", "explore") },
    { id: "daily", level: 1, tier: "M", group: "claims", make: base("weekly", "daily") },
    { id: "types", level: 1, tier: "M", group: "types", make: base("weekly", "types") },
    {
      id: "collector",
      level: 1,
      tier: "M",
      group: "species",
      make: (s) => ({
        id: "collector",
        title: "Collector's week",
        text: "Catch 8 different species.",
        value: s.species?.length || 0,
        target: 8,
        rewards: TIER.weekly.M,
      }),
    },
    {
      id: "typefocus",
      level: 5,
      tier: "M",
      group: "typecatch",
      make: (s) => ({
        id: "typefocus",
        title: "Type focus",
        text: "Catch 3 Pokémon that share a type.",
        value: Math.max(0, ...Object.values(s.byType || {})),
        target: 3,
        rewards: TIER.weekly.M,
      }),
    },
    {
      id: "terrain",
      level: 5,
      tier: "S",
      group: "areas",
      make: (s) => ({
        id: "terrain",
        title: "Varied terrain",
        text: "Explore a route, a town and a landmark.",
        value: s.kinds?.length || 0,
        target: 3,
        rewards: TIER.weekly.S,
      }),
    },
    {
      id: "idlehaul",
      level: 10,
      tier: "M",
      group: "idle",
      make: (s) => ({
        id: "idlehaul",
        title: "Idle haul",
        text: "Catch 5 Pokémon through idle expeditions.",
        value: s.idleCatches || 0,
        target: 5,
        rewards: TIER.weekly.M,
      }),
    },
    { id: "marathon", level: 15, tier: "L", group: "catches", make: extra("weekly", "marathon") },
    { id: "campaign", level: 22, tier: "L", group: "defeats", make: extra("weekly", "campaign") },
    { id: "survey", level: 30, tier: "L", group: "levelfoe", make: extra("weekly", "survey") },
  ],
};
{
  const added = extraGoals({ TIER, regionOpen, kantoChampion: (p) => !!p.simulated || regionChampion(p, "kanto") });
  POOL.daily.push(...added.dailyGoals);
  POOL.weekly.push(...added.weeklyGoals);
}
// Quest chains: a ladder of steps that open one after another, each paying a
// little more. Progress is the player's lifetime total, so a veteran simply
// claims the steps they have already earned, in order.
export const CHAINS = extendEndgameChains([
  {
    id: "notes",
    title: "Field Notes",
    blurb: "Register Pokémon in the Pokédex.",
    species: "Oddish",
    value: (p) => kantoCaught(p), // the Kanto Pokédex (its final step asks for all 151)
    steps: [
      { target: 10, text: "Register 10 Pokémon.", rewards: { balls: 5, research: 30 } },
      { target: 25, text: "Register 25 Pokémon.", rewards: { great: 3, research: 60, ultra: 2 } },
      { target: 50, text: "Register 50 Pokémon.", rewards: { great: 5, research: 120, tickets: 1, items: { maxrevive: 1 }, ultra: 4 } },
      { target: 100, text: "Register 100 Pokémon.", rewards: { great: 8, research: 250, tickets: 2, ultra: 6, egg: "uncommon" } },
      { target: 151, text: "Complete the Kanto Pokédex.", rewards: { great: 15, research: 600, tickets: 3, items: { shinycharm: 1 }, ultra: 15, master: 1, egg: "legendary" } },
    ],
  },
  {
    id: "trail",
    title: "Trailblazer",
    blurb: "Successfully explore new Kanto locations.",
    species: "Pidgey",
    value: (p) => p.quests?.totals?.areas?.length || 0,
    steps: [
      { target: 5, text: "Explore 5 locations.", rewards: { balls: 5, research: 30 } },
      { target: 10, text: "Explore 10 locations.", rewards: { great: 3, research: 60 } },
      { target: 20, text: "Explore 20 locations.", rewards: { great: 5, research: 120, tickets: 1, ultra: 3, egg: "uncommon" } },
      { target: 35, text: "Explore 35 locations.", rewards: { great: 8, research: 250, tickets: 2, items: { maxelixir: 1 }, ultra: 5 } },
      { target: 50, text: "Explore 50 locations.", rewards: { great: 12, research: 500, tickets: 3, ultra: 10 } },
    ],
  },
  {
    id: "road",
    title: "Gym Road",
    blurb: "Earn Kanto Gym badges.",
    species: "Pikachu",
    value: (p) => badgeCount(p),
    steps: [
      { target: 1, text: "Earn your first badge.", rewards: { great: 3, research: 80 } },
      { target: 2, text: "Earn 2 badges.", rewards: { great: 4, research: 120 } },
      { target: 4, text: "Earn 4 badges.", rewards: { great: 6, research: 200, tickets: 1, ultra: 3 } },
      { target: 6, text: "Earn 6 badges.", rewards: { great: 8, research: 300, tickets: 2, items: { revivalherb: 1 }, ultra: 5, egg: "rare" } },
      { target: 8, text: "Earn all 8 badges.", rewards: { great: 15, research: 600, tickets: 3, ultra: 12 } },
    ],
  },
  {
    id: "rank",
    title: "Trainer Rank",
    blurb: "Raise your Trainer level.",
    species: "Eevee",
    value: (p) => (p.simulated ? 150 : trainerLevel(p)),
    steps: [
      { target: 10, text: "Reach Trainer Lv. 10.", rewards: { balls: 8, research: 50 } },
      { target: 20, text: "Reach Trainer Lv. 20.", rewards: { great: 5, research: 120 } },
      { target: 30, text: "Reach Trainer Lv. 30.", rewards: { great: 8, research: 220, tickets: 1, ultra: 3 } },
      { target: 40, text: "Reach Trainer Lv. 40.", rewards: { great: 10, research: 350, tickets: 2, items: { sacredash: 1 }, ultra: 6 } },
      { target: 50, text: "Reach Trainer Lv. 50.", rewards: { great: 15, research: 600, tickets: 3, ultra: 12, master: 1 } },
      ...JOHTO_RANK_STEPS,
      ...HOENN_RANK_STEPS,
      ...SINNOH_RANK_STEPS,
    ],
  },
  {
    id: "away",
    title: "Away Team",
    blurb: "Finish idle expeditions.",
    species: "Slowpoke",
    value: (p) => Math.max(p.quests?.totals?.idleRuns || 0, p.idleHistory?.length || 0),
    steps: [
      { target: 1, text: "Finish an idle expedition.", rewards: { balls: 5, research: 30 } },
      { target: 5, text: "Finish 5 idle expeditions.", rewards: { great: 3, research: 60 } },
      { target: 15, text: "Finish 15 idle expeditions.", rewards: { great: 5, research: 120, tickets: 1, items: { elixir: 2 }, ultra: 3, egg: "common" } },
      { target: 30, text: "Finish 30 idle expeditions.", rewards: { great: 8, research: 250, tickets: 2, ultra: 6 } },
      { target: 60, text: "Finish 60 idle expeditions.", rewards: { great: 12, research: 500, tickets: 3, items: { maxelixir: 1 }, ultra: 10 } },
    ],
  },
  {
    id: "circuit",
    title: "Trainer Circuit",
    blurb: "Win trainer battles.",
    species: "Machop",
    value: (p) =>
      Object.values(p.trainerBattles?.trainers || {}).reduce((n, t) => n + (t.wins || 0), 0) +
      (p.trainerBattles?.rival?.done?.length || 0),
    steps: [
      { target: 1, text: "Win a trainer battle.", rewards: { balls: 5, research: 30 } },
      { target: 5, text: "Win 5 trainer battles.", rewards: { great: 3, research: 60 } },
      { target: 15, text: "Win 15 trainer battles.", rewards: { great: 5, research: 120, items: { hyperpotion: 2 }, ultra: 3 } },
      { target: 30, text: "Win 30 trainer battles.", rewards: { great: 8, research: 250, tickets: 2, items: { revive: 2 }, ultra: 6, egg: "uncommon" } },
      { target: 60, text: "Win 60 trainer battles.", rewards: { great: 12, research: 500, tickets: 3, items: { maxrevive: 1 }, ultra: 12 } },
    ],
  },
  {
    id: "sparkle",
    title: "Shiny Hunter",
    blurb: "Own shiny Pokémon.",
    species: "Gyarados",
    shiny: true,
    value: (p) => (p.party || []).filter((c) => c.shiny).length,
    steps: [
      { target: 1, text: "Own a shiny Pokémon.", rewards: { great: 5, research: 100, tickets: 1 } },
      { target: 2, text: "Own 2 shiny Pokémon.", rewards: { great: 8, research: 200, tickets: 1, ultra: 5 } },
      { target: 3, text: "Own 3 shiny Pokémon.", rewards: { great: 10, research: 350, tickets: 2, ultra: 8, egg: "rare" } },
      { target: 5, text: "Own 5 shiny Pokémon.", rewards: { great: 15, research: 600, tickets: 3, items: { revivalherb: 1 }, ultra: 15, master: 1, egg: "legendary" } },
    ],
  },
  {
    id: "eggstudy",
    title: "Oak's Egg Study",
    blurb: "Hatch eggs so Oak can learn how to find better ones. Each step improves the rarity of the eggs you get.",
    species: "Chansey",
    value: (p) => p.eggs?.hatchedTotal || 0,
    steps: [
      { target: 20, text: "Hatch 20 eggs.", rewards: { great: 6, research: 400, eggLuck: 1 } },
      { target: 50, text: "Hatch 50 eggs.", rewards: { ultra: 8, research: 900, eggLuck: 2 } },
      { target: 100, text: "Hatch 100 eggs.", rewards: { ultra: 15, research: 2000, tickets: 3, eggLuck: 3 } },
    ],
  },
  {
    id: "incubatortrials",
    title: "Oak's Incubator Trials",
    blurb: "Hatch Rare and Legendary eggs. Oak upgrades your incubators to the Magma Armor incubator, then to the Flame Body incubator, so eggs hatch faster.",
    species: "Dratini",
    image: "professor-oak.png",
    value: (p) => p.eggs?.hatchedRare || 0,
    steps: [
      { target: 10, text: "Hatch 10 Rare or Legendary eggs.", rewards: { ultra: 10, research: 1500, tickets: 2, incubator: 1 } },
      { target: 25, text: "Hatch 25 Rare or Legendary eggs.", rewards: { ultra: 20, research: 4000, tickets: 4, items: { rarecandy: 5 }, incubator: 2 } },
    ],
  },
  ...JOHTO_CHAINS,
  ...HOENN_CHAINS,
  ...SINNOH_CHAINS,
  ...SHINY_CHAINS,
  ...LONG_CHAINS,
  ...EXTRA_CHAINS,
]);
// Battle-themed goals pay Pokédollars; catching, Pokédex, exploring and idle ones pay Research Points.
export const MONEY_GOALS = new Set(["defeat", "veteran", "campaign", "survey", "normalfoe", "level20", "level40", "typesweep-w", "typesweep-f", "typesweep-g", "elemfoe", "rarefoe", "trainwin", "towerrun", "typetour", "gymgrind", "towerweek"]);
export const MONEY_CHAINS = new Set(["road", "circuit", ...JOHTO_MONEY_CHAINS, ...HOENN_MONEY_CHAINS, ...SINNOH_MONEY_CHAINS]);
// Chains: Gym Road and Trainer Circuit pay money; the big steps (250+ points) of every chain pay both.
function chainPay(p, chain, rewards) {
  if (chain.keepResearch) return rewards; // the Shiny Dex chains always pay research points
  const big = (rewards.research || 0) >= 250;
  return big || MONEY_CHAINS.has(chain.id) ? payInMoney(p, rewards, big) : rewards;
}
// Public player views advertise support. A new phone connected to an older
// server must not show milestones it cannot claim. Internal authoritative
// saves and the guest engine do not carry public-view-only flags.
export const endgameGoalsOpen = p => (!p.expandableBoxes || p.endgameGoalsVersion === 1) && regionOpen(p,"sinnoh") && (p.simulated || regionChampion(p,"sinnoh"));
export const eligibleChainSteps = (p, chain) => chain.steps.filter(s => (!s.region || regionOpen(p,s.region)) && (!s.endgame || endgameGoalsOpen(p)));
export function chainViews(p, now = Date.now()) {
  const q = ensureResearch(p, now);
  q.chains ??= {};
  // A region's chains, and the steps tagged for it, exist only for a player who has opened that region.
  return CHAINS.filter((c) => (!c.region || regionOpen(p, c.region)) && (!c.requires || c.requires(p))).map((c0) => {
    const c = { ...c0, steps: eligibleChainSteps(p,c0) };
    const claimed = q.chains[c.id]?.claimed || 0,
      step = c.steps[claimed] || null,
      // A simulated account can finish the current step with the test button.
      forced = !!step && q.chains[c.id]?.force === claimed,
      value = forced ? Math.max(c.value(p), step.target) : c.value(p);
    return {
      id: c.id,
      title: c.title,
      blurb: step?.blurb || c.blurb,
      species: c.species,
      endgame: !!step?.endgame,
      shiny: !!c.shiny,
      long: !!c.long,
      region: c.region || null,
      image: c.image || null,
      claimed,
      total: c.steps.length,
      done: claimed >= c.steps.length,
      value,
      target: step?.target,
      text: step?.text,
      rewards: step ? shownRewards(p, step.endgame ? step.rewards : chainPay(p, c, step.rewards)) : step?.rewards,
      ready: !!step && value >= step.target,
    };
  });
}
function claimChain(p, body, now) {
  const q = ensureResearch(p, now);
  q.chains ??= {};
  const view = chainViews(p, now).find((c) => c.id === body.id);
  if (!view) throw Error("Chain not found.");
  if (view.done) throw Error("This chain is complete.");
  if (!view.ready) throw Error("Complete the current step first.");
  const rewards = view.rewards;
  q.chains[view.id] = { claimed: view.claimed + 1 };
  addTrainerXP(p, 100, "quests");
  addTrainerXP(p, rewards.xpBasis ?? rewards.research ?? 0, "research");
  // The Shiny Charm is only ever held once; Ultra Balls become Great Balls until they are usable.
  return grantRewards(p, rewards);
}
export function claimResearch(p, body, now = Date.now()) {
  if (body.period === "chain") return claimChain(p, body, now);
  if (!["daily", "weekly"].includes(body.period))
    throw Error("Choose daily or weekly research.");
  const q = ensureResearch(p, now),
    period = q[body.period];
  if (body.key !== period.key)
    throw Error("This research period has refreshed.");
  const goal = questGoals(p, body.period, now).find((g) => g.id === body.id);
  if (!goal) throw Error("Research assignment not found.");
  if (period.claimed.includes(goal.id))
    throw Error("This reward has already been claimed.");
  if (goal.value < goal.target)
    throw Error("Complete the research objectives first.");
  period.claimed.push(goal.id);
  addTrainerXP(p, body.period === "weekly" ? period.balanceVersion >= 3 ? 2000 : period.balanceVersion >= 2 ? 1000 : 250 : 50, "quests");
  addTrainerXP(p, goal.rewards.xpBasis ?? goal.rewards.research ?? 0, "research");
  const given = grantRewards(p, goal.rewards);
  if (body.period === "daily") q.weekly.stats.dailyClaims++;
  return given;
}
// Call only after a real wild catch/defeat, once in the same save as its ordinary rewards.
export function recordResearch(p, event, now = Date.now()) {
  if (!["catch", "defeat"].includes(event.kind)) return;
  event = { ...event, area: areaFor(event.area)?.id || event.area };
  oakEvent(p, event, now);
  eggWin(p); // every catch or defeat counts toward the eggs in incubators
  if (!event.legendary) awardExploration(p, event.area);
  if (event.kind === "catch") noteJohtoCatch(p, event.area, now);
  // Counters for the newer goals. A species is fresh when no catch or hatch of it is on record (read before it is noted below).
  const sp = speciesData(event.species);
  if(event.kind==="catch"&&!event.legendary&&sp) noteCoopCatch(p,sp.types,event.coopAt??now);
  if (!event.legendary) {
    const region = areaFor(event.area)?.region;
    if (region) bump(p, `region_${region}`, 1, now);
    if (event.kind === "catch") {
      const log = p.speciesLog?.[sp?.name] || {};
      if (!(log.caught > 0) && !(log.hatched > 0)) bump(p, "fresh", 1, now);
      if ((sp?.types || []).length >= 2) bump(p, "dual", 1, now);
      if (event.level >= 30) bump(p, "catch30", 1, now);
      bump(p, `tod_${timeOfDayFor(p, now)}`, 1, now);
      if (event.safari) bump(p, "safari", 1, now);
      if (event.shiny) bump(p, "shinies", 1, now);
      if (event.held) bump(p, "heldCatches", 1, now);
      noteBall(p, event.ball);
    }
  }
  const q = ensureResearch(p, now),
    types = speciesData(event.species)?.types || [];
  const kind = areaFor(event.area)?.kind;
  for (const s of [q.totals, q.daily.stats, q.weekly.stats]) {
    s[event.kind === "catch" ? "catches" : "defeats"]++;
    if (!event.legendary) {
      add(s.areas, event.area);
      add(s.kinds, kind);
      if (kind) {
        const terrain = kind === "Route" ? "route" : /city|town/i.test(kind) ? "settlement" : "landmark";
        s.terrainClears[terrain] = (s.terrainClears[terrain] || 0) + 1;
      }
    }
    if (event.kind === "catch") {
      for (const type of types) s.byType[type] = (s.byType[type] || 0) + 1;
      add(s.species, event.species);
      if (!event.active) s.idleCatches++;
    } else {
      for (const type of types) s.defeatByType[type] = (s.defeatByType[type] || 0) + 1;
      if (event.level >= 20) s.defeats20++;
    }
    if (event.kind === "catch") for (const type of types) add(s.types, type);
    if (
      event.active &&
      event.kind === "defeat" &&
      event.level >= 40 &&
      !event.legendary
    )
      s.advancedWins++;
  }
  if (!event.legendary) noteSpecies(p, speciesData(event.species)?.name, event.kind === "catch" ? "caught" : "defeated");
  if (event.legendary) {
    const state = q.legends[event.legendary];
    if (state && event.kind === "catch") {
      state.caughtCount++;
      add(q.caughtLegends, event.legendary);
      // Catching it is the only thing that moves the chain; its shiny resets it. Defeats and other hunts never touch it.
      state.chain = event.shiny ? 0 : (state.chain || 0) + 1;
    }
  } else
    for (const l of legendaryQuestsFor(p)) {
      const state = q.legends[l.id];
      if (l.region && areaFor(event.area)?.region !== l.region) continue;
      if (!cluesFound(p, l, state)) continue;
      if (event.area === l.area && l.id !== "mew") state.discovered = true;
      if (!state.discovered) continue;
      if (event.area === l.area) {
        if (state.progress.lastExpedition !== event.expeditionId) {
          state.progress.visits++;
          state.progress.lastExpedition = event.expeditionId;
        }
        if (event.active) state.progress.activeClears++;
      }
      if (
        event.kind === "defeat" &&
        (state.firstClaimed || types.some((type) => l.types.includes(type)))
      )
        state.progress.typedDefeats++;
    }
  discoverMew(p, q);
  advanceInvestigations(p, q);
}
// Phase 1: the investigation itself. Completing it unlocks permit research.
function investigationGoals(p, l, q, s) {
  if (l.id === "mewtwo")
    return [
      {
        text: "Successfully explore 20 different Kanto locations.",
        value: q.totals.areas.length,
        target: 20,
      },
      {
        text: "Register 60 different Pokémon in the Pokédex.",
        value: p.pokedex?.caught?.length || 0,
        target: 60,
      },
      {
        text: "Collect 10 advanced reports: active wild victories at Lv. 40+.",
        value: q.totals.advancedWins,
        target: 10,
      },
    ];
  if (l.id === "mew")
    return [
      {
        text: "Successfully explore 30 different Kanto locations.",
        value: q.totals.areas.length,
        target: 30,
      },
      {
        text: "Catch wild Pokémon covering 10 different types.",
        value: q.totals.types.length,
        target: 10,
      },
      {
        text: "Catch Articuno, Zapdos and Moltres through their research encounters.",
        value: q.caughtLegends.filter((id) =>
          ["articuno", "zapdos", "moltres"].includes(id),
        ).length,
        target: 3,
      },
      {
        text: "Collect 50 mystery notes from wild catches.",
        value: q.totals.catches,
        target: 50,
      },
    ];
  return [
    {
      text: `Collect 15 ${l.types.join("/")} observations by defeating matching wild Pokémon.`,
      value: s.progress.typedDefeats,
      target: 15,
    },
    {
      text: `Complete 3 successful expeditions at ${l.location}.`,
      value: s.progress.visits,
      target: 3,
    },
    {
      text: `Finish 1 active wild encounter at ${l.location} with a catch or victory.`,
      value: s.progress.activeClears,
      target: 1,
    },
  ];
}
// Phase 2: permit research. Completing it lets the player earn a permit.
function permitGoals(p, l, s) {
  return [
    ...(p.simulated
      ? []
      : [
          {
            text: `Earn ${l.minBadges} ${l.region ? l.region[0].toUpperCase()+l.region.slice(1)+" " : ""}Gym badges.`,
            value: badgeCountIn(p, l.region || "kanto"),
            target: l.minBadges,
          },
        ]),
    {
      text: `Complete 2 successful expeditions at ${l.location}.`,
      value: s.progress.visits,
      target: 2,
    },
    {
      text: "Collect 5 field observations from wild victories.",
      value: s.progress.typedDefeats,
      target: 5,
    },
    {
      text: `Finish 1 active wild encounter at ${l.location} with a catch or victory.`,
      value: s.progress.activeClears,
      target: 1,
    },
  ];
}
function freshProgress() {
  return { visits: 0, typedDefeats: 0, activeClears: 0, lastExpedition: null };
}
// Finishing an investigation does not grant a permit: it unlocks permit
// research, which starts counting from zero.
function advanceInvestigations(p, q) {
  for (const l of legendaryQuestsFor(p)) {
    const s = q.legends[l.id];
    if (!s.discovered || s.firstClaimed) continue;
    const done =
      (p.simulated && s.simulatedReady) ||
      investigationGoals(p, l, q, s).every((g) => g.value >= g.target);
    if (!done) continue;
    s.firstClaimed = true;
    s.simulatedReady = false;
    s.support = 0;
    s.progress = freshProgress();
  }
}
export function legendaryGoals(p, id, now = Date.now()) {
  const l = legendaryQuestsFor(p).find((l) => l.id === id);
  if (!l) throw Error("Legendary investigation not found.");
  const q = ensureResearch(p, now),
    s = q.legends[id];
  if (p.simulated && s.simulatedReady)
    return [
      {
        text: "Simulated research completed.",
        value: 1,
        target: 1,
      },
    ];
  return s.firstClaimed ? permitGoals(p, l, s) : investigationGoals(p, l, q, s);
}
export function permitStatus(p, id, now = Date.now()) {
  const q = ensureResearch(p, now),
    s = q.legends[id];
  if (!s) throw Error("Legendary investigation not found.");
  const quest = legendaryQuestsFor(p).find((l) => l.id === id);
  if (quest && !cluesFound(p, quest, s)) return `Find ${cluesNeeded(quest)} clues on idle expeditions first.`;
  if (!s.discovered) return "Discover this investigation first.";
  // Like the cartridge, there is exactly one of each legendary to catch.
  // A caught legendary can be challenged again for one ticket, with no research or waiting.
  if (s.caughtCount > 0 || q.caughtLegends.includes(id)) {
    if (!legendaryQuestsFor(p).some((l) => l.id === id)) return "Open this investigation’s region first.";
    return null;
  }
  if (!s.firstClaimed) return "Complete the investigation first.";
  if (
    s.firstClaimed &&
    s.caughtCount > 0 &&
    s.repeatWeek === periodKeys(now).week
  )
    return "Your next repeat permit becomes available next week.";
  const def = legendaryQuestsFor(p).find(l=>l.id===id);
  if (!def) return "Open this investigation’s region first.";
  const need = def.minBadges || 0;
  if (!p.simulated && def.requiresChampion && !(p.regionChampions?.includes(def.region) || p.trainerBattles?.rival?.done?.includes(`champion-${def.region}`))) return `Become ${def.region[0].toUpperCase() + def.region.slice(1)} Champion first.`;
  if (!p.simulated && (def.requiredBadges || []).some(id => !(p.badges || []).includes(id))) return "Earn the Soul Badge to use Surf first.";
  if (!p.simulated && badgeCountIn(p, def.region || "kanto") < need)
    return `Earn ${need} ${def.region ? def.region[0].toUpperCase()+def.region.slice(1)+" " : ""}Gym badges before research can be completed.`;
  if (legendaryGoals(p, id, now).some((g) => g.value < g.target))
    return "Complete the research objectives.";
  return null;
}
export function validateLegendary(p, id, now = Date.now()) {
  if (p.gymRun?.active) throw Error("Finish or leave your Gym run first.");
  const q = ensureResearch(p, now),
    l = legendaryQuestsFor(p).find((l) => l.id === id);
  if (!l) throw Error("Legendary investigation not found.");
  // No permit: finishing the investigation and research is what unlocks it.
  const blocked = permitStatus(p, id, now);
  if (blocked) throw Error(blocked);
  assertAreaUnlocked(p, l.area);
  if (!p.tickets) throw Error("You need one expedition ticket.");
  if (p.encounter) throw Error("Finish your current encounter first.");
  return l;
}
export function consumePermit(p, id, now = Date.now()) {
  const l = validateLegendary(p, id, now),
    s = p.quests.legends[id];
  s.attempts++;
  s.lastAttemptAt = now;
  /* Progress toward a future permit is retained when using a stored permit. */
  s.progress = s.progress || {
    visits: 0,
    typedDefeats: 0,
    activeClears: 0,
    lastExpedition: null,
  };
  p.tickets--;
  recordItemUse(p, "ticket");
  return l;
}

export function simulateResearch(p, body, now = Date.now()) {
  if (!p.simulated)
    throw Error("Research test controls require Simulated mode.");
  const q = ensureResearch(p, now);
  if (body.id) {
    const state = q.legends[body.id];
    if (!state) throw Error("Investigation not found.");
    state.discovered = true;
    state.simulatedReady = true;
    state.repeatWeek = null;
    if (state.firstClaimed) state.attempts = Math.max(1, state.attempts);
    advanceInvestigations(p, q);
  } else if (["daily", "weekly"].includes(body.period)) {
    const s = q[body.period].stats;
    s.catches = 3;
    s.defeats = 5;
    s.areas = [
      "route-1",
      "route-2",
      "route-3",
      "route-4",
      "route-5",
      "route-6",
      "route-7",
      "route-8",
    ];
    s.dailyClaims = 4;
    s.types = ["Normal", "Flying", "Water", "Bug"];
  } else if (body.period === "chain") {
    // Finish the current step of every chain that is not complete.
    q.chains ??= {};
    for (const c of CHAINS) {
      const claimed = q.chains[c.id]?.claimed || 0;
      if (claimed < eligibleChainSteps(p,c).length) q.chains[c.id] = { claimed, force: claimed };
    }
  } else throw Error("Choose a research category.");
}
