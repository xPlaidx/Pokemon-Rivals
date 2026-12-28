// Research points were raised (Nov 17, 2026) so players are not tight on them: Oak's projects, and the new ones for later regions,
// are priced for this income (see RESEARCH-AND-LONG-TERM-GOALS-AUDIT.md). Goals that pay Pokédollars keep their money values; chain
// steps, project bonuses and egg sales are already set as they should be.

// Daily goals: the base research of each difficulty (before the Trainer-level multiplier) was 15 / 25 / 40 and is now 25 / 40 / 75.
const DAILY_RATIO = { S: 25 / 15, M: 40 / 25, L: 75 / 40 };
// Weekly goals: +40% (40 / 70 / 100 became 56 / 98 / 140).
const WEEKLY_RATIO = 1.4;
export const goalResearchRatio = (period, tier) => (period === "weekly" ? WEEKLY_RATIO : DAILY_RATIO[tier] ?? 1.4);
// Research is always paid in multiples of 5 (never below 5).
export const toFive = (points) => Math.max(5, Math.round(points / 5) * 5);
// The same goal rewards with their research raised.
export const withResearchGain = (rewards, period = "daily", tier = "S") =>
  rewards?.research ? { ...rewards, research: Math.round(rewards.research * goalResearchRatio(period, tier)) } : rewards;

// Oak's requests pay a flat amount of research by difficulty (25, 50, 75 or 100), not scaled by level, in addition to their Pokédollars.
// A request's difficulty comes from the research value it was designed with: easy 35 or less, 40-45 medium, 50-55 hard, 60 or more hardest.
export const REQUEST_RESEARCH = [25, 50, 75, 100];
export const requestResearch = (base) => (base <= 35 ? 25 : base <= 45 ? 50 : base <= 55 ? 75 : 100);

// End-game RP economy: apply after existing difficulty, level and weekly
// scaling. Preserve historical Trainer EXP and all non-RP reward amounts.
export const REPEATABLE_RP_MULTIPLIER = 1.25;
export function boostRepeatableResearch(rewards) {
  if (!rewards?.research) return rewards;
  const before = toFive(rewards.research);
  return { ...rewards, xpBasis: rewards.xpBasis ?? before, research: toFive(before * REPEATABLE_RP_MULTIPLIER) };
}
