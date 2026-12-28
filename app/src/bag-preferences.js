// Bag navigation preferences are per save, just like Poké Mart preferences.
export const BAG_SORTS = [["type", "Type"], ["name", "Name"], ["recent", "Recent"]];
const categories = new Set(["All", "New", "Battle", "Held", "Growth", "Healing", "Vitamins", "TMs", "Charm"]);
export const bagScope = (p) =>
  `${p?.simulated ? "simulated" : p?.guest ? "guest" : "account"}:${p?.trainerId || p?.name || "trainer"}`;
const key = (p) => `rivals.bagPreferences.v1:${bagScope(p)}`;
const isSort = (sort) => BAG_SORTS.some(([id]) => sort === id);

export function readBagPreferences(p, storage = globalThis.localStorage) {
  let data, legacySort;
  try {
    data = JSON.parse(storage?.getItem(key(p)));
    legacySort = storage?.getItem("rivals.bagSort");
  } catch {}
  return {
    category: categories.has(data?.category) ? data.category : "All",
    sort: isSort(data?.sort) ? data.sort : legacySort === "name" ? "name" : "type",
  };
}
export function bagOpeningCategory(initial, saved, hasRecipient = false) {
  // Contextual shortcuts can start in a pocket without replacing the user's saved filter.
  if (initial !== "All" && categories.has(initial)) return initial;
  return hasRecipient ? "All" : saved;
}
export function writeBagPreferences(p, patch, storage = globalThis.localStorage) {
  try { storage?.setItem(key(p), JSON.stringify({ ...readBagPreferences(p, storage), ...patch })); } catch {}
}
