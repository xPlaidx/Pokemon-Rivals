// Did the player's side win? A single winner's name is `winner`; Quads carries `won`; Triples names the winning seat.
export function battleWon(b) {
  if (!b?.ended) return false;
  if (b.won != null) return !!b.won;
  if (!b.winner) return false;
  if (Array.isArray(b.seats)) return b.seats.some((s) => s.self && s.trainer === b.winner);
  return b.self?.trainer === b.winner;
}
