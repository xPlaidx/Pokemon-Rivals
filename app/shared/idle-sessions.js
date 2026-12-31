// Keep the original primary slot readable by existing clients and saves.
// The second slot is optional; once the first returns the second is promoted.
export const idleSessions = p => [p?.idleExpedition, p?.idleSecond].filter(Boolean);
export const campPokemonId = p => p?.premiumServices?.camp?.pokemonId || null;
export const idleReservationIds = p => new Set([...idleSessions(p).flatMap(s => [...(s.team || []).map(c => c.id), ...(s.away || []), ...(s.ids || [])]), ...(campPokemonId(p) ? [campPokemonId(p)] : [])]);
// The entire sent team is unavailable while away, including older saves that
// had a team snapshot but no explicit away list.
export const idleAwayIds = idleReservationIds;
// Owned Pokémon registered in a persisted competitive streak/roster cannot
// be sent away midway through that streak. Factory rentals are not owned.
export const FRONTIER_OWNED_FACILITIES = ["tower", "hall", "castle", "arcade", "pyramid"];
export const frontierOwnedRun = (p, facility) => facility === "tower" ? p?.tower?.run : p?.tower?.[facility]?.run;
export const frontierReservation = (p, id, except) => FRONTIER_OWNED_FACILITIES.find(facility => facility !== except &&
  (frontierOwnedRun(p, facility)?.team || []).some(mon => (facility === "pyramid" ? mon.sourceId : mon.id) === id));
export const frontierReservationReason = (p, id, except) => {
  const facility = frontierReservation(p, id, except);
  return facility ? "In Battle " + facility[0].toUpperCase() + facility.slice(1) : "";
};
export const frontierRosterProblem = (p, ids, facility) => {
  for (const id of ids || []) {
    const reason = frontierReservationReason(p, id, facility);
    if (reason) return "A chosen Pokémon is already registered " + reason.replace(/^In /,"in ") + ".";
  }
  return null;
};
export const competitiveRunIds = p => new Set([
  ...[p?.tower?.run, p?.tower?.castle?.run, p?.tower?.arcade?.run, p?.tower?.hall?.run, p?.tournament?.run].filter(Boolean).flatMap(run=>(run.team||[]).map(m=>m.id).filter(Boolean)),
  ...(p?.tower?.pyramid?.run?.team||[]).map(m=>m.sourceId).filter(Boolean), // only current real source IDs; recruited copies have none
]);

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
