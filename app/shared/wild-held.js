// Items wild Pokémon carry, from Emerald's species data (pokeemerald: item1 common, item2 rare). When a wild Pokémon is
// generated, Emerald rolls 0-99: below 45 nothing, 45-94 the common item (50%), 95-99 the rare one (5%). A species whose
// two slots hold the same item always carries it. The Pokémon keeps the item when it is caught.
// Data: shared/data/wild-held-items.json (species id -> [[item id, listed chance]]). Anything the table lists that the game lacks is skipped.
import table from "./data/wild-held-items.json" with { type: "json" };
import platinum from "./data/gen4-updates.json" with { type: "json" };
import { ITEMS } from "./items.js";
import { speciesData } from "./game-data.js";
// The data uses plain names; the two evolution stones are keyed with an underscore in the bag.
const KEY = { moonstone: "moon_stone", sunstone: "sun_stone" };
const idOf = (species) =>
  String(species || "").toLowerCase().replace("♀", "f").replace("♂", "m").replace(/[^a-z0-9]/g, "");
// Gen 4's own species carry what Platinum gives them. Older ones keep Emerald's table, except in Sinnoh, where they
// carry what they do in Platinum (new items belong to Sinnoh).
export const wildHeldTable = (species, region) => {
  const id = idOf(species);
  const own = region === "sinnoh" ? platinum.pokemon[id]?.heldItems : null;
  return (own || table[id] || speciesData(species)?.heldItems || []).map(([item, chance]) => ({ item, chance }));
};
// `randomInt(n)` returns 0..n-1. Returns an item id or null.
export function rollWildHeld(species, randomInt, region) {
  const slots = wildHeldTable(species, region);
  if (!slots.length) return null;
  const always = slots.find((s) => s.chance >= 100);
  let pick = always;
  if (!pick) {
    const roll = randomInt(100),
      sorted = [...slots].sort((a, b) => b.chance - a.chance),
      rare = sorted.length > 1 ? sorted[sorted.length - 1] : null,
      common = sorted[0];
    if (rare && roll >= 100 - rare.chance) pick = rare;
    else if (roll >= 100 - (rare?.chance || 0) - common.chance) pick = common;
  }
  const key = pick && (KEY[pick.item] || pick.item);
  return key && ITEMS[key] ? key : null;
}
export function giveWildHeld(mon, randomInt, region) {
  const item = mon && !mon.heldItem ? rollWildHeld(mon.species, randomInt, region) : null;
  if (item) mon.heldItem = item;
  return mon;
}
