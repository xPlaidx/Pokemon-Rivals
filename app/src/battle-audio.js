import { spriteId } from "./sprites";
import { gamePreferences, audioVolume } from "./game-preferences";
import { CHAMPION_BEAT, CHAMPION_STEM, CHAMPION_STEM_BEATS, championStemStart } from "./champion-music-cue";
let context,
  enabled = true,
  generation = 0,
  musicSource = null,
  wantedMusic = null,
  musicStarting = false,
  championStem = null,
  championStemStarting = false,
  wantedChampionStem = null,
  pendingCry = null,
  cryStarting = false,
  crySource = null;
let nativeSequence = 0;
const EXIT_FADE_SECONDS = 0.2;
const GYM_STEM = "battle/mus_gym_final_pulse.wav";
const LOW_HP = "battle/mus_low_hp_pulse.wav";
const AMBIENCE = new Set(["rain", "surf", "cave"]);
const regionSongs = new Set(["kanto", "johto", "hoenn", "sinnoh"]);
let region = "kanto";
const layers = {
  ambience: { key: null, source: null, token: 0, loading: false },
  "low-hp": { key: null, source: null, token: 0, loading: false },
};
const TRAINER_THEME = "mus_vs_trainer";
const nativeAudio = () => window.webkit?.messageHandlers?.rivalsAudio;
const buffers = new Map(),
  sources = new Set(),
  fadingSources = new Set();
try {
  enabled =
    localStorage.getItem("rivals.battleAudio") !== "off" &&
    !gamePreferences().muteByDefault;
} catch {}
export const battleAudioEnabled = () => enabled;
export function setBattleAudioEnabled(value) {
  enabled = value;
  try {
    localStorage.setItem("rivals.battleAudio", value ? "on" : "off");
  } catch {}
  if (!value) stopSources();
  else {
    unlock();
    playBattleEffect("se_ball_open");
  }
}
function stopSources() {
  nativeAudio()
    ?.postMessage({ action: "stopAll" })
    ?.catch?.(() => {});
  generation++;
  musicStarting = false;
  championStemStarting = false;
  championStem = null;
  for (const s of [...sources, ...fadingSources]) {
    try {
      s.stop();
    } catch {}
  }
  sources.clear();
  fadingSources.clear();
  musicSource = null;
  for (const layer of Object.values(layers)) {
    layer.token++; layer.source = null; layer.loading = false;
  }
}
function release(source, duration = EXIT_FADE_SECONDS) {
  sources.delete(source);
  try {
    if (!source.fadeOut) { source.stop(); return; }
    source.fadeOut(duration);
    fadingSources.add(source);
    setTimeout(() => fadingSources.delete(source), duration * 1000 + 50);
  } catch {}
}
function releaseBattleSources() {
  generation++;
  musicStarting = false;
  championStemStarting = false;
  championStem = null;
  for (const source of [...sources]) {
    if (source.bus !== "ambience" && source.bus !== "low-hp") release(source);
  }
  musicSource = null;
}
export function stopBattleAudio() {
  wantedMusic = null;
  wantedChampionStem = null;
  pendingCry = null;
  setLowHpMusic(false);
  releaseBattleSources();
}
function setLayer(type, key) {
  const layer = layers[type];
  if (layer.key !== key) {
    layer.token++;
    if (layer.source) release(layer.source);
    layer.key = key;
    layer.source = null;
    layer.loading = false;
  }
  if (key) unlock();
}
export function setRouteAmbience(sound) {
  setLayer("ambience", AMBIENCE.has(sound) && gamePreferences().routeAmbience ? sound : null);
}
export function setLowHpMusic(low) {
  setLayer("low-hp", low && gamePreferences().lowHpMusic ? "low" : null);
}
export function setBattleAudioRegion(value) {
  region = regionSongs.has(value) ? value : "kanto";
}
function startLayers() {
  for (const [type, layer] of Object.entries(layers)) {
    if (!layer.key || layer.source || layer.loading || !enabled || document.hidden ||
        (!nativeAudio() && context?.state !== "running")) continue;
    const token = layer.token;
    layer.loading = true;
    const path = type === "ambience" ? `battle/ambience_${layer.key}.wav` : LOW_HP;
    const stillWanted = () => layer.token === token;
    play(path, {
      volume: type === "ambience" ? .26 : .35, loop: true, type, fadeIn: .18, stillWanted,
    }).then(source => {
      if (!stillWanted()) { if (source) release(source); return; }
      layer.source = source || null;
    }).finally(() => {
      if (stillWanted()) layer.loading = false;
    });
  }
}
function unlock() {
  if (!enabled) return;
  if (nativeAudio()) {
    startMusic();
    startChampionStem();
    startLayers();
    if (pendingCry) {
      const species = pendingCry;
      pendingCry = null;
      playCry(species);
    }
    return;
  }
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ||= new Audio({ latencyHint: "interactive" });
    // Resume inside the actual tap/keyboard handler; await only before scheduling sources.
    const resumed =
      context.state === "running" ? Promise.resolve() : context.resume();
    resumed
      .then(() => {
        startMusic();
        startChampionStem();
        startLayers();
        if (pendingCry) {
          const s = pendingCry;
          pendingCry = null;
          playCry(s);
        }
      })
      .catch(() => {});
  } catch {}
}
export function installBattleAudio() {
  const visibility = () => {
    if (document.hidden) stopSources();
    else unlock();
  };
  const resumeNative = () => {
    stopSources();
    unlock();
  };
  const updateMix = () => {
    for (const source of sources) source.updateGain?.();
    if (!gamePreferences().routeAmbience) setRouteAmbience(null);
    if (!gamePreferences().lowHpMusic) setLowHpMusic(false);
  };
  window.addEventListener("rivals:preferences", updateMix);
  window.addEventListener("rivals:audio-resume", resumeNative);
  document.addEventListener("visibilitychange", visibility);
  for (const e of ["pointerdown", "touchend", "click", "keydown"])
    document.addEventListener(e, unlock, true);
  return () => {
    window.removeEventListener("rivals:audio-resume", resumeNative);
    window.removeEventListener("rivals:preferences", updateMix);
    setRouteAmbience(null);
    document.removeEventListener("visibilitychange", visibility);
    for (const e of ["pointerdown", "touchend", "click", "keydown"])
      document.removeEventListener(e, unlock, true);
    stopBattleAudio();
  };
}
async function buffer(path) {
  if (!buffers.has(path))
    buffers.set(
      path,
      fetch(`${import.meta.env.BASE_URL}emerald/audio/${path}`)
        .then((r) => {
          if (!r.ok) throw Error("Audio unavailable");
          return r.arrayBuffer();
        })
        .then((b) => context.decodeAudioData(b))
        .catch((e) => {
          buffers.delete(path);
          throw e;
        }),
    );
  return buffers.get(path);
}
async function play(
  path,
  {
    volume = 0.5,
    loop = false,
    loopStart = 0,
    loopEnd = 0,
    type = "effect",
    phaseSync,
    fadeIn = 0,
    stillWanted,
  } = {},
) {
  if (!enabled || document.hidden) return;
  const targetGain = () => audioVolume(type, volume);
  const tracksVolume = type !== "effect" && type !== "cry";
  // Muted loops keep their playhead, so turning up a bus does not restart a score.
  if (!tracksVolume && targetGain() <= 0) return;
  const valid = () => enabled && !document.hidden &&
    (stillWanted ? stillWanted() : token === generation);
  const bridge = nativeAudio();
  const soundtrack = tracksVolume;
  if (!bridge && (!context || context.state !== "running")) return;
  const token = generation;
  try {
    if (bridge) {
      const id = `sound-${++nativeSequence}`, initialGain = targetGain();
      const result = await bridge.postMessage({
        action: "play",
        id,
        path,
        volume: initialGain,
        fadeIn,
        loop,
        loopStart,
        loopEnd: loopEnd || undefined,
        ...(phaseSync && { phaseSync: {
          id: phaseSync.nativeId,
          beat: CHAMPION_BEAT,
          beats: CHAMPION_STEM_BEATS,
        } }),
      });
      const source = {
        nativeId: id,
        bus: type,
        updateGain: () => bridge.postMessage({ action: "volume", id, volume: targetGain() }).catch(() => {}),
        stop: () => bridge.postMessage({ action: "stop", id }).catch(() => {}),
        ...(soundtrack && {
          fadeOut: (duration) =>
            bridge
              .postMessage({ action: "fade", id, duration })
              .catch(() => {}),
        }),
      };
      if (!valid()) {
        source.stop();
        return;
      }
      if (!result?.ok) throw Error("iOS playback did not start");
      sources.add(source);
      if (initialGain !== targetGain()) source.updateGain();
      if (!loop)
        setTimeout(
          () => sources.delete(source),
          Math.ceil(result.duration * 1000) + 100,
        );
      window.dispatchEvent(
        new CustomEvent("rivals:audio", {
          detail: {
            type,
            path,
            backend: "native",
            outputVolume: result.outputVolume,
            gain: targetGain(),
            ...(phaseSync && { delay: result.delay, offset: result.offset }),
          },
        }),
      );
      return source;
    }
    const b = await buffer(path);
    if (!valid() || context.state !== "running")
      return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = b;
    source.loop = loop;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd || b.duration;
    const output = targetGain();
    gain.gain.value = output;
    source.bus = type;
    source.updateGain = () => {
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(targetGain(), now, .016);
    };
    if (soundtrack)
      source.fadeOut = (duration) => {
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + duration);
        source.stop(now + duration + 0.01);
        window.dispatchEvent(
          new CustomEvent("rivals:audio", {
            detail: { type: "fade", path, duration },
          }),
        );
      };
    source.connect(gain);
    gain.connect(context.destination);
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    const now = context.currentTime;
    const phase = phaseSync ? championStemStart(now - phaseSync.startedAt) : { delay: 0, offset: 0 };
    const when = now + phase.delay;
    source.startedAt = when - phase.offset;
    if (phaseSync || fadeIn) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(output, when + (phaseSync ? .02 : fadeIn));
    }
    source.start(when, phase.offset);
    window.dispatchEvent(
      new CustomEvent("rivals:audio", { detail: { type, path, gain: output, ...(phaseSync && phase) } }),
    );
    return source;
  } catch (e) {
    console.warn("Battle audio unavailable:", path, e.message);
  }
}
export async function playCry(species) {
  if (!enabled || cryStarting) return;
  if (!nativeAudio() && (!context || context.state !== "running")) {
    pendingCry = species;
    unlock();
    return;
  }
  const id = spriteId(
    species.replace(/^Castform-(Sunny|Rainy|Snowy)$/, "Castform").replace(/^Unown-.+$/, "Unown"),
  );
  if (!id) return;
  cryStarting = true;
  try {
    if (sources.has(crySource)) {
      try {
        crySource.stop();
      } catch {}
      sources.delete(crySource);
    }
    crySource = await play(`cries/${id}.wav`, { volume: 0.65, type: "cry" });
    if (crySource)
      window.dispatchEvent(
        new CustomEvent("rivals:cry", { detail: { species: id } }),
      );
  } finally {
    cryStarting = false;
  }
}
let manifestPromise;
async function startMusic() {
  if (
    !wantedMusic ||
    musicSource ||
    musicStarting ||
    !enabled ||
    (!nativeAudio() && (!context || context.state !== "running")) ||
    document.hidden
  )
    return;
  const name = wantedMusic,
    token = generation;
  musicStarting = true;
  try {
    manifestPromise ||= fetch(
      `${import.meta.env.BASE_URL}emerald/audio/battle/manifest.json`,
    ).then((r) => {
      if (!r.ok) throw Error("Music unavailable");
      return r.json();
    });
    const manifest = await manifestPromise;
    const meta = manifest.assets.find((a) => a.song === name);
    if (token !== generation || wantedMusic !== name) return;
    const source = await play(`battle/${name}.wav`, {
      volume: 0.35,
      loop: !name.startsWith("mus_fanfare_"),
      fadeIn: name.startsWith("mus_fanfare_") ? .045 : .12,
      loopStart: meta?.loopStart || 0,
      loopEnd: meta?.loopEnd || 0,
      type: "music",
    });
    if (token === generation) {
      musicSource = source;
      startChampionStem();
    }
  } catch (e) {
    manifestPromise = null;
    console.warn("Battle music unavailable:", e.message);
  } finally {
    if (token === generation) musicStarting = false;
  }
}
async function startChampionStem() {
  if (!wantedChampionStem || wantedMusic !== TRAINER_THEME || !musicSource ||
      !enabled || document.hidden || championStem || championStemStarting) return;
  const token = generation, selected = wantedChampionStem;
  championStemStarting = true;
  try {
    const stem = await play(selected === "gym" ? GYM_STEM : CHAMPION_STEM, {
      volume: selected === "gym" ? 0.19 : 0.35,
      loop: true,
      type: "music-layer",
      phaseSync: musicSource,
    });
    if (token === generation) championStem = stem;
  } finally {
    if (token === generation) championStemStarting = false;
  }
}

export function startFinalMusic(cue) {
  if (wantedMusic !== TRAINER_THEME || !["champion", "gym"].includes(cue)) return;
  wantedChampionStem ||= cue;
  startChampionStem();
}
// Kept as an explicit Champion entry point for existing callers.
export const startChampionFinalMusic = () => startFinalMusic("champion");

export function setBattleMusic(kind, { championFinal = false, gymFinal = false, victoryKind } = {}) {
  const name = kind === "victory"
    ? (victoryKind === "champion" ? "mus_fanfare_champion"
        : victoryKind === "trainer" ? `mus_fanfare_${region}` : "mus_victory_wild")
    : kind === "trainer" ? TRAINER_THEME : kind ? "mus_vs_wild" : null;
  if (wantedMusic !== name) {
    wantedChampionStem = null;
    if (kind === "victory" || !kind) setLowHpMusic(false);
    releaseBattleSources();
    wantedMusic = name;
  }
  if ((championFinal || gymFinal) && name === TRAINER_THEME) wantedChampionStem = championFinal ? "champion" : "gym";
  unlock();
  startMusic();
}
export function playBattleEffect(name = "se_effective") {
  unlock();
  return play(`battle/${name}.wav`, { volume: 0.65 });
}
// The arenas call this only when the visible shiny sparkle starts, never while
// the encounter is loading or during an ordinary capture's confetti.
export function playShinyEntryChime() {
  unlock();
  return play("battle/se_shiny_entry.wav", { volume: 0.47 });
}
export function playMoveEffect(move, miss) {
  if (miss) return;
  const name = /ember|flame|fire/i.test(move)
    ? "se_m_ember"
    : /water|bubble|surf/i.test(move)
      ? "se_m_bubble"
      : /thunder|shock/i.test(move)
        ? "se_m_thunderbolt"
        : /absorb|leaf|seed/i.test(move)
          ? "se_m_absorb"
          : "se_effective";
  return playBattleEffect(name);
}
export function playCatchFanfare() {
  stopBattleAudio();
  return play("battle/mus_caught.wav", { volume: 0.45, type: "fanfare" });
}
