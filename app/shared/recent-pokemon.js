// "New" follows this trainer's individual acquisitions, not species or box order.
export const NEW_POKEMON_MS = 24 * 60 * 60 * 1000;
const valid = t => typeof t === "number" && Number.isFinite(t) && t > 0;
export function acquisitionTime(c, p) {
  if (!c?.id) return null;
  // A current acquisition timestamp takes precedence (not the original owner's hatch date).
  if (valid(c.acquiredAt)) return c.acquiredAt;
  const times = [c.hatchedAt, c.tradedAt];
  const memories = p?.trainerLegacy?.memories?.[c.id];
  for (const row of Array.isArray(memories) ? memories : []) {
    if (row?.monId === c.id && ["catch", "hatch", "gift"].includes(row.kind)) times.push(row.date);
  }
  for (const gift of Object.values(p?.gifts || {})) {
    if (gift?.pokemonId === c.id) times.push(gift.receivedAt);
  }
  const known = times.filter(valid);
  return known.length ? Math.max(...known) : null;
}
export function isNewPokemon(c, p, now = Date.now()) {
  const acquired = acquisitionTime(c, p);
  return acquired !== null && acquired <= now && now - acquired < NEW_POKEMON_MS;
}
