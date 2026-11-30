import { speciesData } from "./game-data.js";
import { friendshipOf, adjustFriendship } from "./friendship.js";
export const EV_BERRIES = {
  pomegberry: { name: "Pomeg Berry", stat: "hp", label: "HP", file: "pomeg_berry" },
  kelpsyberry: { name: "Kelpsy Berry", stat: "atk", label: "Attack", file: "kelpsy_berry" },
  qualotberry: { name: "Qualot Berry", stat: "def", label: "Defense", file: "qualot_berry" },
  hondewberry: { name: "Hondew Berry", stat: "spa", label: "Sp. Attack", file: "hondew_berry" },
  grepaberry: { name: "Grepa Berry", stat: "spd", label: "Sp. Defense", file: "grepa_berry" },
  tamatoberry: { name: "Tamato Berry", stat: "spe", label: "Speed", file: "tamato_berry" },
};
export function evBerryEffect(c, id) {
  const berry = EV_BERRIES[id];
  if (!c || !berry) return null;
  const before = c.evs?.[berry.stat] || 0, after = Math.max(0, before - 10);
  return { ...berry, before, after, loss: before - after, effective: before > 0 || friendshipOf(c) < 255 };
}
// Emerald item effects: -10 EVs, clamped to zero (no later-generation 100-EV shortcut), +10/5/2 friendship.
export function useEVBerry(c, id) {
  const effect = evBerryEffect(c, id);
  if (!effect?.effective) throw Error("It won’t have any effect.");
  c.evs = { ...c.evs, [effect.stat]: effect.after };
  adjustFriendship(c, "evBerry");
  if (effect.stat === "hp" && c.cond) {
    const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
    const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + (c.ivs?.hp ?? 31) + Math.floor(effect.after / 4)) * level) / 100) + level + 10;
    c.cond.hp = Math.min(c.cond.hp, maxhp); c.cond.maxhp = maxhp;
  }
  return effect;
}
