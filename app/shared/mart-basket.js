import { buyItem, MART } from "./mart.js";

export const MART_BASKET_MAX_LINES = 50;

// A rejected line must not spend money, consume a quota, grant a Premier Ball, or run
// an inventory migration on the live player. Use the same authoritative buy as one-item
// purchases against an isolated save, then commit the whole batch together.
export function checkoutMart(player, items, now = Date.now()) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MART_BASKET_MAX_LINES)
    throw Error(`Choose between 1 and ${MART_BASKET_MAX_LINES} different items.`);
  const seen = new Set();
  for (const line of items) {
    if (!line || typeof line.item !== "string" || seen.has(line.item))
      throw Error("The basket must contain one quantity per item.");
    if (!Object.prototype.hasOwnProperty.call(MART, line.item)) throw Error("The Poké Mart doesn't sell that.");
    if (!Number.isSafeInteger(line.quantity)) throw Error("Choose a whole-number quantity for each item.");
    seen.add(line.item);
  }
  // Rivals saves are JSON records. The fallback also supports early iOS 15 WebViews.
  const draft = typeof structuredClone === "function"
    ? structuredClone(player)
    : JSON.parse(JSON.stringify(player));
  for (const { item, quantity } of items) buyItem(draft, item, quantity, now);
  Object.assign(player, draft);
}
