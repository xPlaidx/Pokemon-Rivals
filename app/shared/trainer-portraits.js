import { regionOpen } from "./region-content.js";
export const ALL_AVATARS = [
  { id: "red", name: "Red", region: "kanto" },
  { id: "leaf", name: "Leaf", region: "kanto" },
  { id: "ethan", name: "Ethan", region: "johto" },
  { id: "lyra", name: "Lyra", region: "johto" },
  { id: "brendan", name: "Brendan", region: "hoenn" },
  { id: "may", name: "May", region: "hoenn" },
  { id: "lucas", name: "Lucas", region: "sinnoh" },
  { id: "dawn", name: "Dawn", region: "sinnoh" },
];
export const avatarRegion = (id) => ALL_AVATARS.find((a) => a.id === id)?.region;
export const avatarAvailable = (p, id) => !!avatarRegion(id) && regionOpen(p, avatarRegion(id));
