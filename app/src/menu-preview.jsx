import { useSyncExternalStore } from "react";

const key = "rivals.menuPreview.v1";
const change = "rivals:menu-preview";
let enabled = readSaved();
function readSaved() {
  try { return localStorage.getItem(key) === "1"; }
  catch { return false; }
}
function subscribe(notify) {
  function storage(event) {
    if (event.key === key || event.key === null) {
      enabled = readSaved();
      notify();
    }
  }
  window.addEventListener(change, notify);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(change, notify);
    window.removeEventListener("storage", storage);
  };
}
export function setMenuPreview(value) {
  enabled = !!value;
  try { localStorage.setItem(key, enabled ? "1" : "0"); } catch {}
  window.dispatchEvent(new Event(change));
}
// Beta no longer offers the legacy layouts. Keep Main's saved choice untouched.
export const requiresNewMenus = (channel) => channel === "beta";
export function useMenuPreview(channel) {
  const saved = useSyncExternalStore(subscribe, () => enabled, () => false);
  return requiresNewMenus(channel) || saved;
}
