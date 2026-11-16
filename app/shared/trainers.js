// Route trainers, Gym leaders, rematches, the rival and the Pokémon League (Kanto,
// from pret/pokefirered). Battles are manual; rules live here so the guest client
// and the server agree.
import data from "./data/trainers.json" with { type: "json" };
import { areaFor } from "./expeditions.js";
import { stampRegion } from "./caught-region.js";
import { awayIds } from "./condition.js";
// Active-team Pokémon that are home (not out on an idle expedition).
const homeTeamSize = (p) => (p.teamIds || []).filter((id) => !awayIds(p).has(id)).length;
import { unregisterDex } from "./trainer-progress.js";
import { awardBattleXp, faintedIds, battleFriendship } from "./wild-result.js";
import { adjustFriendship } from "./friendship.js";
import { logMoment } from "./timeline.js";
import { awardEVs } from "./individuals.js";
import {
  addTrainerXP,
  trainerLevel,
  areaUnlocked,
  lockText,
  badgeCount,
  hasAllBadges,
  BADGES,
} from "./trainer-progress.js";
import { recordResearch } from "./research-quests.js";
import { ensureItems, discoverItem, grantBadgeHMs } from "./items.js";
import { grantRewards } from "./rewards.js";
import { releaseConditionHold, healWholeParty } from "./condition.js";
import { trainerPrize, addMoney, loseMoney, LOSS_SHARE } from "./money.js";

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
export const CHAMPION_BONUS = { ultra: 15, master: 1, tickets: 3, egg: "legendary", items: { rarecandy: 5, maxrevive: 2 } };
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

export const routeTrainers = data.areas;
export const gymLeaders = data.gyms;
// Trainers inside each Gym, beaten once (weakest first) before the leader can be challenged.
export const gymTrainers = data.gymTrainers || {};
// The story ladder: rival fights, then the Elite Four and the Champion, in order.
export const rivalSteps = data.rival;
const byId = new Map([
  ...Object.entries(data.areas).flatMap(([area, list]) =>
    list.map((t) => [t.id, { ...t, area, kind: "route" }]),
  ),
  ...data.gyms.map((g) => [g.id, { ...g, kind: "gym" }]),
  ...Object.entries(data.gymTrainers || {}).flatMap(([gym, list]) =>
    list.map((t, i) => [t.id, { ...t, area: gym, gym, order: i, kind: "gymtrainer" }]),
  ),
  ...data.rival.map((r) => [r.id, { ...r }]),
]);
const isStory = (def) => ["rival", "elite", "champion"].includes(def.kind);
const isLeague = (def) => def.kind === "elite" || def.kind === "champion";
const isBoss = (def) => !["route", "gymtrainer"].includes(def.kind);
// Only the Gym, Elite Four and Champion battles need a 3-Pokémon team.
const needsTeam = (def) => ["gym", "elite", "champion"].includes(def.kind);

const EMPTY = { version: 1, trainers: {}, rival: { done: [], last: 0 } };
// Read-only view that never writes to the player (safe in the UI).
export const readTrainerBattles = (p) => p.trainerBattles || EMPTY;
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
export const LEAGUE_TICKET_COST = 1;
const leagueDone = (p) => readTrainerBattles(p).rival.done.includes("champion");
// Why a League run cannot start yet (null when it can).
export function leagueBlocked(p) {
  const tb = readTrainerBattles(p);
  if (leagueDone(p)) return "You are already the Champion.";
  if (p.leagueRun?.active) return "Your League run is already under way.";
  if (p.idleExpedition) return "Finish your idle expedition first.";
  if (p.simulated) return null;
  const need = Math.max(...leagueSteps.map((d) => d.minTrainerLevel || 0));
  if (badgeCount(p) < 8) return "Earn all 8 Gym badges first.";
  if (trainerLevel(p) < need) return `Reach Trainer Lv. ${need} to start a League run.`;
  const before = rivalSteps.filter((r) => !isLeague(r));
  if (before.some((r) => !tb.rival.done.includes(r.id)))
    return "Win your earlier rival battles first.";
  if (homeTeamSize(p) < MIN_BOSS_TEAM)
    return `Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.`;
  if (!(p.tickets > 0)) return "A League run costs 1 Expedition ticket.";
  return null;
}
export function startLeagueRun(p, now = Date.now()) {
  const reason = leagueBlocked(p);
  if (reason) throw Error(reason);
  if (!p.simulated) p.tickets--;
  p.leagueRun = { active: true, step: 0, startedAt: now };
  p.leagueAttempts = (p.leagueAttempts || 0) + 1;
  // One full heal to begin; after that HP and PP persist until the run ends.
  if (!p.simulated) healWholeParty(p);
  return p.leagueRun;
}
export function endLeagueRun(p, outcome, now = Date.now()) {
  if (!p.leagueRun?.active) return;
  p.leagueRun = { active: false, outcome, endedAt: now, step: p.leagueRun.step };
  releaseConditionHold(p, now);
}
// What the League screen shows.
export function leagueInfo(p) {
  const run = p.leagueRun?.active ? p.leagueRun : null;
  return {
    done: leagueDone(p),
    active: !!run,
    step: run?.step || 0,
    total: leagueSteps.length,
    names: leagueSteps.map((d) => displayName(d, p)),
    cost: p.simulated ? 0 : LEAGUE_TICKET_COST,
    blocked: leagueBlocked(p),
    last: p.leagueRun && !p.leagueRun.active ? p.leagueRun.outcome : null,
  };
}
export const trainersAt = (areaId) =>
  (data.areas[areaFor(areaId)?.id || areaId] || []).map((t) => byId.get(t.id));
export const gymTrainersAt = (gymId) =>
  (gymTrainers[gymId] || []).map((t) => byId.get(t.id));
// Gym trainers still to beat before the leader (none once the badge is earned).
export function gymTrainersLeft(p, gymId) {
  const def = data.gyms.find((g) => g.id === gymId);
  if (!def || (p.badges || []).includes(def.badge)) return [];
  const rows = readTrainerBattles(p).trainers;
  return gymTrainersAt(gymId).filter((t) => !rows[t.id]?.wins);
}
export const gymAt = (areaId) =>
  byId.get(data.gyms.find((g) => g.area === (areaFor(areaId)?.id || areaId))?.id) || null;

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
  const name = def.kind === "rival" || def.kind === "champion" ? rivalNameOf(p) : def.name;
  return [def.class, name].filter(Boolean).join(" ");
}
// Parties of repeat opponents grow with the trainer's level; Gym leaders come back stronger.
export function levelBonus(p, def) {
  const base = Math.min(10, Math.floor(trainerLevel(p) / 4));
  return def?.kind === "gym" ? base + 5 : base;
}
export function partyFor(p, def, rematch) {
  const base = def.parties ? def.parties[RIVAL_COUNTER[starterOf(p)]] : def.party;
  const bonus = (def.kind === "route" || def.kind === "gym") && rematch ? levelBonus(p, def) : 0;
  return base.map((m) => ({
    species: m.species,
    level: Math.min(100, m.level + bonus),
  }));
}

const caughtCount = (p) => p.pokedex?.caught?.length || 0;
// Why a trainer can or cannot be fought right now.
export function trainerStatus(p, id, now = Date.now()) {
  const def = trainerDef(id);
  if (!def) return { state: "unknown" };
  const tb = readTrainerBattles(p),
    sim = !!p.simulated,
    area = areaFor(def.area);
  if (area && !areaUnlocked(p, area))
    return { state: "locked", reason: lockText(area) };
  if (isLeague(def)) {
    if (leagueDone(p)) return { state: "done", rematch: false };
    const idx = leagueSteps.findIndex((r) => r.id === id),
      run = p.leagueRun;
    if (!run?.active)
      return { state: "locked", reason: "Start a League run to challenge the Elite Four." };
    if (idx < run.step) return { state: "done", rematch: false };
    if (idx > run.step) return { state: "locked", reason: "Beat the earlier League members first." };
    return { state: "ready", rematch: false, ticket: false };
  }
  if (isStory(def)) {
    const index = rivalSteps.findIndex((r) => r.id === id);
    if (tb.rival.done.includes(id)) return { state: "done", rematch: false };
    if (index > tb.rival.done.length)
      return { state: "locked", reason: "Win the earlier battles first." };
    if (!sim && badgeCount(p) < (def.minBadges || 0))
      return { state: "locked", reason: `Earn ${def.minBadges} Gym badges first.` };
    if (!sim && trainerLevel(p) < def.minTrainerLevel)
      return { state: "locked", reason: `Reach Trainer Lv. ${def.minTrainerLevel}.` };
    return { state: "ready", rematch: false, ticket: false };
  }
  const row = tb.trainers?.[id] || {},
    wins = row.wins || 0;
  if (def.kind === "gymtrainer") {
    const leader = data.gyms.find((g) => g.id === def.gym);
    // Beaten once, and never needed again once the badge is earned.
    if (wins > 0 || (p.badges || []).includes(leader.badge)) return { state: "done", rematch: false };
    const before = gymTrainersAt(def.gym).slice(0, def.order);
    if (!sim && before.some((t) => !tb.trainers[t.id]?.wins))
      return { state: "locked", reason: "Beat the trainers before this one first." };
    return { state: "ready", rematch: false, ticket: false };
  }
  if (def.kind === "gym") {
    const earned = BADGES.find((b) => b.gym === id) && (p.badges || []).includes(def.badge);
    if (!earned) {
      if (!sim && trainerLevel(p) < def.minTrainerLevel)
        return { state: "locked", reason: `Reach Trainer Lv. ${def.minTrainerLevel}.` };
      if (!sim && caughtCount(p) < def.minDex)
        return {
          state: "locked",
          reason: `Catch ${def.minDex} Pokémon (you have ${caughtCount(p)}).`,
        };
      const left = sim ? [] : gymTrainersLeft(p, id);
      if (left.length)
        return {
          state: "locked",
          reason: `Beat the ${left.length} trainer${left.length === 1 ? "" : "s"} in the Gym first.`,
        };
    } else if (!hasAllBadges(p) && !sim) {
      return { state: "earned", rematch: false };
    }
  }
  const rematch = wins > 0;
  // Losing costs nothing: only a win starts the rematch cooldown.
  const readyAt = row.lastWin ? row.lastWin + REMATCH_COOLDOWN_MS : 0;
  if (!sim && readyAt > now) return { state: "cooldown", readyAt, rematch };
  return { state: "ready", rematch, ticket: rematch && !sim };
}
const entryFor = (p, def, now) => {
  const tb = readTrainerBattles(p),
    wins = isStory(def) ? 0 : tb.trainers[def.id]?.wins || 0;
  return {
    id: def.id,
    kind: def.kind,
    name: displayName(def, p),
    pic: def.pic,
    party: partyFor(p, def, wins > 0),
    wins,
    ...(def.kind === "gym"
      ? { badge: { id: def.badge, name: def.badgeName, earned: (p.badges || []).includes(def.badge) } }
      : {}),
    ...trainerStatus(p, def.id, now),
  };
};
// Everything the location screen shows for one place.
export function trainerList(p, areaId, now = Date.now()) {
  const id = areaFor(areaId)?.id || areaId,
    tb = readTrainerBattles(p);
  const gym = gymAt(id),
    rivalNext = rivalSteps.find((r) => !isLeague(r) && !tb.rival.done.includes(r.id)),
    leagueNext = leagueDone(p)
      ? null
      : leagueSteps[p.leagueRun?.active ? Math.min(p.leagueRun.step, leagueSteps.length - 1) : 0],
    next = rivalNext || leagueNext;
  return [
    ...(next && next.area === id ? [entryFor(p, next, now)] : []),
    ...(gym ? gymTrainersAt(gym.id).map((def) => entryFor(p, def, now)) : []),
    ...(gym ? [entryFor(p, gym, now)] : []),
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
  if (needsTeam(def) && homeTeamSize(p) < MIN_BOSS_TEAM)
    throw Error(`Bring at least ${MIN_BOSS_TEAM} Pokémon in your active team.`);
  if (status.ticket && !p.tickets) throw Error("Rematches cost 1 Expedition ticket.");
  return { def, status };
}
// Spends the ticket and returns the party the opponent will bring.
export function beginTrainerBattle(p, id, now = Date.now()) {
  const { def, status } = assertTrainerBattle(p, id, now);
  if (status.ticket) p.tickets--;
  // FireRed: a Gym Leader, Elite Four or Champion battle raises the whole team's friendship as it starts.
  if (["gym", "elite", "champion"].includes(def.kind))
    for (const id of p.teamIds || []) adjustFriendship(p.party.find((c) => c.id === id), "leagueBattle");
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
export function pickIdleTrainer(areaId, encounters, rand) {
  const list = trainersAt(areaId);
  if (!list.length || rand(10000) >= idleTrainerChance(encounters) * 10000)
    return null;
  return list[rand(list.length)];
}
// A won battle: party EXP (1.5x), Trainer EXP, items, Journal progress (and the badge).
export function awardTrainerWin(p, entry, participants, rand, now = Date.now()) {
  const def = trainerDef(entry.trainerId);
  if (!def) return null;
  const tb = ensureTrainerBattles(p),
    party = entry.party || [],
    boss = isBoss(def);
  let xp = 0;
  for (const mon of party) {
    xp += awardBattleXp(p, mon, participants, TRAINER_XP_MULTIPLIER, faintedIds(entry.battle));
    awardEVs(p, mon.species, participants);
  }
  const avg = Math.round(party.reduce((n, m) => n + m.level, 0) / (party.length || 1));
  const trainerXp = trainerXpFor(party, boss);
  addTrainerXP(p, trainerXp, "trainers");
  const items = awardItems(p, rand, avg, boss);
  // Emerald's prize money: 4 x the last Pokémon's level x the trainer class's value.
  const money = addMoney(p, trainerPrize(def, party));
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
  let badge = null;
  if (isLeague(def)) {
    // Progress inside a run; only the Champion is recorded for good.
    const run = p.leagueRun;
    if (run?.active) {
      run.step = Math.max(run.step, leagueSteps.findIndex((r) => r.id === def.id) + 1);
      if (def.kind === "champion") {
        if (!tb.rival.done.includes("champion")) {
          tb.rival.done.push("champion");
          logMoment(p, "champion", {}, now);
          grantRewards(p, CHAMPION_BONUS);
        }
        tb.rival.last = now;
        endLeagueRun(p, "won", now);
      }
    }
  } else if (isStory(def)) {
    if (!tb.rival.done.includes(def.id)) tb.rival.done.push(def.id);
    tb.rival.last = now;
  } else {
    const row = (tb.trainers[def.id] ||= { wins: 0 });
    row.wins = (row.wins || 0) + 1;
    row.lastWin = now;
    if (def.kind === "gym") {
      p.badges ??= [];
      if (!p.badges.includes(def.badge)) {
        p.badges.push(def.badge);
        badge = { id: def.badge, name: def.badgeName };
        grantRewards(p, BADGE_BONUS[def.number]);
        logMoment(p, "badge", { badge: def.badge, name: def.badgeName, leader: def.name }, now);
        // FireRed hands out HMs with the badges (Flash with the first, Cut with the second, …).
        const hms = grantBadgeHMs(p);
        if (hms.length) badge.hms = hms;
      }
    }
  }
  return { xp, trainerXp, items, money, ...(badge ? { badge } : {}) };
}
export function recordTrainerLoss(p, entry, now = Date.now()) {
  const def = trainerDef(entry.trainerId);
  if (!def) return null;
  // Losing to a trainer costs 10% of your money (rounded down, never below zero).
  const moneyLost = loseMoney(p, LOSS_SHARE);
  // No waiting after a loss; the trainer can be challenged again right away.
  ensureTrainerBattles(p);
  // Losing (or leaving) a League battle ends the run; a new attempt costs a ticket.
  if (isLeague(def)) endLeagueRun(p, "lost", now);
  return { lost: true, moneyLost };
}
// Call after each turn: awards or records the result once the battle is over.
export function settleTrainerResult(p, e, rand, now = Date.now()) {
  if (!e || e.kind !== "trainer" || !e.battle.ended || e.settled) return false;
  e.settled = true;
  battleFriendship(p, e, Math.max(...(e.party || []).map((m) => m.level), 1), rand);
  if (e.battle.p2.pokemon.every((mon) => mon.fainted))
    e.result = awardTrainerWin(p, e, e.participants || [], rand, now);
  else e.result = recordTrainerLoss(p, e, now);
  return true;
}
// Leaving a trainer battle early counts as a loss.
export function forfeitTrainer(p, e, now = Date.now()) {
  if (e?.kind === "trainer" && !e.battle.ended && !e.settled) {
    e.settled = true;
    e.result = recordTrainerLoss(p, e, now);
  }
}
