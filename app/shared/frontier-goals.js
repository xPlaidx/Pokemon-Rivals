import { BATTLES_PER_ROUND, BRAIN_BATTLES, towerOf, towerOpen } from "./battle-tower.js";
import {
  FACTORY_BATTLES_PER_ROUND, FACTORY_BRAIN_BATTLES,
  HALL_BATTLES_PER_ROUND, HALL_BRAIN_BATTLES,
} from "./frontier-facilities.js";

const VENUES = [
  ["tower", "Battle Tower", "Anabel", BATTLES_PER_ROUND, BRAIN_BATTLES],
  ["factory", "Battle Factory", "Thorton", FACTORY_BATTLES_PER_ROUND, FACTORY_BRAIN_BATTLES],
  ["hall", "Battle Hall", "Argenta", HALL_BATTLES_PER_ROUND, HALL_BRAIN_BATTLES],
];
const state = (p, venue) => venue === "tower" ? p.tower : p.tower?.[venue];
const best = (p, venue) => Math.max(0, state(p, venue)?.best || 0, state(p, venue)?.run?.wins || 0);
const at = (brainBattles, kind) => Number(Object.keys(brainBattles).find(win => brainBattles[win] === kind));
const metric = (p, venue, kind, target) => {
  // Some old saves have the Symbol even if the surviving streak record is shorter.
  const symbol = state(p, venue)?.symbols;
  if (kind !== "round" && (symbol?.[kind] || (kind === "silver" && symbol?.gold))) return target;
  return best(p, venue);
};
const defs = [
  ...VENUES.flatMap(([venue, section, brain, round, brainBattles]) =>
    [
      ["round", "First round", `Win ${round} battles in one streak.`, round, 5],
      ["silver", "Silver Symbol", `Beat ${brain} at ${at(brainBattles, "silver")} wins.`, at(brainBattles, "silver"), 15],
      ["gold", "Gold Symbol", `Beat ${brain} at ${at(brainBattles, "gold")} wins.`, at(brainBattles, "gold"), 25],
    ].map(([kind, title, detail, target, bp]) => ({
      id: `${venue}-${kind}`, section, title, detail, target, bp,
      count: p => metric(p, venue, kind, target),
    }))
  ),
  ...[
    ["round", "Frontier Tour", "Clear a round in all three facilities.", 10],
    ["silver", "Silver Sweep", "Earn all three Silver Symbols.", 25],
    ["gold", "Frontier Master", "Earn all three Gold Symbols.", 50],
  ].map(([kind, title, detail, bp]) => ({
    id: `frontier-${kind}`, section: "Across the Frontier", title, detail, target: VENUES.length, bp,
    count: p => VENUES.filter(([venue, , , round, brainBattles]) => {
      const target = kind === "round" ? round : at(brainBattles, kind);
      return metric(p, venue, kind, target) >= target;
    }).length,
  })),
];

export function frontierGoals(p) {
  const claimed = p.tower?.goalClaims;
  return defs.map(({ count, ...goal }) => {
    const progress = Math.min(goal.target, count(p));
    const done = claimed?.[goal.id] === true;
    return { ...goal, progress, claimed: done, ready: !done && progress >= goal.target };
  });
}

export function claimFrontierGoals(p, ids) {
  if (!towerOpen(p)) throw Error("Become Kanto Champion to unlock the Battle Frontier.");
  if (!Array.isArray(ids) || !ids.length || ids.length > defs.length || new Set(ids).size !== ids.length)
    throw Error("Choose achievements to claim.");
  const available = new Map(frontierGoals(p).map(goal => [goal.id, goal]));
  const chosen = ids.map(id => available.get(id));
  if (chosen.some(goal => !goal || !(goal.claimed || goal.ready)))
    throw Error("An achievement is not ready to claim.");
  const ready = chosen.filter(goal => !goal.claimed);
  const bp = ready.reduce((total, goal) => total + goal.bp, 0);
  if (bp > 0) {
    const t = towerOf(p);
    t.goalClaims = { ...t.goalClaims, ...Object.fromEntries(ready.map(goal => [goal.id, true])) };
    // Achievement BP is a one-time wallet credit. Never touch daily battle BP.
    t.bp = (t.bp || 0) + bp;
  }
  return bp;
}
