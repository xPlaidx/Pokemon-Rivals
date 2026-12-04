import { ITEMS } from "./items.js";
import { HEAL_ITEMS } from "./condition.js";

// Same sections and order for both Bag and Pokémart. Balls and tickets live outside ITEMS.
export const ITEM_TYPE_LABELS = Object.freeze({
  ball: "Poké Balls",
  travel: "Travel",
  battle: "Battle items",
  healing: "Healing",
  held: "Held items",
  growth: "Growth",
  vitamin: "Vitamins",
  hm: "HMs",
  tm: "TMs",
  charm: "Charms",
  other: "Other items",
});

export function itemType(id) {
  const kind = ITEMS[id]?.kind;
  // Potions and status cures can be used in battle, but belong with medicine on a shelf.
  if (kind === "battle" && HEAL_ITEMS[id]) return "healing";
  if (kind && Object.hasOwn(ITEM_TYPE_LABELS, kind)) return kind;
  if (["basic", "great", "ultra", "master"].includes(id)) return "ball";
  return id === "ticket" ? "travel" : "other";
}
const ranks = new Map(Object.keys(ITEM_TYPE_LABELS).map((type, index) => [type, index]));
export const compareItemTypes = (a, b) =>
  (ranks.get(itemType(a)) ?? ranks.get("other")) - (ranks.get(itemType(b)) ?? ranks.get("other"));
