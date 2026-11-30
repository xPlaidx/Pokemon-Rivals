import { spriteId } from "./sprites";
import { gamePreferences, masterVolume } from "./game-preferences";
let context,
  enabled = true,
  generation = 0,
  musicSource = null,
  wantedMusic = null,
  musicStarting = false,
  pendingCry = null,
  cryStarting = false,
  crySource = null;
let nativeSequence = 0;
const EXIT_FADE_SECONDS = 0.2;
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
  for (const s of [...sources, ...fadingSources]) {
    try {
      s.stop();
    } catch {}
  }
  sources.clear();
  fadingSources.clear();
  musicSource = null;
}
export function stopBattleAudio() {
  wantedMusic = null;
  pendingCry = null;
  generation++;
  musicStarting = false;
  for (const source of [...sources]) {
    if (source.fadeOut) {
      source.fadeOut(EXIT_FADE_SECONDS);
      fadingSources.add(source);
      setTimeout(
        () => fadingSources.delete(source),
        EXIT_FADE_SECONDS * 1000 + 50,
      );
    } else {
      try {
        source.stop();
      } catch {}
    }
    sources.delete(source);
  }
  musicSource = null;
}
function unlock() {
  if (!enabled) return;
  if (nativeAudio()) {
    startMusic();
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
  window.addEventListener("rivals:audio-resume", resumeNative);
  document.addEventListener("visibilitychange", visibility);
  for (const e of ["pointerdown", "touchend", "click", "keydown"])
    document.addEventListener(e, unlock, true);
  return () => {
    window.removeEventListener("rivals:audio-resume", resumeNative);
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
  } = {},
) {
  if (!enabled || document.hidden) return;
  volume *= masterVolume();
  if (volume <= 0) return;
  const bridge = nativeAudio();
  const soundtrack = type === "music" || type === "fanfare";
  if (!bridge && (!context || context.state !== "running")) return;
  const token = generation;
  try {
    if (bridge) {
      const id = `sound-${++nativeSequence}`;
      const result = await bridge.postMessage({
        action: "play",
        id,
        path,
        volume,
        loop,
        loopStart,
        loopEnd: loopEnd || undefined,
      });
      const source = {
        stop: () => bridge.postMessage({ action: "stop", id }).catch(() => {}),
        ...(soundtrack && {
          fadeOut: (duration) =>
            bridge
              .postMessage({ action: "fade", id, duration })
              .catch(() => {}),
        }),
      };
      if (token !== generation || !enabled || document.hidden) {
        source.stop();
        return;
      }
      if (!result?.ok) throw Error("iOS playback did not start");
      sources.add(source);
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
          },
        }),
      );
      return source;
    }
    const b = await buffer(path);
    if (
      token !== generation ||
      !enabled ||
      document.hidden ||
      context.state !== "running"
    )
      return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = b;
    source.loop = loop;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd || b.duration;
    gain.gain.value = volume;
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
    source.start();
    window.dispatchEvent(
      new CustomEvent("rivals:audio", { detail: { type, path } }),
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
      loop: true,
      loopStart: meta?.loopStart || 0,
      loopEnd: meta?.loopEnd || 0,
      type: "music",
    });
    if (token === generation) musicSource = source;
  } catch (e) {
    manifestPromise = null;
    console.warn("Battle music unavailable:", e.message);
  } finally {
    if (token === generation) musicStarting = false;
  }
}
export function setBattleMusic(kind) {
  const name =
    kind === "victory"
      ? "mus_victory_wild"
      : kind === "trainer"
        ? "mus_vs_trainer"
        : kind
          ? "mus_vs_wild"
          : null;
  if (wantedMusic !== name) {
    stopSources();
    wantedMusic = name;
  }
  unlock();
  startMusic();
}
export function playBattleEffect(name = "se_effective") {
  unlock();
  return play(`battle/${name}.wav`, { volume: 0.65 });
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
