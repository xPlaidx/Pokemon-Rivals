import { regionalConditionForArea } from "./regional-conditions.js";
import { assertArea, tablesFor } from "./expeditions.js";
import { speciesData } from "./game-data.js";
import { timeOfDayFor } from "./time-of-day.js";
import { dayHash } from "./swarms.js";
import { capInRegion } from "./level-scale.js";
import { grantRewards } from "./rewards.js";
import { gameDay } from "./reset-clock.js";
import { BALL_FIELDS, SPECIAL_BALLS, ballCount } from "./balls.js";
import { itemUsable } from "./region-content.js";
import { projectReady } from "./items.js";

const activityKey = (region, kind) => `${region}:${kind}`;
export function regionalActivityOf(p, region, kind) {
  const old = p.regionalActivities?.[region];
  return p.regionalActivities?.[activityKey(region, kind)] || (old?.kind === kind ? old : null);
}

export function assertRegionalActivity(p, area, id, kind, now = Date.now()) {
  if (p.gymRun?.active || p.leagueRun?.active)
    throw Error("Finish your current challenge before entering a regional activity.");
  const event = regionalConditionForArea(p, area, now);
  if (!event || event.kind !== kind || event.id !== id)
    throw Error("This regional activity has changed. Open the region to see what’s on now.");
  if (regionalActivityOf(p, event.region, event.kind)?.day === gameDay(now) || regionalActivityOf(p, event.region, event.kind)?.id === event.id)
    throw Error("You’ve already entered this regional activity.");
  return event;
}

export function enterRegionalActivity(p, event) {
  const row = { id: event.id, day: gameDay(event.endsAt - 1), region: event.region, areaId: event.areaId, kind: event.kind, status: "entered" };
  p.regionalActivities ??= {};
  p.regionalActivities[activityKey(event.region, event.kind)] = row;
  return row;
}
export function finishRegionalActivity(p, activity, status, result = {}) {
  if (!activity) return null;
  const row = regionalActivityOf(p, activity.region, activity.kind);
  if (row?.id !== activity.id || row.status !== "entered") return null;
  Object.assign(row, result, { status, finishedAt: Date.now() });
  return row;
}

export function bugContestEncounter(p, area, activityId, randomInt, now = Date.now()) {
  if (p.huntTarget || p.huntChain?.count > 0 || p.huntRewardBank)
    throw Error("Finish your current hunt before entering the Bug-Catching Contest.");
  const event = assertRegionalActivity(p, area, activityId, "bug-contest", now);
  const canCatch = [...Object.keys(BALL_FIELDS), ...Object.keys(SPECIAL_BALLS)].some(id =>
    ballCount(p, id) > 0 && (id !== "ultra" || p.simulated || projectReady(p, "ultra")) && itemUsable(p, id));
  if (!p.simulated && !canCatch) throw Error("Bring at least one usable Poké Ball to enter the Bug-Catching Contest.");
  const method = "land";
  assertArea(area, method, p);
  // Choose from native accessible tables, without swarms/seasonal slots. If
  // the park has no Bug slots at this hour, the contest uses native daytime Bugs.
  const bugSlots = time => tablesFor(area, method, time, p).flatMap(t =>
    t.slots.filter(s => speciesData(s.species)?.types?.some(type => type.toLowerCase() === "bug"))
      .map(slot => ({ ...slot, map: t.map })));
  let slots = bugSlots(timeOfDayFor(p, now));
  if (!slots.length) slots = bugSlots("day");
  if (!slots.length) throw Error("No eligible Bug Pokémon can be found at this contest.");
  let draw = randomInt(slots.reduce((sum, slot) => sum + slot.weight, 0));
  const slot = slots.find(s => (draw -= s.weight) < 0);
  return { event, found: { ...slot, method, level: slot.minLevel + randomInt(slot.maxLevel - slot.minLevel + 1) } };
}

export function awardBugContest(p, caught, wild) {
  if (caught?.regionalActivity?.kind !== "bug-contest") return null;
  const { species, level } = caught;
  const rarity = 255 - (speciesData(species)?.catchRate ?? 255);
  const hp = Math.floor(Math.max(0, Math.min(1, (wild?.hp || 0) / (wild?.maxhp || 1))) * 30);
  const score = Math.round(rarity / 5) + hp + Math.min(level, 30);
  const rank = score >= 65 ? "Gold" : score >= 40 ? "Silver" : "Bronze";
  const result = finishRegionalActivity(p, caught.regionalActivity, "caught", { species, score, rank });
  if (!result) return null;
  result.reward = grantRewards(p, {
    research: rank === "Gold" ? 150 : rank === "Silver" ? 100 : 50,
    ...(rank === "Gold" ? { great: 2 } : rank === "Silver" ? { great: 1 } : {}),
  });
  return result;
}
export const bugContestMessage = result => result
  ? ` Bug-Catching Contest: ${result.rank}, ${result.score} points (+${result.reward.research || 0} RP).` : "";

const visitors = {
  kanto: [
    ["Mara", "cooltrainer_f", "Raichu", "Wartortle", "Pidgeotto"],
    ["Tess", "cooltrainer_f", "Growlithe", "Ivysaur", "Poliwhirl"],
    ["Rowan", "cooltrainer_m", "Butterfree", "Kadabra", "Rhyhorn"],
  ],
  johto: [
    ["Lena", "cooltrainer_f", "Flaaffy", "Bayleef", "Noctowl"],
    ["Arlo", "cooltrainer_m", "Quagsire", "Furret", "Magcargo"],
    ["Nora", "cooltrainer_f", "Ledian", "Togetic", "Houndour"],
  ],
  hoenn: [
    ["Milo", "hoenn_cooltrainer_m", "Swellow", "Lombre", "Manectric"],
    ["Iris", "hoenn_cooltrainer_f", "Nuzleaf", "Pelipper", "Torkoal"],
    ["Cora", "hoenn_cooltrainer_f", "Vigoroth", "Roselia", "Camerupt"],
  ],
  sinnoh: [
    ["Jules", "sinnoh_ace_trainer_male", "Luxio", "Roselia", "Floatzel"],
    ["Ada", "sinnoh_ace_trainer_female", "Staravia", "Bronzor", "Ponyta"],
    ["Rin", "sinnoh_ace_trainer_female", "Cherrim", "Buizel", "Shellos"],
  ],
};
export function conventionVisitor(event) {
  const group = visitors[event?.region];
  if (event?.kind !== "trainer-convention" || !group) return null;
  const [name, pic, ...species] = group[dayHash(event.id + ":visitor") % group.length];
  return { name, pic, species };
}
export function conventionOpponent(p, area, activityId, lineup, now = Date.now()) {
  const event = assertRegionalActivity(p, area, activityId, "trainer-convention", now);
  const { name, pic, species } = conventionVisitor(event);
  const level = Math.min(capInRegion(p, event.region), 70, Math.max(5, ...lineup.map(m => m.level || 1)));
  const party = species.map((s, i) => ({ species: s, level: Math.max(3, level - (2 - i) * 2) }));
  const def = { id: event.id, kind: "route", class: "Ace Trainer", name, pic, area, region: event.region, party };
  return { def, party, rematch: false, event };
}
export const conventionTrainerCard = def => ({ id: def.id, name: `${def.class} ${def.name}`, pic: def.pic });
