// The bag items that match what was typed: any part of the name, ignoring case and extra spaces.
export function filterHeldItems(items, query) {
  const q = String(query || "").trim().toLowerCase().replace(/\s+/g, " ");
  return q ? items.filter(([, item]) => String(item.name).toLowerCase().includes(q)) : items;
}
