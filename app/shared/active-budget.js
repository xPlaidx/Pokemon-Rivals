// Hidden limits on what active play can pay. The player is never told: once a
// budget is spent, active battles simply stop turning up that kind of reward.
// Budgets refill every 12 hours (windows aligned to 00:00 and 12:00 UTC).
// Research Journal progress and quest rewards are not affected.
export const BUDGET_WINDOW_MS = 12 * 60 * 60 * 1000;
export const ACTIVE_BUDGET = Object.freeze({
  items: 6, // item drops (incl. the expedition Great Ball) per window
  research: 12, // research-point awards from defeating or catching
  trainerXp: 20, // Trainer EXP awards from defeating or catching
  balls: 6, // trickle Poké Balls from won battles
});
const windowOf = (now) => Math.floor(now / BUDGET_WINDOW_MS);
// Takes one unit of a budget. True when the reward should be paid.
export function spendBudget(p, key, now = Date.now()) {
  if (!p || p.simulated) return true;
  const limit = ACTIVE_BUDGET[key];
  if (!Number.isFinite(limit)) return true;
  const win = windowOf(now);
  if (p.activeBudget?.window !== win) p.activeBudget = { window: win, used: {} };
  const used = (p.activeBudget.used[key] || 0);
  if (used >= limit) return false;
  p.activeBudget.used[key] = used + 1;
  return true;
}
