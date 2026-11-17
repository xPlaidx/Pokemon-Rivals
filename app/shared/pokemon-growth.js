import { speciesData, evolutionLive } from "./game-data.js";
import { isDaytime, localHour } from "./time-of-day.js";
import { movesFor } from "./battle.js";
import { registerDex } from "./trainer-progress.js";
import { capForMon } from "./region-progress.js";
import { adjustFriendship, friendshipOf } from "./friendship.js";
import { logMoment } from "./timeline.js";

// Species growth groups and cumulative EXP follow Emerald's experience tables.
export function totalExperience(species, level) {
  if (level <= 1) return 1;
  const cube = level ** 3;
  switch (speciesData(species).growthRate) {
    case "fast":
      return Math.floor((4 * cube) / 5);
    case "slow":
      return Math.floor((5 * cube) / 4);
    case "medium_slow":
      return Math.floor((6 * cube) / 5) - 15 * level ** 2 + 100 * level - 140;
    default:
      return cube;
  }
}

export function experienceNeeded(c) {
  return c.level >= 100
    ? 0
    : totalExperience(c.species, c.level + 1) -
        totalExperience(c.species, c.level);
}

export function experienceProgress(c) {
  if (!c) return 0;
  if (c.level >= 100) return 100;
  return Math.min(
    100,
    (100 *
      (c.growthVersion
        ? c.xp
        : Math.floor((c.xp * experienceNeeded(c)) / 100))) /
      experienceNeeded(c),
  );
}

export function ownedMoves(c) {
  return c.moveIds || movesFor(c.species, c.level);
}

import { oakEvolved } from "./oak-requests.js";
export function evolvePokemon(p, c, target, evolutions, encounter) {
  const from = c.species;
  const previous = experienceNeeded(c);
  const progress = previous ? c.xp / previous : 0;
  c.moveIds ??= ownedMoves(c);
  c.learnedMoveIds ??= [...c.moveIds];
  c.species = target;
  c.xp = Math.floor(progress * experienceNeeded(c));
  learnAtLevel(c);
  const event = {
    id: c.id,
    from,
    to: target,
    level: c.level,
    shiny: !!c.shiny,
  };
  evolutions?.push({ ...event, encounter });
  if (p) {
    logMoment(p, "evolve", { from, to: target, shiny: !!c.shiny });
    oakEvolved(p);
    registerDex(p, target, true);
    (p.evolutionEvents ??= []).push({
      ...event,
      eventId: (p.evolutionSequence = (p.evolutionSequence || 0) + 1),
    });
  }
}

export function normalizeGrowth(c) {
  if (c.growthVersion) return;
  c.xp = Math.floor(
    (Math.max(0, Math.min(99, c.xp || 0)) * experienceNeeded(c)) / 100,
  );
  c.growthVersion = 1;
}

function learnAtLevel(c) {
  for (const { move } of speciesData(c.species).levelUp.filter(
    (m) => m.level === c.level,
  )) {
    if (c.moveIds.includes(move) || c.learnedMoveIds.includes(move)) continue;
    c.learnedMoveIds.push(move);
    if (c.moveIds.length < 4) c.moveIds.push(move);
    else (c.pendingMoves ??= []).push(move);
  }
}

export function gainExperience(
  p,
  c,
  amount,
  evolutions,
  encounter,
  allowEvolution = true,
) {
  if (amount <= 0) return;
  normalizeGrowth(c);
  c.moveIds ??= ownedMoves(c);
  c.learnedMoveIds ??= [...c.moveIds];
  // Levels stop at the badge level cap of the Pokémon's region; EXP past it is not stored.
  const cap = Math.min(100, capForMon(p, c));
  while (c.level < cap && amount >= experienceNeeded(c) - c.xp) {
    amount -= experienceNeeded(c) - c.xp;
    c.xp = 0;
    c.level++;
    // Friendship grows with each level (only on the live Pokémon; idle replays its EXP there).
    if (p) adjustFriendship(c, "levelUp");
    learnAtLevel(c);
    const evolution = allowEvolution && levelUpEvolution(c, localHour(Date.now(), p?.tzOffset));
    if (evolution) evolvePokemon(p, c, evolution.target, evolutions, encounter);
  }
  if (c.level >= 100) c.xp = 0;
  else if (c.level < cap) c.xp += amount;
}

// Friendship evolutions happen on a level-up at 220 friendship or more (Gen 3's rule).
export const FRIENDSHIP_EVOLUTION = 220;
// Gen 3 stat formula pieces needed to compare Attack and Defense (Tyrogue's three evolutions).
const NATURE_STATS = {
  Lonely: ["atk", "def"], Brave: ["atk", "spe"], Adamant: ["atk", "spa"], Naughty: ["atk", "spd"],
  Bold: ["def", "atk"], Relaxed: ["def", "spe"], Impish: ["def", "spa"], Lax: ["def", "spd"],
  Timid: ["spe", "atk"], Hasty: ["spe", "def"], Jolly: ["spe", "spa"], Naive: ["spe", "spd"],
  Modest: ["spa", "atk"], Mild: ["spa", "def"], Quiet: ["spa", "spe"], Rash: ["spa", "spd"],
  Calm: ["spd", "atk"], Gentle: ["spd", "def"], Sassy: ["spd", "spe"], Careful: ["spd", "spa"],
};
function battleStat(c, key) {
  const base = speciesData(c.species).baseStats[key],
    iv = c.ivs?.[key] ?? 31,
    ev = c.evs?.[key] ?? 0,
    core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * Math.min(100, c.level)) / 100) + 5,
    [plus, minus] = NATURE_STATS[c.nature] || [];
  return Math.floor(core * (plus === key && minus !== key ? 1.1 : minus === key && plus !== key ? 0.9 : 1));
}
/**
 * The evolution a level-up causes, if any: a level, a friendship of 220+ (any time, by day or by night) or Tyrogue's
 * Attack-versus-Defense rule. `hour` is the phone's clock hour (only day/night evolutions read it).
 */
export function levelUpEvolution(c, hour = new Date().getHours()) {
  const friendly = friendshipOf(c) >= FRIENDSHIP_EVOLUTION;
  return speciesData(c.species)?.evolutions.find((e) => {
    if (!evolutionLive(e)) return false;
    const level = c.level >= Number(e.parameter);
    switch (e.method) {
      case "level":
        return level;
      case "friendship":
        return friendly;
      case "friendship_day":
        return friendly && isDaytime(hour);
      case "friendship_night":
        return friendly && !isDaytime(hour);
      case "level_atk_gt_def":
        return level && battleStat(c, "atk") > battleStat(c, "def");
      case "level_atk_lt_def":
        return level && battleStat(c, "atk") < battleStat(c, "def");
      case "level_atk_eq_def":
        return level && battleStat(c, "atk") === battleStat(c, "def");
      default:
        return false;
    }
  });
}

export function evolutionFor(c, item) {
  return speciesData(c.species)?.evolutions.find(
    (e) =>
      evolutionLive(e) &&
      ((e.method === "item" && e.parameter === item) ||
        (e.method === "trade" && item === "linking_cord")),
  );
}

export function manageMoves(p, { id, move, replace, dismiss }) {
  const c = p.party.find((mon) => mon.id === id);
  if (!c) throw Error("Choose an owned Pokémon.");
  c.moveIds ??= ownedMoves(c);
  const pending = c.pendingMoves?.includes(move);
  const available =
    c.learnedMoveIds?.includes(move) ||
    speciesData(c.species).levelUp.some(
      (entry) => entry.move === move && entry.level <= c.level,
    );
  if (!available || c.moveIds.includes(move) || (dismiss && !pending))
    throw Error("Choose an available move.");
  if (!dismiss) {
    if (c.moveIds.length < 4 && !replace) c.moveIds.push(move);
    else {
      const index = c.moveIds.indexOf(replace);
      if (index < 0) throw Error("Choose a move to forget.");
      c.moveIds[index] = move;
    }
  }
  c.pendingMoves = (c.pendingMoves || []).filter((id) => id !== move);
}
