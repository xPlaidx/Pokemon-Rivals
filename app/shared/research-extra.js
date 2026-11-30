// Counters for the newer Journal goals (dual types, Safari, Pokérus, hyper training, trades and so on).
// No imports beyond the reset clock, so eggs, items, trades and the like can all write to it without import cycles.
// Each counter is kept for the player's whole save (`life`), for today's Journal day and for this week's, using the
// same reset clock as the daily and weekly goals.
import { gameDay, gameWeek } from "./reset-clock.js";

export const extraOf = (p) => {
  const x = ((p.quests ??= {}).extra ??= {});
  x.life ??= {};
  x.day ??= { key: "", c: {} };
  x.week ??= { key: "", c: {} };
  x.balls ??= [];
  return x;
};
function roll(x, now) {
  const day = gameDay(now),
    week = gameWeek(now);
  if (x.day.key !== day) x.day = { key: day, c: {} };
  if (x.week.key !== week) x.week = { key: week, c: {} };
}
// Adds to a counter for the save, today and this week.
export function bump(p, key, n = 1, now = Date.now()) {
  if (!p || !key || !Number.isSafeInteger(n) || n < 1) return;
  const x = extraOf(p);
  roll(x, now);
  for (const c of [x.life, x.day.c, x.week.c]) c[key] = Math.min(Number.MAX_SAFE_INTEGER, (c[key] || 0) + n);
}
// The counters for "life", "daily" or "weekly" as of `now` (a period that has rolled over reads as empty).
export function counters(p, period = "life", now = Date.now()) {
  const x = extraOf(p);
  if (period === "life") return x.life;
  const day = gameDay(now),
    week = gameWeek(now);
  if (period === "daily") return x.day.key === day ? x.day.c : {};
  return x.week.key === week ? x.week.c : {};
}
// A ball type used on a catch, kept once each, for the Ball Collector chain.
export function noteBall(p, id) {
  if (!id || typeof id !== "string") return;
  const x = extraOf(p);
  if (!x.balls.includes(id)) x.balls.push(id);
}
export const ballsUsed = (p) => p?.quests?.extra?.balls?.length || 0;
// Items that count as training (vitamins and the EV berries) and as berries, by id.
const TRAINING = new Set(["hpup", "protein", "iron", "calcium", "zinc", "carbos", "pomegberry", "kelpsyberry", "qualotberry", "hondewberry", "grepaberry", "tamatoberry", "pokemoncandy"]);
export const isTrainingItem = (id) => TRAINING.has(id);
export const isBerryItem = (id) => typeof id === "string" && id.endsWith("berry");
