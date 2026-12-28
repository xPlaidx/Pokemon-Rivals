import { FIELD_ABILITIES, abilityOf, leadMon } from "./field-abilities.js";
import { discoverItem } from "./items.js";
import { spendBudget } from "./active-budget.js";
// Pickup and Honey Gather: after a won wild battle, a chance of an item. It is the same find as the usual
// post-battle one (same table, same hourly item budget, a full stack pays out as research instead).
export function findFieldItem(p, randomInt, mon = leadMon(p)) {
  const rule = FIELD_ABILITIES[abilityOf(mon)];
  if (!rule || !["pickup", "honeygather"].includes(abilityOf(mon))) return null;
  if (randomInt(100) >= rule.chance) return null;
  let first = true;
  const sure = (n) => (first ? ((first = false), 0) : randomInt(n)); // skips discoverItem's own 1-in-20 gate
  return discoverItem(p, sure, false, () => spendBudget(p, "items"));
}
