// Keep the saved opt-in for celebrations only. Menus and battles always see
// the device preference, including changes made while the app is open.
const KEY = "rivals.motion";
let full = false;
try {
  full = localStorage.getItem(KEY) === "full";
} catch {}
const mark = () => {
  try {
    document.documentElement.dataset.celebrations = full ? "full" : "device";
  } catch {}
};
mark();
export const deviceMotionPreference = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
export const motionFull = () => full;
export function setMotionFull(value) {
  full = !!value;
  try {
    localStorage.setItem(KEY, full ? "full" : "device");
  } catch {}
  mark();
}
