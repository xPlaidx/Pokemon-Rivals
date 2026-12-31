// A friend battle's item clause is per trainer, not per opposing side or
// across a Quads partnership. Empty held-item slots never conflict.
import { ITEMS } from "./items.js";
import { effectiveItem } from "./builds.js";
export const friendItemKey = item => String(item || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const friendItemName = item => ITEMS[friendItemKey(item)]?.name || item;
export function duplicateFriendItems(items) {
  const seen = new Set(), duplicates = new Map();
  for (const item of items) {
    const key = friendItemKey(item);
    if (!key) continue;
    if (seen.has(key)) duplicates.set(key, friendItemName(item));
    seen.add(key);
  }
  return [...duplicates.values()];
}
export function friendLineupCapacity(items) {
  const keys=items.map(friendItemKey);
  return keys.filter(k=>!k).length + new Set(keys.filter(Boolean)).size;
}
export function friendItemProblem(items, previewSize = null) {
  const duplicates=duplicateFriendItems(items);
  if (previewSize !== null) {
    if (friendLineupCapacity(items) >= previewSize) return null;
    return `Your revealed roster must allow ${previewSize} Pokémon with different held items. Change ${duplicates.join(", ")} or choose No item.`;
  }
  return duplicates.length ? `No two Pokémon may hold the same item. Change ${duplicates.join(", ")} or choose No item.` : null;
}
export function assertFriendItems(items, previewSize = null) {
  const problem=friendItemProblem(items,previewSize);
  if (problem) throw Error(problem);
}
export const friendChosenItems = (p, ids, choices = {}) => ids.map(id=>{
  const mon=(p.party || []).find(c=>c.id===id);
  return mon ? effectiveItem(p,mon,choices?.[id]) : null;
});
