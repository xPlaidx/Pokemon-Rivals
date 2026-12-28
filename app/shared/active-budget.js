// Limits on what active play can pay, per 12-hour window. There are none now (removed Nov 25, 2026): every reward from
// active battles is paid. Listing a key in ACTIVE_BUDGET would limit it again.
export const BUDGET_WINDOW_MS = 12 * 60 * 60 * 1000;
export const ACTIVE_BUDGET = Object.freeze({});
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
