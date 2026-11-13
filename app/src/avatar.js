// The player's trainer picture. Brendan (Emerald) is the original; Red and
// Leaf are the FireRed / LeafGreen (Gen 1 remake) trainers.
import { useEffect, useState } from "react";
const KEY = "rivals.avatar";
export const AVATARS = [
  { id: "brendan", name: "Brendan" },
  { id: "red", name: "Red" },
  { id: "leaf", name: "Leaf" },
];
export function getAvatar() {
  try {
    const v = localStorage.getItem(KEY);
    return AVATARS.some((a) => a.id === v) ? v : "brendan";
  } catch {
    return "brendan";
  }
}
export function setAvatar(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  window.dispatchEvent(new Event("rivals:avatar"));
}
export function useAvatar() {
  const [id, setId] = useState(getAvatar);
  useEffect(() => {
    const sync = () => setId(getAvatar());
    window.addEventListener("rivals:avatar", sync);
    return () => window.removeEventListener("rivals:avatar", sync);
  }, []);
  return id;
}
const base = () => `${import.meta.env.BASE_URL}emerald/`;
export const avatarPortrait = (id = getAvatar()) =>
  base() + (id === "brendan" ? "brendan-portrait.png" : `avatars/${id}-portrait.png`);
// 64x256 sheet: standing, wind-up, throw, follow-through.
export const avatarSendout = (id = getAvatar()) =>
  base() + (id === "brendan" ? "brendan-sendout.png" : `avatars/${id}-sendout.png`);
