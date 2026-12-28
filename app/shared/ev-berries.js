import { speciesData } from "./game-data.js";
import { friendshipOf, adjustFriendship, MAX_FRIENDSHIP } from "./friendship.js";
import { trainedEVs, trainingRoom, addTrainedEVs } from "./build-training.js";

const EV_GAIN = 10;
export const EV_BERRIES = {
  pomegberry: { name: "Pomeg Berry", stat: "hp", label: "HP", file: "pomeg_berry" },
  kelpsyberry: { name: "Kelpsy Berry", stat: "atk", label: "Attack", file: "kelpsy_berry" },
  qualotberry: { name: "Qualot Berry", stat: "def", label: "Defense", file: "qualot_berry" },
  hondewberry: { name: "Hondew Berry", stat: "spa", label: "Sp. Attack", file: "hondew_berry" },
  grepaberry: { name: "Grepa Berry", stat: "spd", label: "Sp. Defense", file: "grepa_berry" },
  tamatoberry: { name: "Tamato Berry", stat: "spe", label: "Speed", file: "tamato_berry" },
};
export function evBerryEffect(c, id, quantity = 1) {
  const berry = EV_BERRIES[id];
  if (!c || !berry) return null;
  const before = trainedEVs(c)[berry.stat];
  const capacity = trainingRoom(c,berry.stat);
  const gain = Math.min(capacity, EV_GAIN * quantity);
  return { ...berry, before, after: before + gain, gain, capacity, effective: capacity > 0 || friendshipOf(c) < MAX_FRIENDSHIP };
}
// A berry is useful while either its EV stat or friendship can still change.
export function evBerryMax(c, id, owned = Infinity) {
  const effect = evBerryEffect(c, id);
  const available = Math.floor(owned);
  if (!effect?.effective || !(available > 0)) return 0;
  const evUses = Math.ceil(effect.capacity / EV_GAIN);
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
// Rivals training berries add up to 10 EVs and preserve the usual friendship gain.
export function useEVBerry(c, id, quantity = 1) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw Error("Choose how many berries to use.");
  if (quantity > evBerryMax(c, id)) throw Error(quantity === 1 ? "It won’t have any effect." : "That is more berries than it can use.");
  const effect = { ...evBerryEffect(c, id, quantity), used: quantity };
  const activeBefore = c.evs?.[effect.stat] || 0;
  if (effect.gain > 0) addTrainedEVs(c,effect.stat,effect.gain);
  const activeAfter = c.evs?.[effect.stat] || 0;
  for (let i = 0; i < quantity; i++) adjustFriendship(c, "evBerry");
  if (activeAfter > activeBefore && effect.stat === "hp" && c.cond) {
    const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
    const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + (c.ivs?.hp ?? 31) + Math.floor(activeAfter / 4)) * level) / 100) + level + 10;
    c.cond.hp = Math.min(c.cond.hp, maxhp); c.cond.maxhp = maxhp;
  }
  return effect;
}
