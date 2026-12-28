// Keep the original primary slot readable by existing clients and saves.
// The second slot is optional; once the first returns the second is promoted.
export const idleSessions = p => [p?.idleExpedition, p?.idleSecond].filter(Boolean);
export const campPokemonId = p => p?.premiumServices?.camp?.pokemonId || null;
export const idleReservationIds = p => new Set([...idleSessions(p).flatMap(s => [...(s.team || []).map(c => c.id), ...(s.away || [])]), ...(campPokemonId(p) ? [campPokemonId(p)] : [])]);
export const idleAwayIds = p => new Set([...idleSessions(p).flatMap(s => s.away || []), ...(campPokemonId(p) ? [campPokemonId(p)] : [])]);
export const idleBallReservation = (p, field) => idleSessions(p).reduce((n,s) => {
  const count = ["balls","great","ultra"].includes(field) ? s[field] : s.specialBalls?.[field];
  return n + (Number.isSafeInteger(count) && count > 0 ? count : 0);
}, 0);
export function removeIdleSession(p, id) {
  const remaining = idleSessions(p).filter(s => s.id !== id);
  p.idleExpedition = remaining[0] || null;
  if (remaining[1]) p.idleSecond = remaining[1];
  else delete p.idleSecond;
}
