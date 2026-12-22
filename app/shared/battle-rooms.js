import { FRIEND_TEAM_SIZE, friendPool } from "./friend-battle.js";

export const BATTLE_ROOM_FORMATS = Object.freeze({
  singles: { label: "Singles", detail: "One Pokémon at a time", seats: ["Host", "Opponent"] },
  doubles: { label: "Doubles", detail: "Two Pokémon at a time", seats: ["Host", "Opponent"] },
  ffa: { label: "Triples", detail: "Three trainers, free-for-all", seats: ["Host", "Opponent 1", "Opponent 2"] },
  quads: { label: "Quads", detail: "Two teams of two trainers", seats: ["Host", "Opponent 1", "Host’s partner", "Opponent 2"] },
});

export const BATTLE_ROOM_PREVIEW_MAX = 6;
export const roomPreviewCount = player => Math.min(BATTLE_ROOM_PREVIEW_MAX, friendPool(player, "collection").length);

export function checkRoomPreview(player, ids, format) {
  const min = FRIEND_TEAM_SIZE[format].min;
  const pool = friendPool(player, "collection");
  const count = roomPreviewCount(player);
  if (count < min) throw Error(`You need at least ${min} available Pokémon to battle.`);
  if (!Array.isArray(ids) || ids.length !== count || new Set(ids).size !== count ||
      !ids.every(id => typeof id === "string" && pool.some(mon => mon.id === id)))
    throw Error(`Choose ${count} different available Pokémon from your collection.`);
  return ids.map(id => {
    const { species, form, shiny } = pool.find(mon => mon.id === id);
    return { id, species, ...(Number.isInteger(form) ? { form } : {}), ...(shiny ? { shiny: true } : {}) };
  });
}
