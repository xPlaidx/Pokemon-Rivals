// Walking helps eggs hatch (shared/egg-steps.js). The iPhone app counts steps through a small native bridge; this
// file asks it for the steps walked since the last time and hands them to the game. Off until the player turns it on.
const ON_KEY = "rivals.steps.on";
const syncKey = (id) => `rivals.steps.sync:${id || "trainer"}`;
const MIN_WINDOW_MS = 60000;
const MAX_WINDOW_MS = 2.9 * 24 * 3600000; // the game accepts up to three days at a time

export function stepsBridge() {
  const bridge = typeof window !== "undefined" ? window.webkit?.messageHandlers?.rivalsSteps : null;
  if (!bridge) return null;
  const call = (action, args = {}) => bridge.postMessage({ action, ...args });
  return {
    status: () => call("status"),
    healthAccess: () => call("healthAccess"),
    // Steps in Apple Health between two times (the phone, a watch and wearables, merged), and the phone's own counter.
    health: (from, to) => call("health", { from, to }),
    query: (from, to) => call("query", { from, to }),
  };
}
export const stepsAvailable = () => !!stepsBridge();
// The player is asked once, after an update, whether to count steps; Settings can turn it on or off again.
const ASKED_KEY = "rivals.steps.asked";
export const stepsAsked = () => {
  try { return localStorage.getItem(ASKED_KEY) === "1" || localStorage.getItem(ON_KEY) === "1"; } catch { return true; }
};
export const markStepsAsked = () => {
  try { localStorage.setItem(ASKED_KEY, "1"); } catch {}
};
export const stepsEnabled = () => {
  try { return localStorage.getItem(ON_KEY) === "1"; } catch { return false; }
};
// What has been counted so far: when the last sync was, which local day, and how many of that day's Health steps were already
// handed over. Health totals are used (not windows of time) because a wearable can sync hours late with steps stamped earlier.
const readState = (id) => {
  try {
    const state = JSON.parse(localStorage.getItem(syncKey(id)));
    // The first beta stored a plain time; start fresh from now rather than guess what it counted.
    return state && typeof state === "object" ? state : null;
  } catch { return null; }
};
const writeState = (id, state) => { try { localStorage.setItem(syncKey(id), JSON.stringify(state)); } catch {} };
const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const healthSteps = async (bridge, from, to) => {
  try { return (await bridge.health(from, to))?.steps ?? null; } catch { return null; }
};
const motionSteps = async (bridge, from, to) => {
  try { return (await bridge.query(from, to))?.steps || 0; } catch { return 0; }
};

// Turns step counting on: asks iOS for access to Health (and Motion & Fitness for the phone's own counter) and starts counting
// from now, so nothing walked before counts. Throws a readable message when it cannot.
export async function enableSteps(trainerId, now = Date.now()) {
  const bridge = stepsBridge();
  if (!bridge) throw Error("Step counting needs the iPhone app.");
  const status = await bridge.status();
  if (!status?.available) throw Error("This iPhone cannot count steps.");
  if (status.health) { try { await bridge.healthAccess(); } catch {} }
  let motionOk = false;
  if (status.motion) { try { await bridge.query(now - 60000, now); motionOk = true; } catch {} }
  const after = await bridge.status();
  if (!status.health && (!motionOk || after?.authorization === "denied" || after?.authorization === "restricted"))
    throw Error("Allow Motion & Fitness for Pokemon Rivals in the iPhone Settings app, then try again.");
  const today = await healthSteps(bridge, dayStart(now), now);
  writeState(trainerId, { at: now, day: dayKey(now), seen: today ?? 0 });
  try { localStorage.setItem(ON_KEY, "1"); } catch {}
}
export function disableSteps() {
  try { localStorage.removeItem(ON_KEY); } catch {}
}
// Sends the steps walked since the last sync. Returns the updated player, or null when nothing was sent.
export async function syncSteps({ trainerId, api, now = Date.now() }) {
  const bridge = stepsBridge();
  if (!bridge || !stepsEnabled() || !trainerId) return null;
  const state = readState(trainerId);
  const today = dayStart(now), day = dayKey(now);
  if (!state) {
    writeState(trainerId, { at: now, day, seen: (await healthSteps(bridge, today, now)) ?? 0 });
    return null;
  }
  if (now - state.at < MIN_WINDOW_MS) return null;
  const from = Math.max(state.at, now - MAX_WINDOW_MS);
  // The increase in Health's step total: for today, and for the end of an earlier day if midnight passed since last time.
  const total = await healthSteps(bridge, today, now);
  let healthDelta = 0;
  if (total != null) {
    healthDelta = Math.max(0, total - (state.day === day ? state.seen : 0));
    if (state.day !== day) {
      const before = await healthSteps(bridge, dayStart(state.at), today);
      healthDelta += Math.max(0, (before ?? 0) - state.seen);
    }
  }
  // If Health shows nothing (access not allowed, or no source), fall back to the phone's own counter for the same stretch. Both
  // measure the same walking, so the larger of the two is used, never the sum.
  const steps = Math.max(healthDelta, await motionSteps(bridge, from, now));
  let player = null;
  if (steps > 0) player = await api("eggs/steps", { steps, from, to: now });
  writeState(trainerId, { at: now, day, seen: total ?? (state.day === day ? state.seen : 0) + steps });
  return player;
}
