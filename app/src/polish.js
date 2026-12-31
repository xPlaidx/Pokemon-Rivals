import { motionFull } from "./motion";
import { gamePreferences, audioVolume } from "./game-preferences";
// Shared "premium feel" layer: interface sounds (synthesised, no assets),
// haptic patterns and the celebrate() event that drives confetti.
import { haptic, hapticLevel } from "./haptics";

const SOUND_KEY = "rivals.uiSounds";
let soundsOn = true;
try {
  soundsOn = localStorage.getItem(SOUND_KEY) !== "off" && !gamePreferences().muteByDefault;
} catch {}
export const uiSoundsEnabled = () => soundsOn;
export function setUiSoundsEnabled(value) {
  soundsOn = !!value;
  try {
    localStorage.setItem(SOUND_KEY, value ? "on" : "off");
  } catch {}
  if (value) sound("success");
}

const reduced = () => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

// ── Interface sounds ─────────────────────────────────────────────────────────
let ctx;
function audio() {
  if (!soundsOn || audioVolume("interface") === 0) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx ||= new AC({ latencyHint: "interactive" });
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}
// One soft note: a sine/triangle with a quick attack and exponential tail.
function note(c, freq, start, length, { type = "sine", gain = 0.05 } = {}) {
  const osc = c.createOscillator(),
    amp = c.createGain(),
    t = c.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, audioVolume("interface", gain)), t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.03);
}
// A short burst of filtered noise: a knock, a crack, the hiss of a shell breaking.
function noise(c, start, length, { gain = 0.05, freq = 2000, q = 1, type = "bandpass", sweepTo = null } = {}) {
  const t = c.currentTime + start,
    frames = Math.max(1, Math.floor(c.sampleRate * length)),
    buf = c.createBuffer(1, frames, c.sampleRate),
    data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(),
    filter = c.createBiquadFilter(),
    amp = c.createGain();
  src.buffer = buf;
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + length);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, audioVolume("interface", gain)), t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(amp).connect(c.destination);
  src.start(t);
  src.stop(t + length + 0.02);
}
// One tone that slides in pitch (a thump, a knock).
function slide(c, start, from, to, length, { type = "sine", gain = 0.05 } = {}) {
  const osc = c.createOscillator(),
    amp = c.createGain(),
    t = c.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, audioVolume("interface", gain)), t + 0.007);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.02);
  osc.connect(amp).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}
const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G4: 392, C4: 261.63 };
const SOUNDS = {
  tick: (c) => note(c, 1700, 0, 0.035, { gain: 0.022 }),
  tab: (c) => {
    note(c, 880, 0, 0.06, { gain: 0.03 });
    note(c, 1175, 0.035, 0.07, { gain: 0.026 });
  },
  success: (c) => {
    note(c, N.E5, 0, 0.14);
    note(c, N.G5, 0.09, 0.22);
  },
  reward: (c) => {
    [N.C5, N.E5, N.G5].forEach((f, i) => note(c, f, i * 0.08, 0.26, { type: "triangle", gain: 0.045 }));
  },
  levelup: (c) => {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => note(c, f, i * 0.085, 0.3, { type: "triangle", gain: 0.05 }));
  },
  badge: (c) => {
    [N.G4, N.C5, N.E5, N.G5].forEach((f, i) => note(c, f, i * 0.11, 0.5, { type: "triangle", gain: 0.05 }));
    note(c, N.C6, 0.5, 0.9, { type: "sine", gain: 0.05 });
    note(c, N.E6, 0.5, 0.9, { type: "sine", gain: 0.03 });
  },
  catch: (c) => {
    [N.G5, N.C6, N.E6, N.G5, N.C6].forEach((f, i) => note(c, f, i * 0.07, 0.22, { gain: 0.04 }));
  },
  shiny: (c) => {
    [N.C6, N.E6, N.C6, N.E6, N.G5, N.C6, N.E6].forEach((f, i) => note(c, f, i * 0.06, 0.25, { gain: 0.04 }));
  },
  error: (c) => {
    note(c, 220, 0, 0.12, { type: "triangle", gain: 0.04 });
    note(c, 165, 0.1, 0.18, { type: "triangle", gain: 0.04 });
  },
  // Shop: a coin chime for buying, a lighter falling pair for selling, a bell for walking in.
  coin: (c) => {
    note(c, 1568, 0, 0.09, { type: "triangle", gain: 0.04 });
    note(c, 2093, 0.07, 0.22, { type: "triangle", gain: 0.04 });
    noise(c, 0, 0.03, { gain: 0.02, freq: 6000, q: 2 });
  },
  sell: (c) => {
    note(c, 1760, 0, 0.08, { type: "triangle", gain: 0.035 });
    note(c, 1319, 0.07, 0.16, { type: "triangle", gain: 0.035 });
  },
  shopopen: (c) => {
    note(c, 1319, 0, 0.3, { gain: 0.03 });
    note(c, 1760, 0.12, 0.4, { gain: 0.026 });
  },
  // Bag: a soft rustle of canvas and a small clasp when you open it, a tap when you pick an item.
  bagopen: (c) => {
    noise(c, 0, 0.16, { gain: 0.03, freq: 1400, q: 0.7, sweepTo: 3200 });
    noise(c, 0.14, 0.05, { gain: 0.035, freq: 900, q: 2 });
  },
  itempick: (c) => {
    note(c, 660, 0, 0.05, { gain: 0.03 });
    noise(c, 0, 0.04, { gain: 0.02, freq: 1800, q: 1.5 });
  },
  refresh: (c) => {
    note(c, 700, 0, 0.08, { gain: 0.03 });
    note(c, 1050, 0.07, 0.12, { gain: 0.03 });
  },
  swoosh: (c) => {
    const osc = c.createOscillator(),
      amp = c.createGain(),
      t = c.currentTime;
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(1100, t + 0.28);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.02, t + 0.06);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(amp).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  },
};
export function sound(name) {
  const c = audio();
  if (!c) return;
  try {
    SOUNDS[name]?.(c);
  } catch {}
}
// A rising run of blips that follows the experience bar filling.
export function expFillSound(ms = 860) {
  const c = audio();
  if (!c || reduced()) return;
  const steps = Math.max(4, Math.round(ms / 70));
  for (let i = 0; i < steps; i++)
    note(c, 520 + (i / steps) * 520, (i * ms) / steps / 1000, 0.05, { gain: 0.02 });
}

// ── Haptic patterns (sequenced impacts; the native side stays unchanged) ─────
const PATTERNS = {
  tab: [[0, "light"]],
  success: [[0, "light"], [90, "medium"]],
  reward: [[0, "light"], [80, "light"], [160, "medium"]],
  levelup: [[0, "medium"], [90, "medium"], [190, "strong"]],
  badge: [[0, "strong"], [120, "medium"], [240, "medium"], [380, "strong"]],
  catch: [[0, "light"], [70, "light"], [140, "light"], [260, "strong"]],
  shiny: [[0, "light"], [60, "medium"], [120, "light"], [180, "medium"], [300, "strong"]],
  error: [[0, "strong"], [110, "medium"]],
  ballshake: [[0, "medium"]],
  eggtap: [[0, "light"]],
  eggtapstrong: [[0, "medium"]],
  eggcrack: [[0, "medium"], [55, "light"]],
  hatchburst: [[0, "strong"], [70, "medium"], [150, "light"], [260, "medium"]],
  hatchcommon: [[0, "light"], [90, "medium"]],
  hatchuncommon: [[0, "light"], [80, "light"], [170, "medium"]],
  hatchrare: [[0, "medium"], [90, "medium"], [190, "strong"]],
  hatchlegendary: [[0, "strong"], [110, "medium"], [230, "medium"], [380, "strong"]],
  refresh: [[0, "light"], [70, "medium"]],
  coin: [[0, "light"], [70, "medium"]],
  sell: [[0, "light"], [70, "light"]],
  swoosh: [[0, "medium"], [160, "light"]],
  // A friend request, challenge, message or trade arriving: the system's "notification" feel (a firm tap, then a lighter one).
  friend: [[0, "medium"], [120, "light"]],
};
export function hapticPattern(name) {
  if (hapticLevel() === "off") return;
  for (const [delay, strength] of PATTERNS[name] || []) {
    if (delay) setTimeout(() => haptic(strength), delay);
    else haptic(strength);
  }
}

// ── Celebrations ─────────────────────────────────────────────────────────────
// celebrate("badge") plays the matching sound + haptic pattern and asks the
// <Celebration/> overlay for confetti. Every call is safe to make anywhere.
// Confetti is kept for catches and major achievements; ordinary level-ups and
// rewards still play their sound and haptic but no confetti.
const CONFETTI = { reward: 0, success: 0, levelup: 0, badge: 120, catch: 64, shiny: 60, evolve: 90, major: 100 };
// `anchor` (optional): a function returning the element the burst should come from, so the confetti starts at it
// (read after `delay` ms, once a popup has finished appearing). Without it the burst starts mid-screen.
export function celebrate(kind = "reward", anchor = null, delay = 0) {
  sound(SOUNDS[kind] ? kind : "reward");
  hapticPattern(PATTERNS[kind] ? kind : "reward");
  const count = CONFETTI[kind] ?? 0;
  if (!count || (reduced() && !motionFull())) return;
  const fire = () => {
    const r = anchor?.()?.getBoundingClientRect?.();
    const at = r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : {};
    window.dispatchEvent(new CustomEvent("rivals:celebrate", { detail: { kind, count, ...at } }));
  };
  if (delay > 0) setTimeout(fire, delay);
  else fire();
}

// Sound and haptic together, with no confetti (for places that already draw their own celebration).
export function cue(kind = "reward") {
  sound(kind);
  hapticPattern(kind);
}

// ── Hatching sounds ──────────────────────────────────────────────────────────
// Only the egg's own movement makes noise: a knock each time it rocks (louder the harder it rocks), a crack each time
// a crack opens, and the burst as the shell breaks. They are made fresh each time (a little different every knock).
const jitter = (n, spread) => n * (1 - spread + Math.random() * spread * 2);
export function playEggKnock(intensity = 0.6) {
  const c = audio();
  if (!c) return;
  try {
    const i = Math.max(0.25, Math.min(1, intensity));
    slide(c, 0, jitter(118, 0.08), 62, 0.1, { gain: 0.085 * i }); // the thump of the shell on the sand
    slide(c, 0, jitter(400, 0.1), 235, 0.06, { type: "triangle", gain: 0.04 * i }); // the hollow knock
    noise(c, 0.004, 0.06, { gain: 0.03 * i, freq: jitter(1400, 0.15), q: 2.2 }); // a small rattle
    noise(c, 0, 0.012, { gain: 0.035 * i, freq: 4200, type: "highpass" }); // the click
  } catch {}
}
export function playEggCrack(stage = 1) {
  const c = audio();
  if (!c) return;
  try {
    noise(c, 0, 0.03, { gain: 0.08, freq: 3500, type: "highpass" });
    for (let k = 0; k < 5; k++) noise(c, 0.02 + Math.random() * 0.14, 0.02, { gain: 0.025 + Math.random() * 0.02, freq: 1800 + Math.random() * 2600, q: 1.5 });
    slide(c, 0, 150, 80, 0.12, { gain: 0.035 + stage * 0.012 });
  } catch {}
}
export function playHatchBurst(tier = "common") {
  const c = audio();
  if (!c) return;
  try {
    slide(c, 0, 100, 38, 0.4, { gain: 0.11 }); // the boom of the shell giving way
    noise(c, 0, 0.35, { gain: 0.08, freq: 1300, q: 0.8, sweepTo: 380 }); // the crunch
    noise(c, 0, 0.25, { gain: 0.05, freq: 2200, type: "highpass", sweepTo: 6500 }); // the shatter
    for (let k = 0; k < 10; k++) noise(c, 0.12 + k * 0.065 + Math.random() * 0.03, 0.02, { gain: 0.022 * (1 - k / 14), freq: 2000 + Math.random() * 4000, q: 2 }); // pieces landing
    // A shimmer that grows with the rarity, played while the pieces are still flying.
    const shimmer = { common: [], uncommon: [N.G5, N.C6], rare: [N.E5, N.G5, N.C6, N.E6], legendary: [N.C5, N.E5, N.G5, N.C6, N.E6, N.G5] }[tier] || [];
    shimmer.forEach((f, k) => note(c, f, 0.08 + k * 0.07, 0.45, { gain: 0.03 }));
  } catch {}
}
