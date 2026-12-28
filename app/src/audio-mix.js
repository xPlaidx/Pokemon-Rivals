export const AUDIO_CHANNELS = Object.freeze([
  ["musicVolume", "Music"],
  ["cryVolume", "Pokémon cries"],
  ["effectsVolume", "Battle effects"],
  ["interfaceVolume", "Interface sounds"],
]);

const channelKey = {
  music: "musicVolume", "music-layer": "musicVolume", fanfare: "musicVolume",
  "low-hp": "musicVolume", cry: "cryVolume", effect: "effectsVolume",
  ambience: "effectsVolume", interface: "interfaceVolume",
};

export function normalizeVolume(value) {
  if (value === null || value === "" || !Number.isFinite(Number(value))) return 100;
  return Math.max(0, Math.min(100, Number(value)));
}

export function mixedVolume(prefs, type, base = 1) {
  return base * normalizeVolume(prefs.maxVolume) * normalizeVolume(prefs[channelKey[type]]) / 10000;
}
