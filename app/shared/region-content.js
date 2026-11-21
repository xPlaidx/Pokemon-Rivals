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
  ["kanto", "johto", "hoenn"].filter((r) => regionOpen(p, r));

// Items that only exist for a region's players. Everything here also needs an entry in ITEMS (items.js).
export const REGION_ITEMS = {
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
    "everstone",
  ],
  johto: [
    "hm_whirlpool", // Johto's HM, earned with the Glacier Badge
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
export const itemAvailable = (p, id) => regionOpen(p, itemRegion(id));
