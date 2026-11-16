import { speciesData } from "./game-data.js";
import { movesFor } from "./battle.js";
import { registerDex, levelCap } from "./trainer-progress.js";
import { adjustFriendship } from "./friendship.js";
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
  // Levels stop at the badge level cap; EXP past it is not stored.
  const cap = Math.min(100, levelCap(p));
  while (c.level < cap && amount >= experienceNeeded(c) - c.xp) {
    amount -= experienceNeeded(c) - c.xp;
    c.xp = 0;
    c.level++;
    // Friendship grows with each level (only on the live Pokémon; idle replays its EXP there).
    if (p) adjustFriendship(c, "levelUp");
    learnAtLevel(c);
    const evolution =
      allowEvolution &&
      speciesData(c.species).evolutions.find(
        (e) =>
          e.inRoster && e.method === "level" && c.level >= Number(e.parameter),
      );
    if (evolution) evolvePokemon(p, c, evolution.target, evolutions, encounter);
  }
  if (c.level >= 100) c.xp = 0;
  else if (c.level < cap) c.xp += amount;
}

export function evolutionFor(c, item) {
  return speciesData(c.species)?.evolutions.find(
    (e) =>
      e.inRoster &&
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
