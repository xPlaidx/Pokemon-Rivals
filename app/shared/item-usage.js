import { bump, isTrainingItem, isBerryItem } from "./research-extra.js";
// Saved use counts start at zero on older trainers. Call only after validation;
// previews operate on copies, so they never add to the real trainer's history.
export function recordItemUse(p, id, quantity = 1) {
  if (!id || !Number.isSafeInteger(quantity) || quantity < 1) return;
  if (isTrainingItem(id)) bump(p, "training", quantity);
  if (isBerryItem(id)) bump(p, "berries", quantity);
  p.itemUsage ??= {};
  const before = Number.isSafeInteger(p.itemUsage[id]) && p.itemUsage[id] > 0 ? p.itemUsage[id] : 0;
  p.itemUsage[id] = Math.min(Number.MAX_SAFE_INTEGER, before + quantity);
}
