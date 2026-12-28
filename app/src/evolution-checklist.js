import { evolutionCondition, evolutionLive } from "../shared/game-data.js";
import { evolutionFor, evolutionOpen, levelUpEvolution } from "../shared/pokemon-growth.js";
import { ITEMS } from "../shared/items.js";
import { martLock } from "../shared/mart.js";
import { itemUsable } from "../shared/region-content.js";
import { localHour } from "../shared/time-of-day.js";

const itemFor = (e) => ["item", "item_male", "item_female"].includes(e.method) ? e.parameter
  : ["trade", "trade_item"].includes(e.method) ? "linking_cord" : null;
const count = (p, item) => Math.max(0, Number(p.items?.[item]) || 0);
const heldItemLabel = (parameter) => ITEMS[parameter.replaceAll("_", "")]?.name
  || parameter.replaceAll("_", " ");
const conditions = {
  party_species: e => `Level up with ${e.parameter} in the party`,
  held_item_day: e => `Level up holding ${heldItemLabel(e.parameter)} by day`,
  held_item_night: e => `Level up holding ${heldItemLabel(e.parameter)} at night`,
  level_male: e => `Male · Level ${e.parameter}`,
  level_female: e => `Female · Level ${e.parameter}`,
  moss_rock: () => "Level up while exploring Eterna Forest",
  ice_rock: () => "Level up while exploring Route 217",
  magnetic_field: () => "Level up while exploring Mt. Coronet",
};

export function evolutionChecklistEntry(p, mon, evolution, now = Date.now()) {
  const item = itemFor(evolution);
  const label = (item && ITEMS[item]?.name)
    || conditions[evolution.method]?.(evolution) || evolutionCondition(evolution);
  const entry = (status, action = null) => ({ status, action });
  if (!evolutionLive(evolution)) return entry(`${label} · Beyond the current roster`);
  if (!p) return entry(label);
  if (!evolutionOpen(evolution, p, mon)) return entry(`${label} · Region locked`);
  if (mon.heldItem === "everstone") return entry("Remove Everstone first");
  if (item) {
    if (evolution.method === "trade_item" && mon.heldItem !== evolution.parameter.replaceAll("_", ""))
      return entry(`Hold ${heldItemLabel(evolution.parameter)} first`);
    if ((evolution.method === "item_male" && mon.gender !== "M") ||
        (evolution.method === "item_female" && mon.gender !== "F"))
      return entry(`${label} · ${evolution.method === "item_male" ? "Male only" : "Female only"}`);
    if (!itemUsable(p, item)) return entry(`${label} · Item region locked`);
    const owned = count(p, item);
    return entry(`${label} · ${owned} in Bag`,
      owned && evolutionFor(mon, item, p)?.target === evolution.target
        ? { item, label: "Evolve", mode: "use" }
        : !owned && !martLock(p, item) ? { item, label: "Find", mode: "find" } : null);
  }
  const minLevel = /^level(?:_|$)/.test(evolution.method) ? Number(evolution.parameter) : 0;
  if (minLevel > 100) return entry(`${label} · Above the level cap`);
  if (mon.level >= 100) return entry(`${label} · Level cap reached`);
  // Match the game rules before offering a Candy shortcut for conditional evolutions.
  // This is a shortcut to the normal item flow, not a promise to evolve on the next dose.
  const projected = { ...mon, level: Math.max(mon.level + 1, minLevel || 0) };
  const expected = levelUpEvolution(projected, localHour(now, p.tzOffset), p,
    p.encounter?.area || p.expeditionLocation);
  return entry(label, count(p, "rarecandy") && expected?.target === evolution.target
    ? { item: "rarecandy", label: "Rare Candy", mode: "use" } : null);
}
