import { idleAwayIds } from "./idle-sessions.js";
import { syncChampionCharm } from "./charms.js";
import { recordRibbonBattle } from "./ribbon-progress.js";
import { finishRegionalActivity } from "./regional-activities.js";
import { recordLegacyClear, addLegacyEvent } from "./trainer-legacy.js";
import { bump } from "./research-extra.js";
import { withMoveFixes } from "./trainer-move-fixes.js";
import { recordItemUse } from "./item-usage.js";
// Route trainers, Gym leaders, rematches, the rival and the Pokémon League (Kanto,
// from pret/pokefirered). Battles are manual; rules live here so the guest client
// and the server agree.
import data from "./data/trainers.json" with { type: "json" };
import hoennData from "./data/hoenn-trainers.json" with { type: "json" };
import johtoData from "./data/johto-trainers.json" with { type: "json" };
import johtoRoutes from "./data/johto-route-trainers.json" with { type: "json" };
import hoennRoutes from "./data/hoenn-route-trainers.json" with { type: "json" };
// Hoenn's route and landmark double-battle trainers (the Twins, Young Couples and so on), by place.
import hoennDouble from "./data/hoenn-double-trainers.json" with { type: "json" };
// The Sevii Islands' trainers: one post-game location (waits for the Kanto Champion).
import seviiRoutes from "./data/sevii-trainers.json" with { type: "json" };
import sinnohData from "./data/sinnoh-trainers.json" with { type: "json" };
import sinnohRoutes from "./data/sinnoh-route-trainers.json" with { type: "json" };
import galacticData from "./data/sinnoh-galactic-trainers.json" with { type: "json" };
import { galacticStoryOn } from "./galactic.js";
import { areaFor } from "./expeditions.js";
import { stampRegion, currentRegion } from "./caught-region.js";
import { awayIds } from "./condition.js";
// Active-team Pokémon that are home (not out on an idle expedition).
const homeTeamIds = (p) => {
  const away = awayIds(p);
  return (p.teamIds || []).filter((id) => !away.has(id));
};
const homeTeamSize = (p) => homeTeamIds(p).length;
import { unregisterDex } from "./trainer-progress.js";
import { awardBattleXp, noExpIds, battleFriendship } from "./wild-result.js";
import { adjustFriendship } from "./friendship.js";
import { logMoment } from "./timeline.js";
import { awardEVs } from "./individuals.js";
import {
  addTrainerXP,
  trainerLevel,
  areaUnlocked,
  lockText,
  badgeCount,
  badgeCountIn,
  BADGES,
} from "./trainer-progress.js";
import { recordResearch } from "./research-quests.js";
import { ensureItems, discoverItem, grantBadgeHMs, grantRegionHMs, consumeHeld, projectReady } from "./items.js";
import { gameDay } from "./reset-clock.js";
import { grantRewards } from "./rewards.js";
import { releaseConditionHold, healWholeParty, freezeCondition } from "./condition.js";
import { trainerPrize, addMoney, loseMoney, LOSS_SHARE } from "./money.js";
import { prizeMultiplier } from "./held-effects.js";
import { settleCloaks } from "./form-change.js";

// One-time rewards for the first win over each Gym leader and for becoming Champion.
export const BADGE_BONUS = {
  1: { great: 2, egg: "common" },
  2: { great: 3 },
  3: { ultra: 2, egg: "uncommon" },
  4: { ultra: 3, tickets: 1 },
  5: { ultra: 3, egg: "uncommon" },
  6: { ultra: 5, tickets: 1 },
  7: { ultra: 5, egg: "rare" },
  8: { ultra: 8, tickets: 2, egg: "rare" },
};
// Beating the last region's League as well makes the player a Grand Champion: 1000 research points, a shiny legendary egg, the Shiny Incubator, and a title. The Champion charm now comes from Sinnoh.
export const GRAND_CHAMPION_BONUS = { research: 1000, shinyEggs: { tier: "legendary", n: 1 }, shinyIncubator: true };
export const grandChampion = (p) => ["kanto", "johto", "hoenn"].every((r) => championDone(p, r));
const championDone = (p, region) =>
  region === "kanto" ? !!p?.trainerBattles?.rival?.done?.includes("champion") : !!p?.regionChampions?.includes(region);
export const CHAMPION_BONUS = { ultra: 15, master: 1, tickets: 3, egg: "legendary", items: { rarecandy: 5, maxrevive: 2 } };
// VS Seeker (Oak's research): the first rematch each day (a route trainer or the start of a Gym run) needs no ticket. Resets with
// the other daily things, at midnight Central. Simulated accounts skip tickets anyway.
export const vsSeekerFree = (p, now = Date.now()) =>
  !p?.simulated && projectReady(p, "vsseeker") && p.vsSeeker?.day !== gameDay(now);
export const REMATCH_COOLDOWN_MS = 20 * 60 * 60 * 1000; // about one day
export const TRAINER_XP_MULTIPLIER = 1.5; // cartridge trainer-battle experience bonus
export const MIN_BOSS_TEAM = 3; // Gym, Elite Four and Champion battles need 3+ Pokémon

const STARTERS = ["bulbasaur", "charmander", "squirtle"];
const LINEAGE = {
  bulbasaur: ["Bulbasaur", "Ivysaur", "Venusaur"],
  charmander: ["Charmander", "Charmeleon", "Charizard"],
  squirtle: ["Squirtle", "Wartortle", "Blastoise"],
};
// The rival picks the starter that beats yours.
const RIVAL_COUNTER = {
  bulbasaur: "charmander",
  charmander: "squirtle",
  squirtle: "bulbasaur",
};

// ── Johto's trainers (shared/data/johto-trainers.json): the same shapes as Kanto's, tagged `region: "johto"`. ──
// Where Silver waits at each of his seven stages (his first six come before the League, the seventh after the Champion).
const JOHTO_RIVAL_PLACE = ["johto-cherrygrove-city", "johto-azalea-town", "johto-burned-tower", "johto-goldenrod-city", "johto-mahogany-town", "johto-victory-road-jk", "johto-mt-silver"];
const JOHTO_RIVAL_BADGES = [0, 1, 3, 4, 6, 8, 8];
// Kanto's Bruno and Johto's are different trainers with the same name.
const johtoTag = (d) => ({ ...d, id: d.id === "elite-bruno" ? "elite-bruno-johto" : d.id, region: "johto" });
const johtoGyms = johtoData.gyms.map(johtoTag);
const johtoGymTrainers = Object.fromEntries(Object.entries(johtoData.gymTrainers).map(([gym, list]) => [gym, list.map(johtoTag)]));
const johtoRivals = johtoData.rival.map((r) => ({ ...johtoTag(r), area: JOHTO_RIVAL_PLACE[r.stage - 1], minBadges: JOHTO_RIVAL_BADGES[r.stage - 1] }));
const johtoLeague = johtoData.league.map((d) => ({ ...johtoTag(d), area: "johto-pokemon-league", minBadges: 8 }));
const johtoSteps = [...johtoRivals.slice(0, 6), ...johtoLeague, ...johtoRivals.slice(6)];
const allGyms = [...data.gyms, ...johtoGyms, ...hoennData.gyms, ...sinnohData.gyms];
// Barry comes before the League six times and once after it.
const sinnohSteps = [...sinnohData.rival.slice(0, 6), ...sinnohData.league, ...sinnohData.rival.slice(6)];

export const routeTrainers = data.areas;
export const gymLeaders = data.gyms;
export const gymLeadersOf = (region = "kanto") => allGyms.filter((g) => regionOf(g) === region);
// Trainers inside each Gym, beaten once (weakest first) before the leader can be challenged.
export const gymTrainers = data.gymTrainers || {};
const allGymTrainers = { ...gymTrainers, ...johtoGymTrainers, ...hoennData.gymTrainers, ...sinnohData.gymTrainers };
// The story ladder: rival fights, then the Elite Four and the Champion, in order (Kanto's; `rivalStepsOf` has any region's).
export const rivalSteps = data.rival;
const STEPS = { kanto: data.rival, johto: johtoSteps, hoenn: [...hoennData.rival, ...hoennData.league, ...hoennData.post], sinnoh: sinnohSteps };
export const rivalStepsOf = (region = "kanto") => STEPS[region] || [];
// The id recorded on the player when a region's Champion is beaten.
const CHAMPION_ID = { kanto: "champion", johto: "champion-johto", hoenn: "champion-hoenn", sinnoh: "champion-sinnoh" };
const regionOf = (def) => def?.region || "kanto";
// Trainers standing in the later half of a place that opens in two parts (SPLIT_TABLE_BADGES in expeditions.js).
const SPLIT_TRAINER_BADGES = {
  "sinnoh-bug_catcher_brandon": 1, "sinnoh-aroma_lady_taylor": 1, "sinnoh-twins_liv_and_liz": 1,
  "sinnoh-bird_keeper_katherine": 5, "sinnoh-ninja_boy_nick": 5, "sinnoh-black_belt_sean": 5, "sinnoh-ruin_maniac_harry": 5,
};
const byId = new Map([
  ...Object.entries(data.areas).flatMap(([area, list]) =>
    list.map((t) => [t.id, { ...t, area, kind: "route" }]),
  ),
  ...data.gyms.map((g) => [g.id, { ...g, kind: "gym" }]),
  ...Object.entries(data.gymTrainers || {}).flatMap(([gym, list]) =>
    list.map((t, i) => [t.id, { ...t, area: gym, gym, order: i, kind: "gymtrainer" }]),
  ),
  ...data.rival.map((r) => [r.id, { ...r }]),
  ...johtoGyms.map((g) => [g.id, { ...g, kind: "gym" }]),
  ...Object.entries(johtoGymTrainers).flatMap(([gym, list]) =>
    list.map((t, i) => [t.id, { ...t, area: gym, gym, order: i, kind: "gymtrainer" }]),
  ),
  ...hoennData.gyms.map(g => [g.id, g]),
  ...Object.entries(hoennData.gymTrainers).flatMap(([gym, list]) => list.map((t, order) => [t.id, {...t, area:gym, gym, order}])),
  ...[...hoennData.rival,...hoennData.league,...hoennData.post].map(t => [t.id,t]),
  ...Object.entries(hoennDouble.areas).flatMap(([area, list]) => list.map((t) => [t.id, { ...t, area, kind: "route" }])),
  ...johtoSteps.map((r) => [r.id, { ...r }]),
  ...sinnohData.gyms.map((g) => [g.id, g]),
  ...Object.entries(sinnohData.gymTrainers).flatMap(([gym, list]) => list.map((t, order) => [t.id, { ...t, area: gym, gym, order }])),
  ...sinnohSteps.map((r) => [r.id, { ...r }]),
  ...galacticData.trainers.map((t) => [t.id, { ...t }]),
  ...Object.entries(sinnohRoutes.areas).flatMap(([area, list]) => list.map((t) => [t.id, {
    ...t, area, kind: "route",
    ...(SPLIT_TRAINER_BADGES[t.id] ? { minBadges: SPLIT_TRAINER_BADGES[t.id] } : {}),
  }])),
  ...Object.entries(johtoRoutes.areas).flatMap(([area, list]) => list.map((t) => [t.id, { ...t, area, kind: "route" }])),
  ...Object.entries(hoennRoutes.areas).flatMap(([area, list]) => list.map((t) => [t.id, { ...t, area, kind: "route" }])),
  ...Object.entries(seviiRoutes.areas).flatMap(([area, list]) => list.map((t) => [t.id, { ...t, area, kind: "route" }])),
]);
const isStory = (def) => ["rival", "elite", "champion"].includes(def.kind);
const isLeague = (def) => def.kind === "elite" || def.kind === "champion";
const isBoss = (def) => def.kind === "galactic" ? !!def.boss : !["route", "gymtrainer"].includes(def.kind);
// Only the Gym, Elite Four and Champion battles need a 3-Pokémon team.
const needsTeam = (def) => ["gym", "elite", "champion"].includes(def.kind);

const EMPTY = { version: 1, trainers: {}, rival: { done: [], last: 0 } };
// Read-only view that never writes to the player (safe in the UI).
export const readTrainerBattles = (p) => {
  const state = p?.trainerBattles || EMPTY;
  return { ...state, trainers: state.trainers || {}, rival: { ...EMPTY.rival, ...state.rival, done: state.rival?.done || [] } };
};
export function ensureTrainerBattles(p) {
  p.trainerBattles ??= { version: 1, trainers: {}, rival: { done: [], last: 0 } };
  p.trainerBattles.trainers ??= {};
  p.trainerBattles.rival ??= { done: [], last: 0 };
  p.trainerBattles.rival.done ??= [];
  return p.trainerBattles;
}
// The starter this player chose (saved at the start; guessed from the party for older saves).
export function starterOf(p) {
  if (STARTERS.includes(p.starter)) return p.starter;
  for (const key of STARTERS)
    if (p.party?.some((c) => LINEAGE[key].includes(c.species))) return key;
  return "bulbasaur";
}
export const trainerDef = (id) => byId.get(id) || null;
// The Pokémon League run: the Elite Four and the Champion, back to back.
export const leagueSteps = rivalSteps.filter(isLeague);
export const leagueStepsOf = (region = "kanto") => rivalStepsOf(region).filter(isLeague);
export const LEAGUE_TICKET_COST = 1;
export const LEAGUE_TRAINER_LEVEL = 32;
// Whether a region's Champion is beaten: Kanto's on the rival record, later regions' on `regionChampions` too.
export const leagueDone = (p, region = "kanto") =>
  readTrainerBattles(p).rival.done.includes(CHAMPION_ID[region]) || (region !== "kanto" && !!p?.regionChampions?.includes(region));
// The region a League run is for: the one under way, else the one the player is playing in.
const leagueRegion = (p) => p.leagueRun?.region || (p.leagueRun?.active ? "kanto" : currentRegion(p));
export const ROAD_IDS = ["juggler-gregory", "cooltrainer-alexa", "cooltrainer-rolando"];
// Story battles before the League (a region's rival stages that must be won first), and those after the Champion.
const preLeague = (steps) => steps.slice(0, steps.findIndex(isLeague) < 0 ? steps.length : steps.findIndex(isLeague)).filter((r) => !isLeague(r));
const postLeague = (steps) => (steps.findIndex(isLeague) < 0 ? [] : steps.slice(steps.findLastIndex(isLeague) + 1));
// Why a League run cannot start yet (null when it can).
// Every trainer in the region's Victory Road must be beaten before its League.
const ROAD_TO_LEAGUE = { kanto: "victory-road", johto: "johto-victory-road-jk", hoenn: "hoenn-victory-road", sinnoh: "sinnoh-victory-road" };
export const roadTrainersLeft = (p, region) =>
  trainersAt(ROAD_TO_LEAGUE[region]).filter((t) => !(readTrainerBattles(p).trainers?.[t.id]?.wins > 0));
export function leagueBlocked(p, region = leagueRegion(p)) {
  const tb = readTrainerBattles(p);
  if (leagueDone(p, region)) return "You are already the Champion.";
  if (p.gymRun?.active) return "Finish or leave your Gym run first.";
  if (p.leagueRun?.active) return "Your League run is already under way.";
  const sim = !!p.simulated;
  if (!sim) {
    const need = LEAGUE_TRAINER_LEVEL;
    if (badgeCountIn(p, region) < 8) return "Earn all 8 Gym badges first.";
    if (trainerLevel(p) < need) return `Reach Trainer Lv. ${need} to start a League run.`;
  }
  // Simulated accounts skip badges, levels, teams and tickets, but not the road to the League.
  const before = preLeague(rivalStepsOf(region));
  const left = roadTrainersLeft(p, region);
  if (left.length) return `Cross Victory Road first: beat its ${left.length === 1 ? "last trainer" : `${left.length} trainers`}.`;
  const waiting = before.find((r) => !tb.rival.done.includes(r.id));
  if (waiting)
    return `Win your earlier rival battles first. Next: ${displayName(waiting, p)} at ${areaFor(waiting.area)?.name || "the next location"}.`;
  if ((!sim || idleAwayIds(p).size) && homeTeamSize(p) < MIN_BOSS_TEAM)
    return idleAwayIds(p).size
      ? `Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team that aren't on an idle expedition.`
      : `Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.`;
  if (sim) return null;
  if (!(p.tickets > 0)) return "A League run costs 1 Expedition ticket.";
  return null;
}
export function startLeagueRun(p, now = Date.now()) {
  const region = currentRegion(p),
    reason = leagueBlocked(p, region);
  if (reason) throw Error(reason);
  if (!p.simulated) { p.tickets--; recordItemUse(p, "ticket"); }
  p.leagueRun = { active: true, step: 0, startedAt: now, region };
  p.leagueAttempts = (p.leagueAttempts || 0) + 1;
  // One full heal for Pokémon at home; those on the expedition keep their own condition.
  if (!p.simulated) healWholeParty(p, awayIds(p));
  return p.leagueRun;
}
export function endLeagueRun(p, outcome, now = Date.now()) {
  if (!p.leagueRun?.active) return;
  p.leagueRun = { active: false, outcome, endedAt: now, step: p.leagueRun.step, region: p.leagueRun.region };
  releaseConditionHold(p, now);
}
// What the League screen shows.
export function leagueInfo(p, region = leagueRegion(p)) {
  const saved = (p.leagueRun?.region || "kanto") === region ? p.leagueRun : null,
    run = saved?.active ? saved : null,
    steps = leagueStepsOf(region);
  return {
    region,
    done: leagueDone(p, region),
    active: !!run,
    step: run?.step || 0,
    total: steps.length,
    names: steps.map((d) => displayName(d, p)),
    cost: p.simulated ? 0 : LEAGUE_TICKET_COST,
    blocked: leagueBlocked(p, region),
    last: saved && !saved.active ? saved.outcome : null,
  };
}
export const trainersAt = (areaId) => {
  const key = areaFor(areaId)?.id || areaId;
  return [...(data.areas[key] || []), ...(johtoRoutes.areas[key] || []), ...(hoennRoutes.areas[key] || []), ...(hoennDouble.areas[key] || []), ...(sinnohRoutes.areas[key] || []), ...(seviiRoutes.areas[key] || [])].map((t) => byId.get(t.id));
};
// Team Galactic's story battles standing in a place (none while the story is switched off), grunts first.
export const galacticAt = (areaId) => {
  if (!galacticStoryOn()) return [];
  const key = areaFor(areaId)?.id || areaId;
  return galacticData.trainers.filter((t) => t.area === key).map((t) => byId.get(t.id));
};
export const gymTrainersAt = (gymId) =>
  (allGymTrainers[gymId] || []).map((t) => byId.get(t.id));
// Progress belongs to the current attempt, independently of lifetime wins and badges.
export function gymTrainersLeft(p, gymId) {
  const step = p.gymRun?.active && p.gymRun.gym === gymId ? p.gymRun.step : 0;
  return gymTrainersAt(gymId).slice(step);
}
export function endGymRun(p, outcome, now = Date.now()) {
  if (!p.gymRun?.active) return;
  p.gymRun = { ...p.gymRun, active: false, outcome, endedAt: now };
  releaseConditionHold(p, now);
}
// Story battles that block the next Gym on the region's route. The existing
// ordered rival ladder identifies any earlier fight that must be cleared first.
const GYM_RIVAL_MILESTONES = {
  "vermilion-gym": "rival-3",
  "violet-gym": "rival-johto-1",
  "ecruteak-gym": "rival-johto-3",
  "rustboro-gym": "rival-hoenn-1",
  "mauville-gym": "rival-hoenn-3",
  "fortree-gym": "rival-hoenn-4",
  "oreburgh-gym": "rival-sinnoh-2",
  "veilstone-gym": "rival-sinnoh-3",
  "pastoria-gym": "rival-sinnoh-4",
  "canalave-gym": "rival-sinnoh-5",
};
export function requiredRivalForGym(p, gymId) {
  const gym = trainerDef(gymId), targetId = GYM_RIVAL_MILESTONES[gymId];
  if (!gym || !targetId || p?.simulated) return null;
  const gyms = gymLeadersOf(regionOf(gym)), index = gyms.findIndex(g => g.id === gymId);
  // An already-earned badge, or a later badge, proves the player passed this
  // milestone before the rule existed. Never revoke progress on old saves.
  if (gyms.slice(index).some(g => (p.badges || []).includes(g.badge))) return null;
  const steps = rivalStepsOf(regionOf(gym)), target = steps.findIndex(r => r.id === targetId);
  if (target < 0) return null;
  const done = readTrainerBattles(p).rival.done;
  const rival = steps.slice(0, target + 1).find(r => r.kind === "rival" && !done.includes(r.id));
  return rival ? { id: rival.id, area: rival.area, name: displayName(rival, p), location: areaFor(rival.area)?.name || rival.area } : null;
}
export function requiredRivalForLeague(p, region) {
  if (leagueDone(p, region)) return null;
  const done = readTrainerBattles(p).rival.done;
  const rival = preLeague(rivalStepsOf(region)).find(r => !done.includes(r.id));
  return rival ? { id: rival.id, area: rival.area, name: displayName(rival, p), location: areaFor(rival.area)?.name || rival.area } : null;
}
function gymGate(p, leader, now) {
  if (p.leagueRun?.active) return "Finish or end your League run first.";
  if (p.simulated) return homeTeamSize(p) < MIN_BOSS_TEAM ? `Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.` : null;
  const earned = (p.badges || []).includes(leader.badge);
  if (!earned && trainerLevel(p) < leader.minTrainerLevel) return `Reach Trainer Lv. ${leader.minTrainerLevel}.`;
  if (!earned && caughtCount(p) < leader.minDex) return `Catch ${leader.minDex} Pokémon (you have ${caughtCount(p)}).`;
  if (earned && badgeCountIn(p, regionOf(leader)) < 8) return "Win all 8 badges in this region to challenge this Gym again.";
  const row = readTrainerBattles(p).trainers?.[leader.id];
  if (row?.lastWin && row.lastWin + REMATCH_COOLDOWN_MS > now) return "This Gym needs more time before another run.";
  if (homeTeamSize(p) < MIN_BOSS_TEAM) return `Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.`;
  const rival = requiredRivalForGym(p, leader.id);
  if (rival) return `Defeat ${rival.name} at ${rival.location} first.`;
  if (earned && !(p.tickets > 0) && !vsSeekerFree(p, now)) return "Rematches cost 1 Expedition ticket.";
  return null;
}
function gymStatus(p, def, now) {
  const leader = def.kind === "gym" ? def : trainerDef(def.gym),
    run = p.gymRun?.active && p.gymRun.gym === leader.id ? p.gymRun : null,
    step = run?.step || 0,
    total = gymTrainersAt(leader.id).length,
    index = def.kind === "gym" ? total : def.order,
    rematch = (p.badges || []).includes(leader.badge);
  if (index < step) return { state: "done", rematch: false };
  if (!run) {
    const reason = gymGate(p, leader, now);
    if (reason) return { state: def.kind === "gym" && rematch && !p.simulated && badgeCountIn(p, regionOf(leader)) < 8 ? "earned" : "locked", reason, rematch };
  }
  if (index > step) return { state: "locked", reason: def.kind === "gym"
    ? `Beat the ${total - step} trainer${total - step === 1 ? "" : "s"} in the Gym first.`
    : "Beat the trainers before this one first.", rematch };
  return { state: "ready", rematch: def.kind === "gym" && rematch,
    ticket: !run && rematch && !p.simulated };
}
export const gymAt = (areaId) =>
  byId.get(allGyms.find((g) => g.area === (areaFor(areaId)?.id || areaId))?.id) || null;

export const DEFAULT_RIVAL_NAME = "Blue";
// The rival's name is the player's to choose.
export const rivalNameOf = (p) => p?.rivalName || DEFAULT_RIVAL_NAME;
export function renameRival(p, name) {
  const clean = String(name ?? "").replace(/\s+/g, " ").trim();
  if (!clean) throw Error("Give your rival a name.");
  if (clean.length > 12) throw Error("Rival names can be up to 12 characters.");
  p.rivalName = clean;
  delete p.rivalPending; // naming the rival is part of first-time setup
  return clean;
}
// The starter is picked in the welcome tour: a new game begins with a default
// partner and `starterPending`; choosing (or closing the tour) clears the flag.
// While it is pending the party is still the untouched first Pokémon, so the
// partner can be swapped for a fresh one of the chosen species.
export function chooseStarter(p, starter, fresh) {
  if (!["Bulbasaur", "Charmander", "Squirtle"].includes(starter))
    throw Error("Choose a starter.");
  if (!p.starterPending) throw Error("Your partner has already been chosen.");
  if (starter.toLowerCase() !== p.starter) {
    if (p.party.length !== 1 || p.party[0].level > 5 || p.party[0].xp > 0)
      throw Error("Your partner can't be changed any more.");
    // The placeholder partner was never really caught: take it back out of the Pokédex.
    const placeholder = p.party[0]?.species;
    p.party = [stampRegion(p, fresh)];
    p.teamIds = [fresh.id];
    if (placeholder) unregisterDex(p, placeholder);
    p.starter = starter.toLowerCase();
  }
  delete p.starterPending;
  return p.starter;
}
export function displayName(def, p) {
  const name = regionOf(def) === "kanto" && (def.kind === "rival" || def.kind === "champion") ? rivalNameOf(p) : def.name;
  return [def.class, name].filter(Boolean).join(" ");
}
// Parties of repeat opponents grow with the trainer's level; Gym leaders come back stronger.
export function levelBonus(p, def) {
  const base = Math.min(10, Math.floor(trainerLevel(p) / 4));
  return def?.kind === "gym" ? base + 5 : base;
}
export function partyFor(p, def, rematch) {
  // Kanto's rival picks the starter that beats yours; Silver's parties are listed by the starter you chose in Johto,
  // and Barry's (like May's) by the one you chose in that region.
  const base = def.parties ? def.parties[regionOf(def) === "sinnoh" ? String(p.regionStarters?.sinnoh || "Turtwig").toLowerCase() : regionOf(def) === "hoenn" ? String(p.regionStarters?.hoenn || "Treecko").toLowerCase() : regionOf(def) === "johto" ? String(p.regionStarters?.johto || "Chikorita").toLowerCase() : RIVAL_COUNTER[starterOf(p)]] : def.party;
  // A pair with Match Call tiers brings a stronger party each time you beat it, as in Emerald, in place of a level bonus.
  if (rematch && def.tiers?.length) {
    const wins = readTrainerBattles(p).trainers?.[def.id]?.wins || 1;
    return withMoveFixes(def, def.tiers[Math.min(def.tiers.length, Math.max(1, wins)) - 1].map((m) => ({ ...m, level: Math.min(100, m.level) })));
  }
  const bonus = (def.kind === "route" || def.kind === "gym") && rematch ? levelBonus(p, def) : 0;
  return withMoveFixes(def, base.map((m) => ({
    ...m,
    species: m.species,
    level: Math.min(100, m.level + bonus),
  })));
}

const caughtCount = (p) => p.pokedex?.caught?.length || 0;
// Why a trainer can or cannot be fought right now.
export function trainerStatus(p, id, now = Date.now()) {
  const status = trainerStatusBase(p, id, now);
  // The VS Seeker pays for the day's first rematch: no ticket, and the row says so.
  return status.ticket && vsSeekerFree(p, now) ? { ...status, ticket: false, seeker: true } : status;
}
function trainerStatusBase(p, id, now) {
  const def = trainerDef(id);
  if (!def) return { state: "unknown" };
  const tb = readTrainerBattles(p),
    sim = !!p.simulated,
    area = areaFor(def.area);
  if (area && !areaUnlocked(p, area))
    return { state: "locked", reason: lockText(area) };
  const region = regionOf(def);
  if (p.gymRun?.active && def.id !== p.gymRun.gym && def.gym !== p.gymRun.gym)
    return { state: "locked", reason: "Finish or leave your Gym run first." };
  if (isLeague(def)) {
    if (leagueDone(p, region)) return { state: "done", rematch: false };
    const idx = leagueStepsOf(region).findIndex((r) => r.id === id),
      run = p.leagueRun?.active && (p.leagueRun.region || "kanto") === region ? p.leagueRun : null;
    if (!run?.active)
      return { state: "locked", reason: "Start a League run to challenge the Elite Four." };
    if (idx < run.step) return { state: "done", rematch: false };
    if (idx > run.step) return { state: "locked", reason: "Beat the earlier League members first." };
    return { state: "ready", rematch: false, ticket: false };
  }
  if (def.kind === "galactic") {
    // Team Galactic's story battles are one-time fights (the GALACTIC_STORY flag in galactic.js can switch them off).
    if (!galacticStoryOn()) return { state: "locked", reason: "Not available yet." };
    if (tb.rival.done.includes(id)) return { state: "done", rematch: false };
    if (!sim && (def.requires || []).some((r) => !tb.rival.done.includes(r)))
      return { state: "locked", reason: "Win the earlier Team Galactic battles first." };
    if (def.requiresChampion && !sim && !leagueDone(p, region))
      return { state: "locked", reason: "Become the region's Champion first." };
    if (!sim && badgeCountIn(p, region) < (def.minBadges || 0))
      return { state: "locked", reason: `Earn ${def.minBadges} Gym badges first.` };
    return { state: "ready", rematch: false, ticket: false };
  }
  if (isStory(def)) {
    const steps = rivalStepsOf(region),
      index = steps.findIndex((r) => r.id === id);
    if (tb.rival.done.includes(id)) return { state: "done", rematch: false };
    if (!sim && steps.slice(0, index).some((r) => !isLeague(r) && !tb.rival.done.includes(r.id)))
      return { state: "locked", reason: "Win the earlier battles first." };
    if (postLeague(steps).includes(def) && !leagueDone(p, region))
      return { state: "locked", reason: "Become the Champion first." };
    if (!sim && badgeCountIn(p, region) < (def.minBadges || 0))
      return { state: "locked", reason: `Earn ${def.minBadges} Gym badges first.` };
    if (!sim && trainerLevel(p) < def.minTrainerLevel)
      return { state: "locked", reason: `Reach Trainer Lv. ${def.minTrainerLevel}.` };
    return { state: "ready", rematch: false, ticket: false };
  }
  const row = tb.trainers?.[id] || {},
    wins = row.wins || 0;
  if (def.kind === "gymtrainer" || def.kind === "gym") return gymStatus(p, def, now);
  const rematch = wins > 0;
  // A route trainer met on a later visit waits for the badges that match their team.
  if (!sim && def.minBadges && badgeCountIn(p, region) < def.minBadges)
    return { state: "locked", reason: `Earn ${def.minBadges} Gym badges first.` };
  if (def.requiresChampion && !sim && !leagueDone(p, region))
    return { state: "locked", reason: `Become ${region === "johto" ? "Johto's" : "the region's"} Champion first.` };
  // Losing costs nothing: only a win starts the rematch cooldown.
  const readyAt = row.lastWin ? row.lastWin + REMATCH_COOLDOWN_MS : 0;
  if (!sim && readyAt > now) return { state: "cooldown", readyAt, rematch };
  return { state: "ready", rematch, ticket: rematch && !sim };
}
const entryFor = (p, def, now) => {
  const tb = readTrainerBattles(p),
    wins = isStory(def) ? 0 : tb.trainers?.[def.id]?.wins || 0;
  return {
    id: def.id,
    kind: def.kind,
    name: displayName(def, p),
    pic: def.pic,
    ...(def.double ? { double: true } : {}),
    party: partyFor(p, def, def.kind === "gym" ? (p.badges || []).includes(def.badge) : wins > 0),
    wins,
    ...(def.kind === "gym"
      ? { badge: { id: def.badge, name: def.badgeName, earned: (p.badges || []).includes(def.badge) } }
      : {}),
    ...trainerStatus(p, def.id, now),
  };
};
// Keep the original challenge order within each group, but move completed fights
// and route rematches after trainers the player has not yet defeated.
export function sortTrainerList(list) {
  const rank = (t) => ["done", "earned", "cooldown"].includes(t.state) || (!['gymtrainer', 'gym'].includes(t.kind) && (t.wins > 0 || t.rematch)) ? 1 : 0;
  return list.map((trainer, index) => ({ trainer, index })).sort((a, b) => rank(a.trainer) - rank(b.trainer) || a.index - b.index).map(({ trainer }) => trainer);
}
// Everything the location screen shows for one place.
export function trainerList(p, areaId, now = Date.now()) {
  const id = areaFor(areaId)?.id || areaId,
    tb = readTrainerBattles(p);
  const gym = gymAt(id),
    region = areaFor(id)?.region || "kanto",
    steps = rivalStepsOf(region),
    leagueList = leagueStepsOf(region),
    run = p.leagueRun?.active && (p.leagueRun.region || "kanto") === region ? p.leagueRun : null,
    // The next rival fight, then the League once they are won, then any rival fight kept for after the Champion.
    rivalNext = preLeague(steps).find((r) => !tb.rival.done.includes(r.id)),
    leagueNext = leagueDone(p, region) ? null : leagueList[run ? Math.min(run.step, leagueList.length - 1) : 0],
    afterNext = leagueDone(p, region) ? postLeague(steps).find((r) => !tb.rival.done.includes(r.id)) : null,
    next = rivalNext || leagueNext || afterNext;
  // A Simulated account skips the story order: every unfought story battle shows at its own place, the League at the
  // Pokémon League, and the fights after the Champion (Steven and so on) at theirs.
  if (p.simulated) {
    const here = steps.filter((r) => !isLeague(r) && r.area === id && !tb.rival.done.includes(r.id) && (!postLeague(steps).includes(r) || leagueDone(p, region)));
    const league = !leagueDone(p, region) && leagueList.some((r) => r.area === id) ? [leagueList[run ? Math.min(run.step, leagueList.length - 1) : 0]] : [];
    return [
      ...here.map((def) => entryFor(p, def, now)),
      ...league.map((def) => entryFor(p, def, now)),
      ...(gym ? gymTrainersAt(gym.id).map((def) => entryFor(p, def, now)) : []),
      ...(gym ? [entryFor(p, gym, now)] : []),
      ...galacticAt(id).filter((def) => !tb.rival.done.includes(def.id)).map((def) => entryFor(p, def, now)),
      ...trainersAt(id).map((def) => entryFor(p, def, now)),
    ];
  }
  return [
    ...(next && next.area === id ? [entryFor(p, next, now)] : []),
    ...(gym ? gymTrainersAt(gym.id).map((def) => entryFor(p, def, now)) : []),
    ...(gym ? [entryFor(p, gym, now)] : []),
    ...galacticAt(id).map((def) => entryFor(p, def, now)),
    ...trainersAt(id).map((def) => entryFor(p, def, now)),
  ];
}
// Name and portrait of the opponent in a trainer battle, for the battle screen.
export function trainerCard(id, name) {
  const def = trainerDef(id);
  return def ? { id: def.id, name: name || displayName(def), pic: def.pic } : null;
}
export function assertTrainerBattle(p, id, now = Date.now()) {
  const def = trainerDef(id);
  if (!def) throw Error("Unknown trainer.");
  const status = trainerStatus(p, id, now);
  if (status.state === "done") throw Error("You already beat this opponent.");
  if (status.state === "earned")
    throw Error("You already earned this badge. Win all 8 to challenge leaders again.");
  if (status.state === "locked") throw Error(status.reason);
  if (status.state === "cooldown")
    throw Error("This trainer needs more time before another battle.");
  if (def.double && homeTeamSize(p) < 2)
    throw Error("A double battle needs at least 2 Pokémon on your active team.");
  if (needsTeam(def) && homeTeamSize(p) < MIN_BOSS_TEAM)
    throw Error(`Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.`);
  if (status.ticket && !p.tickets) throw Error("Rematches cost 1 Expedition ticket.");
  return { def, status };
}
// Spends the ticket and returns the party the opponent will bring.
export function beginTrainerBattle(p, id, now = Date.now(), dex) {
  const { def, status } = assertTrainerBattle(p, id, now);
  if (status.seeker) p.vsSeeker = { day: gameDay(now) };
  else if (status.ticket) { p.tickets--; recordItemUse(p, "ticket"); }
  if (["gym", "gymtrainer"].includes(def.kind) && !p.gymRun?.active) {
    const leader = def.kind === "gym" ? def : trainerDef(def.gym);
    p.gymRun = { active: true, gym: leader.id, area: leader.area, region: regionOf(leader), step: 0,
      teamIds: homeTeamIds(p), startedAt: now };
    freezeCondition(p, now, dex, p.gymRun.teamIds);
  }
  // FireRed: a Gym Leader, Elite Four or Champion battle raises the whole team's friendship as it starts.
  if (["gym", "elite", "champion"].includes(def.kind))
    for (const id of homeTeamIds(p)) adjustFriendship(p.party.find((c) => c.id === id), "leagueBattle");
  return { def, party: partyFor(p, def, status.rematch), rematch: status.rematch };
}

// Item drops: a few Poké Balls, sometimes Great Balls, and a guaranteed roll of the item table.
export function awardItems(p, rand, avgLevel, boss) {
  ensureItems(p);
  const gained = {};
  // Trainer wins pay 2-5 Poké Balls (bosses 3-5).
  const balls = boss ? 3 + rand(3) : 2 + rand(4);
  grantRewards(p, { balls }); // anything that does not fit becomes research points
  gained.balls = balls;
  if (avgLevel >= 20 && rand(100) < (boss ? 60 : 25)) {
    grantRewards(p, { great: 1 });
    gained.great = 1;
  }
  const item = discoverItem(p, (n) => (n === 20 || n === 4 ? 0 : rand(n)), false);
  if (item) gained[item] = (gained[item] || 0) + 1;
  return gained;
}
export const trainerXpFor = (party, boss = false) =>
  (20 + 3 * Math.round(party.reduce((n, m) => n + m.level, 0) / (party.length || 1))) *
  (boss ? 2 : 1);
// Idle expeditions can end with a trainer: about 5% on a short run up to 12% on a full one.
export const IDLE_TRAINER_BASE = 0.05;
export const IDLE_TRAINER_MAX = 0.12;
export const idleTrainerChance = (encounters) =>
  IDLE_TRAINER_BASE +
  (IDLE_TRAINER_MAX - IDLE_TRAINER_BASE) * Math.min(1, encounters / 24);
// `p` (when given) keeps trainers the player is not ready for out of idle expeditions: ones that wait for more badges
// than the player holds, or for the Champion.
export function pickIdleTrainer(areaId, encounters, rand, p) {
  const list = trainersAt(areaId).filter((t) => !p || (badgeCountIn(p, regionOf(t)) >= (t.minBadges || 0) && (!t.requiresChampion || leagueDone(p, regionOf(t)))));
  if (!list.length || rand(10000) >= idleTrainerChance(encounters) * 10000)
    return null;
  return list[rand(list.length)];
}
// A won battle: party EXP (1.5x), Trainer EXP, items, Journal progress (and the badge).
export function awardTrainerWin(p, entry, participants, rand, now = Date.now()) {
  const def = entry.regionalConventionDef || trainerDef(entry.trainerId);
  if (!def) return null;
  syncChampionCharm(p); // establish legacy status before any new Champion receipt
  const tb = ensureTrainerBattles(p),
    party = entry.party || [],
    boss = isBoss(def);
  const majorRibbonBattle = ["gym", "rival", "elite", "champion"].includes(def.kind);
  recordRibbonBattle(p, entry, { major: majorRibbonBattle, region: regionOf(def) }, now);
  let xp = 0;
  for (const mon of party) {
    xp += awardBattleXp(p, mon, participants, TRAINER_XP_MULTIPLIER, noExpIds(entry.battle), areaFor(def.area)?.region || regionOf(def));
    awardEVs(p, mon.species, participants);
  }
  const avg = Math.round(party.reduce((n, m) => n + m.level, 0) / (party.length || 1));
  const trainerXp = trainerXpFor(party, boss);
  addTrainerXP(p, trainerXp, "trainers");
  const items = awardItems(p, rand, avg, boss);
  // Emerald's prize money: 4 x the last Pokémon's level x the trainer class's value.
  const money = addMoney(p, trainerPrize(def, party) * prizeMultiplier(p));
  const expeditionId = `trainer:${def.id}:${now}`;
  for (const mon of party)
    recordResearch(p, {
      kind: "defeat",
      species: mon.species,
      level: mon.level,
      area: def.area,
      expeditionId,
      active: true,
    }, now);
  bump(p, "trainerWins", 1, now);
  if (def.kind === "gym" || def.kind === "gymtrainer") bump(p, "gymWins", 1, now);
  let badge = null;
  if (isLeague(def)) {
    // Progress inside a run; only the Champion is recorded for good.
    const run = p.leagueRun;
    if (run?.active) {
      const region = regionOf(def),
        crown = CHAMPION_ID[region];
      run.step = Math.max(run.step, leagueStepsOf(region).findIndex((r) => r.id === def.id) + 1);
      if (def.kind === "champion") {
        if (run.region === region || (!run.region && region === "kanto")) recordLegacyClear(p, region, entry.legacyLineup, now);
        if (!tb.rival.done.includes(crown)) {
          tb.rival.done.push(crown);
          if (region !== "kanto") p.regionChampions = [...new Set([...(p.regionChampions || []), region])];
          logMoment(p, "champion", { region }, now);
          grantRewards(p, CHAMPION_BONUS);
          if (region === "sinnoh") syncChampionCharm(p);
          if (region === "hoenn" && grandChampion(p) && !p.grandChampionAt) {
            p.grandChampionAt = now;
            grantRewards(p, GRAND_CHAMPION_BONUS);
            logMoment(p, "grand-champion", {}, now);
          }
        }
        tb.rival.last = now;
        endLeagueRun(p, "won", now);
      }
    }
  } else if (isStory(def) || def.kind === "galactic") {
    if (!tb.rival.done.includes(def.id)) tb.rival.done.push(def.id);
    tb.rival.last = now;
  } else if (!entry.regionalConventionDef) {
    const row = (tb.trainers[def.id] ||= { wins: 0 });
    row.wins = (row.wins || 0) + 1;
    row.lastWin = now;
    if (row.wins > 1) bump(p, "rematches", 1, now);
    if (def.kind === "gym") {
      p.badges ??= [];
      if (!p.badges.includes(def.badge)) {
        p.badges.push(def.badge);
        addLegacyEvent(p, "badge", { region: regionOf(def), label: def.badgeName }, now);
        badge = { id: def.badge, name: def.badgeName };
        grantRewards(p, BADGE_BONUS[def.number]);
        logMoment(p, "badge", { badge: def.badge, name: def.badgeName, leader: def.name }, now);
        // FireRed hands out HMs with the badges (Flash with the first, Cut with the second, …).
        const hms = [...grantBadgeHMs(p), ...grantRegionHMs(p)];
        if (hms.length) badge.hms = hms;
      }
    }
  }
  if (p.gymRun?.active && (def.id === p.gymRun.gym || def.gym === p.gymRun.gym)) {
    const index = def.kind === "gym" ? gymTrainersAt(p.gymRun.gym).length : def.order;
    if (index === p.gymRun.step) p.gymRun.step++;
    if (def.kind === "gym") endGymRun(p, "won", now);
  }
  if (entry.regionalActivity) finishRegionalActivity(p, entry.regionalActivity, "won", { trainer: displayName(def, p) });
  return { xp, trainerXp, items, money, ...(badge ? { badge } : {}) };
}
export function recordTrainerLoss(p, entry, now = Date.now()) {
  const def = entry.regionalConventionDef || trainerDef(entry.trainerId);
  if (!def) return null;
  // Losing to a trainer costs 10% of your money (rounded down, never below zero).
  const moneyLost = loseMoney(p, LOSS_SHARE);
  // No waiting after a loss; the trainer can be challenged again right away.
  ensureTrainerBattles(p);
  // Losing (or leaving) a League battle ends the run; a new attempt costs a ticket.
  if (isLeague(def)) endLeagueRun(p, "lost", now);
  if (def.kind === "gym" || def.kind === "gymtrainer") endGymRun(p, "lost", now);
  if (entry.regionalActivity) finishRegionalActivity(p, entry.regionalActivity, "lost", { trainer: displayName(def, p) });
  return { lost: true, moneyLost };
}
// Call after each turn: awards or records the result once the battle is over.
export function settleTrainerResult(p, e, rand, now = Date.now()) {
  if (!e || e.kind !== "trainer") return false;
  consumeHeld(p, e.battle);
  if (!e.battle.ended || e.settled) return false;
  e.settled = true;
  battleFriendship(p, e, Math.max(...(e.party || []).map((m) => m.level), 1), rand);
  settleCloaks(p, e.participants, e.environment?.terrain, "trainer"); // Burmy takes the cloak of the place
  if (e.battle.p2.pokemon.every((mon) => mon.fainted))
    e.result = awardTrainerWin(p, e, e.participants || [], rand, now);
  else e.result = recordTrainerLoss(p, e, now);
  return true;
}
// Leaving a trainer battle early counts as a loss.
export function forfeitTrainer(p, e, now = Date.now()) {
  if (e?.kind === "trainer" && !e.battle.ended && !e.settled) {
    consumeHeld(p, e.battle);
    e.settled = true;
    e.result = recordTrainerLoss(p, e, now);
  }
}
