// Repels (Gen 3): while one is working, wild Pokémon weaker than the lead Pokémon don't appear. Here a
// Repel lasts a number of explores (Repel 10, Super Repel 20, Max Repel 25) instead of steps.
import { awayIds } from "./condition.js";
export function repelMinLevel(p) {
  if (!((p.repel?.left || 0) > 0)) return 0;
  const away = awayIds(p);
  const lead = (p.teamIds || []).map((id) => p.party.find((c) => c.id === id)).find((c) => c && !away.has(c.id));
  return lead?.level || 0;
}
// One explore used; returns true when the Repel just wore off.
export function spendRepel(p) {
  if (!((p.repel?.left || 0) > 0)) return false;
  p.repel.left--;
  if (p.repel.left > 0) return false;
  p.repel = null;
  return true;
}
