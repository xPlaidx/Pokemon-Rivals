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
  return { status: () => call("status"), query: (from, to) => call("query", { from, to }) };
}
export const stepsAvailable = () => !!stepsBridge();
export const stepsEnabled = () => {
  try { return localStorage.getItem(ON_KEY) === "1"; } catch { return false; }
};
const remember = (id, ms) => { try { localStorage.setItem(syncKey(id), String(ms)); } catch {} };

// Turns step counting on: asks iOS for Motion & Fitness access (the first count triggers its prompt) and starts counting
// from now, so nothing walked before counts. Throws a readable message when it cannot.
export async function enableSteps(trainerId, now = Date.now()) {
  const bridge = stepsBridge();
  if (!bridge) throw Error("Step counting needs the iPhone app.");
  const status = await bridge.status();
  if (!status?.available) throw Error("This iPhone cannot count steps.");
  try {
    await bridge.query(now - 60000, now);
  } catch {
    throw Error("Allow Motion & Fitness for Pokemon Rivals in the iPhone Settings app, then try again.");
  }
  const after = await bridge.status();
  if (after?.authorization === "denied" || after?.authorization === "restricted")
    throw Error("Motion & Fitness is off for Pokemon Rivals. Turn it on in the iPhone Settings app.");
  remember(trainerId, now);
  try { localStorage.setItem(ON_KEY, "1"); } catch {}
}
export function disableSteps() {
  try { localStorage.removeItem(ON_KEY); } catch {}
}
// Sends the steps walked since the last sync. Returns the updated player, or null when nothing was sent.
export async function syncSteps({ trainerId, api, now = Date.now() }) {
  const bridge = stepsBridge();
  if (!bridge || !stepsEnabled() || !trainerId) return null;
  const last = Number(localStorage.getItem(syncKey(trainerId)));
  if (!Number.isFinite(last) || !last) { remember(trainerId, now); return null; }
  const from = Math.max(last, now - MAX_WINDOW_MS);
  if (now - from < MIN_WINDOW_MS) return null;
  const { steps } = await bridge.query(from, now);
  if (!steps) { remember(trainerId, now); return null; }
  const player = await api("eggs/steps", { steps, from, to: now });
  remember(trainerId, now);
  return player;
}
