// Friend battles and spectator playback share one presentation pace. Do not
// alter saved solo preferences when applying either override.
export const FRIEND_BATTLE_PACING = Object.freeze({ battleSpeed: 1.25, textSpeed: "normal" });
export const FRIEND_BATTLE_SPEED_LABEL = `${FRIEND_BATTLE_PACING.battleSpeed}×`;
export function playbackPreferences(prefs, spectator = false) {
  return spectator ? { ...prefs, ...FRIEND_BATTLE_PACING } : prefs;
}
