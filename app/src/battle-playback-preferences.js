// Friend battles and spectator playback share one presentation pace. Do not
// alter saved solo preferences when applying either override.
export const FRIEND_BATTLE_PACING = Object.freeze({ battleSpeed: 1.25, textSpeed: "normal" });
export const FRIEND_BATTLE_SPEED_LABEL = `${FRIEND_BATTLE_PACING.battleSpeed}×`;
// Stage snapshots carry the fixed-match marker so a mounted arena does not depend
// on the app shell's mutable preference override (e.g. on backgrounding/reentry).
export const fixedMatchPacing = battle => !!(battle?.fixedMatchPacing || battle?.spectator ||
  ["friend", "simulated-friend"].includes(battle?.kind) || ["ffa", "quads"].includes(battle?.format));
export function playbackPreferences(prefs, fixedMatch = false) {
  return fixedMatch ? { ...prefs, ...FRIEND_BATTLE_PACING } : prefs;
}
