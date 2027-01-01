// Elite expeditions reuse ordinary wild tables, shiny mechanics, and the same
// three-ball and two-slot constraints. Tier catch boosts are snapshotted at departure.
import { regionChampion } from "./region-content.js";
import { ELITE_EXPEDITIONS_PROJECT, projectReady } from "./items.js";
import { gameWeek } from "./reset-clock.js";
import { grantRewards } from "./rewards.js";
import { STACK_MAX } from "./stack.js";
import { areaFor, tablesFor } from "./expeditions.js";
import { areaUnlocked, approachBlock } from "./trainer-progress.js";
import { gymAt } from "./trainers.js";
import { isSafariLocation } from "./safari.js";

// Compatibility-only list for apps connected to older servers.
export const ELITE_DESTINATIONS = Object.freeze([
  "cerulean-cave", "johto-mt-silver", "johto-mt-silver-cave",
  "hoenn-sky-pillar", "sinnoh-stark-mountain",
]);
export const IDLE_TIERS = Object.freeze({
  normal: Object.freeze({ name: "Standard", hours: 4, tickets: 1, catchMultiplier: 1 }),
  elite: Object.freeze({ name: "Elite", hours: 6, tickets: 3, catchMultiplier: 1.25, minimum: 24, research: 2000, candies: 20, egg: "rare" }),
  master: Object.freeze({ name: "Master", hours: 8, tickets: 5, catchMultiplier: 1.5, minimum: 36, research: 5000, candies: 40, egg: "legendary" }),
});
export const eliteChampion = p => regionChampion(p, "sinnoh");
export const eliteUnlocked = p => eliteChampion(p) && projectReady(p, ELITE_EXPEDITIONS_PROJECT);
export const eliteNominalEncounters = id => Math.floor(eliteTier(id).hours * 60 / 4.5);
export const legacyEliteDestination = id => ELITE_DESTINATIONS.includes(id);
// Mirror the ordinary Idle button's location and approach gates. Safari,
// Gyms, inaccessible regions and methods with no currently available wild
// tables are not ordinary idle destinations, even with the tier research.
export function eliteDestination(id, p, method) {
  const area = areaFor(id);
  if (!area || isSafariLocation(area.id) || gymAt(area.id) || !areaUnlocked(p, area)) return false;
  const chosen = method || area.defaultMethod;
  return !!chosen && !approachBlock(p, chosen, area) && tablesFor(area.id, chosen, undefined, p).some(t => t.slots.length > 0);
}
export const eliteDestinationForClient = (p, id, method) => p?.eliteExpeditionLocationsVersion >= 1
  ? eliteDestination(id, p, method)
  : legacyEliteDestination(id);
export const eliteTier = id => Object.hasOwn(IDLE_TIERS,id) ? IDLE_TIERS[id] : IDLE_TIERS.normal;
// Keep the original idle adjustment (half the active chance), party bonus,
// and all ball/status factors. Saved sessions carry their original tier rule;
// legacy sessions without a boost stay on the standard idle rate.
export function idleTierCatchChance(activeChance, partyCatchBonus, rules) {
  const multiplier = rules?.catchMultiplier === 1.25 || rules?.catchMultiplier === 1.5 ? rules.catchMultiplier : 1;
  return Math.max(0,Math.min(1,activeChance * 0.5 * partyCatchBonus * multiplier));
}
export function assertIdleTier(p, body) {
  const id = body.idleTier ?? "normal";
  if (typeof id !== "string" || !Object.hasOwn(IDLE_TIERS,id)) throw Error("Choose a valid expedition tier.");
  if (id !== "normal") {
    if (!eliteChampion(p)) throw Error("Become Sinnoh Champion to unlock Elite Expeditions.");
    if (!eliteUnlocked(p)) throw Error("Complete the 10,000 RP Elite Expeditions project at Oak’s Lab first.");
    if (!eliteDestination(body.region, p, body.method)) throw Error("Choose an available ordinary idle expedition destination.");
    if (!Array.isArray(body.team)) throw Error("Choose your expedition party first.");
  }
  return IDLE_TIERS[id];
}
export const idleTierHours = (tier, bike) => eliteTier(tier).hours * (bike ? bike.hours / 4 : 1);
export const hoursLabel = hours => {
  const minutes = Math.round(hours * 60), h = Math.floor(minutes / 60), m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h} hours`;
};
export const eliteCacheFor = (p, id) => Object.hasOwn(p.eliteExpeditionCaches || {},id) ? p.eliteExpeditionCaches[id] : null;
export const legendaryCacheAvailable = (p, now = Date.now()) => p.eliteLegendaryWeek !== gameWeek(now);

// Called only at actual settlement on its transactional draft. A preview or
// early recall cannot create a cache; fainted parties keep ordinary finds.
export function earnEliteCache(p, session, summary, now, reason) {
  const id = session.idleTier;
  if (id !== "elite" && id !== "master") return;
  const tier = IDLE_TIERS[id];
  if (reason || now < session.endsAt || summary.reason !== "Time completed" || summary.encounters.length < tier.minimum) {
    summary.eliteCache = "not-earned";
    return;
  }
  p.eliteExpeditionCaches ??= {};
  if (!eliteCacheFor(p,session.id)) p.eliteExpeditionCaches[session.id] = {
    id: session.id, tier: id, earnedAt: summary.endedAt,
  };
  summary.eliteCache = "earned";
}

// Cache receipt is preserved independently of the rolling history and summary
// queue. An identical or conflicting retry returns the original receipt, not a
// second reward. Legendary limit is based on actual claim week (Monday CT).
export function claimEliteCache(p, body, now = Date.now()) {
  const id = body?.id, choice = body?.choice;
  if (typeof id !== "string" || !["research","egg","candies"].includes(choice)) throw Error("Choose one expedition cache reward.");
  const record = eliteCacheFor(p,id);
  if (!record) throw Error("No earned expedition cache found.");
  if (record.receipt) return record.receipt;
  if (record.tier !== "elite" && record.tier !== "master") throw Error("Unknown expedition cache.");
  const tier = IDLE_TIERS[record.tier];
  if (choice === "egg" && tier.egg === "legendary" && !legendaryCacheAvailable(p, now))
    throw Error("Legendary cache egg already claimed this week. Choose another reward or wait until Monday.");
  if (choice === "candies" && (p.items?.rarecandy || 0) + tier.candies > STACK_MAX)
    throw Error("Make room for the Rare Candies in your Bag first.");
  // All mutations happen on a copy; a failure cannot consume the cache or
  // grant a partial reward. Existing reward pool respects region eligibility.
  const draft = JSON.parse(JSON.stringify(p));
  const given = grantRewards(draft, choice === "research" ? {research:tier.research} : choice === "egg" ? {egg:tier.egg} : {items:{rarecandy:tier.candies}});
  const receipt = { choice, given, claimedAt: now };
  draft.eliteExpeditionCaches[id].receipt = receipt;
  if (choice === "egg" && tier.egg === "legendary") draft.eliteLegendaryWeek = gameWeek(now);
  Object.assign(p,draft);
  return receipt;
}
