// Spectator playback is fixed at the same 1× pace as participants, independent of
// the viewer's saved settings. No global preference is ever changed.
export function playbackPreferences(prefs, spectator = false) {
  return spectator ? { ...prefs, battleSpeed: 1, textSpeed: "normal" } : prefs;
}
