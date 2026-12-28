// Items wild Pokémon carry, from Emerald's species data (pokeemerald: item1 common, item2 rare). When a wild Pokémon is
// generated, Emerald rolls 0-99: below 45 nothing, 45-94 the common item (50%), 95-99 the rare one (5%). A species whose
// two slots hold the same item always carries it. The Pokémon keeps the item when it is caught.
// Data: shared/data/wild-held-items.json (species id -> [[item id, listed chance]]). Anything the table lists that the game lacks is skipped.
import table from "./data/wild-held-items.json" with { type: "json" };
import platinum from "./data/gen4-updates.json" with { type: "json" };
import { ITEMS } from "./items.js";
import { speciesData } from "./game-data.js";
import { isRetiredItem } from "./retired-items.js";
// The data uses plain names; the two evolution stones are keyed with an underscore in the bag.
const KEY = { moonstone: "moon_stone", sunstone: "sun_stone" };
const idOf = (species) =>
  String(species || "").toLowerCase().replace("♀", "f").replace("♂", "m").replace(/[^a-z0-9]/g, "");
// Use Platinum held items in every region; retain the old data only for species missing from Platinum.
export const wildHeldTable = (species, region, p) => {
  const id = idOf(species);
  const own = platinum.pokemon[id]?.heldItems;
  return (own || table[id] || speciesData(species)?.heldItems || []).filter(([item]) => !isRetiredItem(p, item)).map(([item, chance]) => ({ item, chance }));
};
// `randomInt(n)` returns 0..n-1. Returns an item id or null.
// `boost` (a lead with Compound Eyes): as in Gen 4, the common item shows up 60% of the time and the rare one 20%.
export const COMPOUND_EYES = { common: 10, rare: 4 };
export function rollWildHeld(species, randomInt, region, boost = false, p) {
  const slots = wildHeldTable(species, region);
  if (!slots.length) return null;
  const always = slots.find((s) => s.chance >= 100);
  let pick = always;
  if (!pick) {
    const roll = randomInt(100),
      sorted = [...slots].sort((a, b) => b.chance - a.chance),
      rare = sorted.length > 1 ? sorted[sorted.length - 1] : null,
      common = sorted[0],
      rareChance = rare ? Math.min(100, rare.chance * (boost ? COMPOUND_EYES.rare : 1)) : 0,
      commonChance = Math.min(100 - rareChance, common.chance + (boost ? COMPOUND_EYES.common : 0));
    if (rare && roll >= 100 - rareChance) pick = rare;
    else if (roll >= 100 - rareChance - commonChance) pick = common;
  }
  const key = pick && (KEY[pick.item] || pick.item);
  // Keep the original chance allocation: a retired slot becomes no held item.
  return key && ITEMS[key] && !isRetiredItem(p, key) ? key : null;
}
export function giveWildHeld(mon, randomInt, region, boost = false, p) {
  const item = mon && !mon.heldItem ? rollWildHeld(mon.species, randomInt, region, boost, p) : null;
  if (item) mon.heldItem = item;
  return mon;
}
