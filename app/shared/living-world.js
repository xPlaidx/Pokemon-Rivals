import { areaFor } from "./expeditions.js";
import { areaUnlocked } from "./trainer-progress.js";
import { grantRewards, ultraUsable } from "./rewards.js";
import { itemAvailable } from "./region-content.js";
import { SPECIAL_BALLS } from "./balls.js";
import { FIRST_CATCH_ID, holidayCalendar, holidayEventsEnabled, SNOWPOINT_ID } from "./holiday-calendar.js";

export function holidayReward(player, event) {
  const choice = event.reward;
  const unavailable = (choice.ultra && !ultraUsable(player)) || Object.keys(choice.items ?? {}).some(id => !itemAvailable(player, id));
  return unavailable ? { money: event.fallback } : choice;
}
export function livingWorldEvents(player, at = Date.now()) {
  return holidayCalendar(player, at).map(event => ({
    ...event,
    completed: !!player?.livingWorldRewards?.[event.seasonKey],
    reward: holidayReward(player || {}, event),
  }));
}

// Stamp only normal active route encounters. Swarms still roll first and don't
// become Snowpoint encounters just because the species happens to match.
export function markLivingWorldEncounter(player, encounter, found, at = Date.now()) {
  if (!holidayEventsEnabled()) return;
  const area = areaFor(encounter.area);
  if (!area || !/(^|-)route-\d+/.test(area.id) || !areaUnlocked(player, area)) return;
  encounter.livingWorldWild = true;
  if (!found.event) return;
  const event = holidayCalendar(player, at).find(e => e.id === found.event && e.active);
  if (event && (!event.areaId || event.areaId === area.id)
    && (event.id !== SNOWPOINT_ID || (found.method === "land" && found.species === event.featuredSpecies)))
    encounter.livingWorldFeatured = event.seasonKey;
}

// Called only after a successful authoritative catch. A season receipt and the
// reward live in the same saved player mutation as that catch.
export function grantLivingWorldCatch(player, encounter, at = Date.now()) {
  if (!holidayEventsEnabled() || !encounter?.livingWorldWild) return [];
  const area = areaFor(encounter.area);
  if (!area || !areaUnlocked(player, area)) return [];
  const paid = [];
  for (const event of holidayCalendar(player, at)) {
    if (!event.active || player.livingWorldRewards?.[event.seasonKey]) continue;
    if (event.id !== FIRST_CATCH_ID && encounter.livingWorldFeatured !== event.seasonKey) continue;
    const given = grantRewards(player, holidayReward(player, event));
    player.livingWorldRewards ??= {};
    player.livingWorldRewards[event.seasonKey] = at;
    paid.push({ id: event.id, name: event.name, given });
  }
  delete encounter.livingWorldWild;
  delete encounter.livingWorldFeatured;
  return paid;
}

export const livingWorldCatchMessage = (receipts) => receipts.map(({name, given}) => {
  const rewards = [[given.balls, "Poké Ball"], [given.great, "Great Ball"], [given.ultra, "Ultra Ball"], [given.master, "Master Ball"], ...Object.entries(given.items || {}).map(([id, n]) => [n, SPECIAL_BALLS[id]?.name || id])]
    .filter(([n]) => n).map(([n, label]) => `${n} ${label}${n === 1 ? "" : "s"}`);
  if (given.money) rewards.push(`₽${given.money.toLocaleString("en-US")}`);
  return ` ${name} complete${rewards.length ? ": " + rewards.join(", ") : ""}!`;
}).join("");
