export const BATTLE_ROOM_FORMATS = Object.freeze({
  singles: { label: "Singles", detail: "One Pokémon at a time", seats: ["Host", "Opponent"] },
  doubles: { label: "Doubles", detail: "Two Pokémon at a time", seats: ["Host", "Opponent"] },
  ffa: { label: "Triples", detail: "Three trainers, free-for-all", seats: ["Host", "Opponent 1", "Opponent 2"] },
  quads: { label: "Quads", detail: "Two teams of two trainers", seats: ["Host", "Opponent 1", "Host’s partner", "Opponent 2"] },
});
