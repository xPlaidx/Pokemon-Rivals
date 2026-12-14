import { useSyncExternalStore } from "react";
import { readUpdateChannel } from "./app-update";
import { deviceMotionPreference } from "./motion";

export const REFRESHED_MOTION_KEY = "rivals.refreshed-motion.v1";
const MOTION_EVENT = "rivals:refreshed-motion";
const device = deviceMotionPreference();

export function refreshedMotionOptIn() {
  if (readUpdateChannel() !== "beta") return false;
  // An unset preference adopts the new default. Preserve an explicit Classic
  // choice on upgrade; only the user can change that saved preference.
  try { return localStorage.getItem(REFRESHED_MOTION_KEY) !== "0"; }
  catch { return true; }
}
export function refreshedMotion() {
  return refreshedMotionOptIn() && device?.matches === false;
}
export function refreshedMotionReduced() {
  return refreshedMotionOptIn() && device?.matches === true;
}
export function syncRefreshedMotion() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (refreshedMotion()) root.dataset.rivalsMotion = "refreshed";
  else if (refreshedMotionReduced()) root.dataset.rivalsMotion = "reduced";
  else delete root.dataset.rivalsMotion;
  window.dispatchEvent(new Event(MOTION_EVENT));
}
export function setRefreshedMotion(value) {
  try { localStorage.setItem(REFRESHED_MOTION_KEY, value ? "1" : "0"); }
  catch { return false; }
  syncRefreshedMotion();
  return true;
}
export function subscribeToRefreshedMotion(update) {
  window.addEventListener(MOTION_EVENT, update);
  return () => window.removeEventListener(MOTION_EVENT, update);
}
export function useRefreshedMotion() {
  return useSyncExternalStore(subscribeToRefreshedMotion, refreshedMotion, () => false);
}
export function useRefreshedMotionOptIn() {
  return useSyncExternalStore(subscribeToRefreshedMotion, refreshedMotionOptIn, () => false);
}
if (typeof window !== "undefined") {
  device?.addEventListener("change", syncRefreshedMotion);
  window.addEventListener("storage", syncRefreshedMotion);
  syncRefreshedMotion();
}
