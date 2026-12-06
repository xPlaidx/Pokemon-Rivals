import { speciesData } from "./game-data.js";
import { friendshipOf, adjustFriendship, MAX_FRIENDSHIP } from "./friendship.js";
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
  return { ...berry, before, after, loss: before - after, effective: before > 0 || friendshipOf(c) < MAX_FRIENDSHIP };
}
// A berry is useful while either its EV stat or friendship can still change.
export function evBerryMax(c, id, owned = Infinity) {
  const effect = evBerryEffect(c, id);
  const available = Math.floor(owned);
  if (!effect?.effective || !(available > 0)) return 0;
  const evUses = Math.ceil(effect.before / 10);
  // Use the actual friendship rules so tiers, Soothe Bell and Luxury Ball all
  // contribute to the same Max in the Bag and on the server. Do not edit c.
  const preview = { ...c };
  let friendshipUses = 0;
  while (friendshipUses < available && friendshipOf(preview) < MAX_FRIENDSHIP) {
    if (adjustFriendship(preview, "evBerry") <= 0) break;
    friendshipUses++;
  }
  return Math.min(available, Math.max(evUses, friendshipUses));
}
// Emerald item effects: -10 EVs, clamped to zero (no later-generation 100-EV shortcut), +10/5/2 friendship.
export function useEVBerry(c, id, quantity = 1) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw Error("Choose how many berries to use.");
  if (quantity > evBerryMax(c, id)) throw Error(quantity === 1 ? "It won’t have any effect." : "That is more berries than it can use.");
  const first = evBerryEffect(c, id);
  let effect = first;
  for (let i = 0; i < quantity; i++) {
    effect = evBerryEffect(c, id);
    c.evs = { ...c.evs, [effect.stat]: effect.after };
    adjustFriendship(c, "evBerry");
  }
  effect = { ...first, after: effect.after, loss: first.before - effect.after, used: quantity };
  if (effect.stat === "hp" && c.cond) {
    const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
    const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + (c.ivs?.hp ?? 31) + Math.floor(effect.after / 4)) * level) / 100) + level + 10;
    c.cond.hp = Math.min(c.cond.hp, maxhp); c.cond.maxhp = maxhp;
  }
  return effect;
}
