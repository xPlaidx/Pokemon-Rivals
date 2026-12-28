import { isRetiredItem } from "./retired-items.js";
import wildHeld from "./data/wild-held-items.json" with { type: "json" };
import gen4Items from "./data/gen4-items.json" with { type: "json" };
import { GEN12_TMS } from "./mart-data.js";
// Content that belongs to a region other than Kanto stays hidden and unobtainable until the player opens that
// region (the Johto plan, decision 10): not sold, not given as a reward, not listed. Kanto is always open; a
// region opens when `p.regionsOpen` names it (set by the region unlock event). Simulated accounts follow the same
// rule; their test tools can beat a Champion or open every region.
export const regionOpen = (p, region) =>
  !region ||
  region === "kanto" ||
  (p?.regionsOpen || []).includes(region);

export const regionChampion = (p, region = "kanto") => region === "kanto"
  ? !!p?.trainerBattles?.rival?.done?.includes("champion")
  : !!(p?.regionChampions?.includes(region) || p?.trainerBattles?.rival?.done?.includes(`champion-${region}`));
export const openRegionsOf = (p) =>
  ["kanto", "johto", "hoenn", "sinnoh"].filter((r) => regionOpen(p, r));

// Items that only exist for a region's players. Everything here also needs an entry in ITEMS (items.js).
export const REGION_ITEMS = {
  sinnoh: [
    ...gen4Items.items.map((e) => e.id),
    ...Array.from({ length: 42 }, (_, i) => `tm${i + 51}`), // Platinum's new machines
    "hm_defog",
    "hm_rockclimb",
  ],
  hoenn: [
    "hm08",
    "beautytreat",
    "seaincense",
    "laxincense",
    "deepseatooth",
    "deepseascale",
    "souldew",
    "whiteherb",
    "mentalherb",
  ],
  johto: [
    "fastball", "friendball", "heavyball", "levelball", "loveball", "lureball", "moonball",
    "hm_whirlpool", // Johto's HM, earned with the Glacier Badge
    ...GEN12_TMS.filter((t) => t.region === "johto").map((t) => t.id), // Gold, Silver and Crystal's machines
    "sun_stone", // Gen II evolution stone (Sunkern, Gloom)
    "kingsrock",
    "dragonscale",
    "upgrade", // held items that evolve a Pokémon when it is traded
    "luckyegg",
    "amuletcoin",
    "soothebell", // Gen II held items with effects outside battle
    "lightball",
    "thickclub",
    "stick",
    "luckypunch",
    "metalpowder", // species-specific battle items
  ],
};
const ITEM_REGION = Object.fromEntries(
  Object.entries(REGION_ITEMS).flatMap(([region, ids]) =>
    ids.map((id) => [id, region]),
  ),
);
export const itemRegion = (id) => ITEM_REGION[id] || null;
export const itemAvailable = (p, id) => !isRetiredItem(p, id) && regionOpen(p, itemRegion(id));
// Items a wild Pokémon can be caught holding (Emerald's table, see wild-held.js) are fair game in any region, even
// when the item is a Johto or Hoenn one: you found it yourself. Everything else from a region you have not opened stays
// unusable, so a traded Pokémon cannot bring one in. The shop and rewards still follow itemAvailable (the region gate).
const STONES = { moonstone: "moon_stone", sunstone: "sun_stone" };
const WILD_ITEMS = new Set(Object.values(wildHeld).flatMap((slots) => slots.map(([item]) => STONES[item] || item)));
export const wildObtainable = (id) => WILD_ITEMS.has(id);
export const itemUsable = (p, id) => !isRetiredItem(p, id) && (itemAvailable(p, id) || wildObtainable(id));
