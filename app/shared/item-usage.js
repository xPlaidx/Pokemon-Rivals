// Saved use counts start at zero on older trainers. Call only after validation;
// previews operate on copies, so they never add to the real trainer's history.
export function recordItemUse(p, id, quantity = 1) {
  if (!id || !Number.isSafeInteger(quantity) || quantity < 1) return;
  p.itemUsage ??= {};
  const before = Number.isSafeInteger(p.itemUsage[id]) && p.itemUsage[id] > 0 ? p.itemUsage[id] : 0;
  p.itemUsage[id] = Math.min(Number.MAX_SAFE_INTEGER, before + quantity);
}
