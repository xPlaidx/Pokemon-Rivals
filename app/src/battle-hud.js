// Which Pokémon each side's HUD shows while a battle is being played back. The
// newest battle state can already hold a trainer's NEXT Pokémon while the
// previous one is still fainting on screen, so the HUD follows the animation:
// damage updates the Pokémon on stage, a faint empties its bar, and the HUD
// switches only when the replacement is sent out.
export const sameMon = (a, b) =>
  !!a &&
  !!b &&
  a.id === b.id &&
  (a.species === b.species ||
    (a.species.startsWith("Castform") && b.species.startsWith("Castform")));
// `awaiting` is mutated: side -> true while a fainted Pokémon is still shown.
export function applyImpact(shown, latest, side, kind, awaiting, hpFraction = null) {
  const next = latest[side],
    old = shown[side];
  if (kind === "entry") {
    awaiting[side] = false;
    return { ...shown, [side]: next };
  }
  // A one-hit KO can already have a replacement in `latest`. The move's
  // drain belongs to the outgoing Pokémon, so empty its bar without swapping it.
  if (kind === "hit" && old && !sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...old, hp: Math.round(old.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
  // Each hit of a multi-hit move lowers the bar to what that hit left (the newest state already holds the last hit's HP).
  if (kind === "hit" && old && next && sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...next, hp: Math.round(next.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
  if (!old || !next || sameMon(next, old)) return { ...shown, [side]: next };
  if (kind === "faint") {
    awaiting[side] = true;
    return { ...shown, [side]: { ...old, hp: 0 } };
  }
  return shown;
}
// All events played: catch up, except a side still waiting for its replacement.
export function applyPresentationEnd(shown, latest, awaiting) {
  const next = { ...shown };
  for (const side of ["self", "opponent"]) {
    if (awaiting[side] && shown[side] && !sameMon(shown[side], latest[side]))
      continue;
    next[side] = latest[side];
    awaiting[side] = false;
  }
  return next;
}
