// Level caps in battle: a Pokémon above the cap of the region it is battling in fights at the cap (its stats are worked
// out at that level; moves and species stay) and earns no EXP. Its HP is kept as a share between its real and capped
// maximums, so nothing is gained or lost by being scaled.
import { areaFor } from "./expeditions.js";
import { levelCapIn } from "./region-progress.js";
import { valuesFor } from "./pokemon-details.js";

// Use the actual encounter area first, then the player's region for legacy saves.
export const battleRegionFor = (p, area) =>
  areaFor(area || p?.encounter?.area || p?.expeditionLocation)?.region || p?.currentRegion || "kanto";
export const capInRegion = (p, region) => (region ? Math.min(100, levelCapIn(p, region)) : 100);
export const isOverCap = (p, c, region) => !!c && c.level > capInRegion(p, region);

// The battle set for one of your Pokémon in a region. `set` is what the engine would otherwise be given.
export function scaleSet(p, c, set, region, dex) {
  if (!isOverCap(p, c, region)) return set;
  return { ...set, level: capInRegion(p, region), rivalsRealHp: valuesFor(c, dex).stats.hp };
}
export const isScaled = (mon) => !!mon?.set?.rivalsRealHp;
// HP from one maximum to the other: fainted stays fainted, full stays full, anything between keeps its share.
export function shareHp(hp, from, to) {
  if (hp <= 0) return 0;
  if (hp >= from) return to;
  return Math.max(1, Math.min(to - 1, Math.floor((hp * to) / from)));
}
// Puts a saved (real) HP on a battle Pokémon.
export function toBattleHp(mon, hp, maxhp) {
  if (!isScaled(mon)) return Math.max(0, Math.min(mon.maxhp, hp));
  const value = shareHp(hp, maxhp, mon.maxhp);
  mon.set.rivalsHpWas = [value, hp];
  return value;
}
// The real HP and maximum behind a battle Pokémon. Unchanged HP gives back exactly what went in (no rounding drift).
export function realHp(mon) {
  if (!isScaled(mon)) return { hp: mon.hp, maxhp: mon.maxhp };
  const maxhp = mon.set.rivalsRealHp,
    [battle, real] = mon.set.rivalsHpWas || [];
  return { hp: mon.hp === battle ? Math.min(real, maxhp) : shareHp(mon.hp, mon.maxhp, maxhp), maxhp };
}
