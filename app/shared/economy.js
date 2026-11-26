import { gameDay } from "./reset-clock.js";
import { ticketCapacity, ticketDaily } from "./ticket-capacity.js";
import { badgeCount } from "./trainer-progress.js";
import { projectReady } from "./items.js";
import { STACK_MAX } from "./stack.js";
import { gainExperience } from "./pokemon-growth.js";
import { awayIds, isFaintedNow } from "./condition.js";
import { speciesData } from "./game-data.js";
export const DAILY_BALLS = 10;
export function dailyBallGift(p) {
  const badges = badgeCount(p);
  return { balls: badges >= 8 ? 25 : badges >= 6 ? 20 : badges >= 3 ? 15 : 10, great: badges >= 6 ? 5 : badges >= 3 ? 3 : 0, ultra: badges >= 6 && projectReady(p, "ultra") ? 3 : 0 };
}
export const day = () => gameDay();
export function refresh(p) {
  const elapsed = Math.floor(
    (Date.parse(day()) - Date.parse(p.day)) / 86400000,
  );
  if (elapsed > 0) {
    p.tickets = Math.max(p.tickets, Math.min(ticketCapacity(p), p.tickets + elapsed * ticketDaily(p)));
    // Daily gift of Poké Balls (once, however many days were missed).
    const gift = dailyBallGift(p);
    for (const [field, amount] of Object.entries(gift)) {
      const reserved = p.idleExpedition?.[field] || 0;
      const owned = p[field] || 0;
      p[field] = Math.max(owned, Math.min(Math.max(0, STACK_MAX - reserved), owned + amount));
    }
    p.day = day();
  }
  return p;
}
export function gain(p, n) {
  const away = awayIds(p);
  for (const c of p.party.filter(
    (c) => (!p.teamIds || p.teamIds.includes(c.id)) && !away.has(c.id) && !isFaintedNow(c, Date.now(), !!p.simulated),
  )) {
    gainExperience(p, c, n);
  }
}
// Emerald Cmd_handleballthrow, with Rivals' shiny bonus applied to the result.
// `mult` (tenths) is the ball's multiplier from balls.js; without it the name decides (Poké/Great/Ultra).
export function catchChance(species, wild, ball, shiny = false, mult = null) {
  if (ball === "master") return 1; // a Master Ball never fails
  const multiplier = mult ?? (ball === "ultra" ? 20 : ball === "great" ? 15 : 10);
  const rate = Math.floor((speciesData(species).catchRate * multiplier) / 10);
  let odds = Math.floor(
    (rate * (3 * wild.maxhp - 2 * wild.hp)) / (3 * wild.maxhp),
  );
  if (["slp", "frz"].includes(wild.status)) odds *= 2;
  if (["psn", "tox", "brn", "par"].includes(wild.status))
    odds = Math.floor((odds * 15) / 10);
  if (odds >= 255) return 1;
  if (!odds) return 0;
  const root = Math.floor(
    Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / odds)))),
  );
  const check = Math.floor(1048560 / root);
  return Math.min(1, (check / 65536) ** 4 * (shiny ? 2 : 1));
}
