// Keep the existing single-reward rules, order, caps and receipts, but settle
// an entire Claim All action against one authoritative save.
import { ensureResearch, questGoals, chainViews, claimResearch } from "./research-quests.js";
import { allSpeciesResearch, allAreaMastery, claimSpeciesResearch, claimAreaMastery } from "./field-research.js";

export function claimReadyRewards(p, body, now = Date.now()) {
  const mode = body?.mode;
  if (!["journal", "goals"].includes(mode)) throw Error("Choose Journal or Goals rewards.");
  const claimed = [];
  let field = false;
  if (mode === "journal") {
    const q = ensureResearch(p, now);
    // Never claim a fresh day's/week's assignments using a stale screen.
    if (body.dailyKey !== q.daily.key || body.weeklyKey !== q.weekly.key)
      throw Error("This research period has refreshed.");
    for (const period of ["daily", "weekly"]) {
      const ready = questGoals(p, period, now).filter(g => g.value >= g.target && !q[period].claimed.includes(g.id));
      for (const {id} of ready) {
        // Claiming a daily may change trainer level and thus the next daily's target.
        const current = questGoals(p, period, now).find(g => g.id === id);
        if (!current || current.value < current.target || q[period].claimed.includes(id)) continue;
        const request = { period, key: q[period].key, id };
        claimResearch(p, request, now);
        claimed.push(request);
      }
    }
  } else {
    // Maintain the former 40-step guard, and re-evaluate chain prerequisites after every claim.
    for (let guard = 0; guard < 40; guard++) {
      const next = chainViews(p, now).find(c => c.ready);
      if (!next) break;
      const request = { period: "chain", id: next.id };
      claimResearch(p, request, now);
      claimed.push(request);
    }
    if (allSpeciesResearch(p).some(v => v.ready > 0)) {
      claimSpeciesResearch(p);
      field = true;
    }
    if (allAreaMastery(p).some(v => v.ready > 0)) {
      claimAreaMastery(p);
      field = true;
    }
  }
  return { claimed, field };
}
