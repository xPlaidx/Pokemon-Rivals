// "Play animations even when Reduce Motion is on". The device's Reduce Motion setting is the default; the player can
// opt out of it for this game. JavaScript asks matchMedia, and the style sheets' reduce-motion rules are scoped (at build
// time, see vite.config.js) to apply only while <html data-motion> is not "full".
const KEY = "rivals.motion";
let full = false;
try {
  full = localStorage.getItem(KEY) === "full";
} catch {}
const mark = () => {
  try {
    document.documentElement.dataset.motion = full ? "full" : "device";
  } catch {}
};
mark();
// Refreshed Motion always honors the real device setting, even when the
// legacy Classic animation override is enabled.
const nativeMatchMedia = typeof window === "undefined" ? undefined : window.matchMedia?.bind(window);
export const deviceMotionPreference = () => nativeMatchMedia?.("(prefers-reduced-motion: reduce)");
if (typeof window !== "undefined" && typeof window.matchMedia === "function" && !window.__rivalsMotionPatched) {
  window.__rivalsMotionPatched = true;
  const original = nativeMatchMedia;
  window.matchMedia = (query) => {
    const list = original(query);
    if (!full || !/prefers-reduced-motion/.test(query)) return list;
    const reduce = /reduce/.test(query) && !/no-preference/.test(query);
    return new Proxy(list, {
      get(target, key) {
        if (key === "matches") return !reduce;
        const value = target[key];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
}
export const motionFull = () => full;
export function setMotionFull(value) {
  full = !!value;
  try {
    localStorage.setItem(KEY, full ? "full" : "device");
  } catch {}
  mark();
}
