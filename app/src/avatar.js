// The player's trainer picture. Each region's trainers unlock with that region: Red and Leaf (FireRed /
// LeafGreen) for Kanto; Brendan (Emerald) stays hidden until Hoenn opens. Red is the default.
import { useSyncExternalStore } from "react";
import { ALL_AVATARS } from "../shared/trainer-portraits.js";
export { ALL_AVATARS } from "../shared/trainer-portraits.js";
const KEY = "rivals.avatar";
// Regions whose trainer pictures can be chosen. Only Kanto until another region is unlocked.
const OPEN_REGIONS = new Set(["kanto"]);
export const AVATARS = ALL_AVATARS.filter((a) => OPEN_REGIONS.has(a.region));
// A region's trainer pictures can be chosen once the player has opened that region (simulated accounts have them all).
let openRegions = new Set(["kanto"]);
export const setOpenAvatarRegions = (regions) => { openRegions = new Set(regions); };
export const openAvatars = () => ALL_AVATARS.filter((a) => openRegions.has(a.region));
export const DEFAULT_AVATAR = "red";
export function getAvatar() {
  try {
    const v = localStorage.getItem(KEY);
    return openAvatars().some((a) => a.id === v) ? v : DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}
export function setAvatar(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  window.dispatchEvent(new Event("rivals:avatar"));
}
const subscribeAvatar = (sync) => {
  window.addEventListener("rivals:avatar", sync);
  return () => window.removeEventListener("rivals:avatar", sync);
};
export function useAvatar() {
  // Recheck the saved choice after regional availability changes, including a cold launch.
  return useSyncExternalStore(subscribeAvatar, getAvatar, () => DEFAULT_AVATAR);
}
const base = () => `${import.meta.env.BASE_URL}emerald/`;
export const avatarPortrait = (id = getAvatar()) =>
  base() + (id === "brendan" ? "brendan-portrait.png" : `avatars/${id}-portrait.png`);
// 64x256 sheet: standing, wind-up, throw, follow-through.
export const avatarSendout = (id = getAvatar()) =>
  base() + (id === "brendan" ? "brendan-sendout.png" : `avatars/${id}-sendout.png`);
