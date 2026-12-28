import { trainerDef } from "../shared/trainers.js";
import { isChampionBattle, isFinalOpponentEntry } from "./champion-music-cue.js";

// Only ordinary NPC battles opt into these cues. No guesses from names or
// private friend roster data, and no timing change in the presentation itself.
export function finalOpponentCue(battle, laterEvents = []) {
  if (battle?.kind !== "trainer" || !isFinalOpponentEntry(battle, laterEvents)) return null;
  if (isChampionBattle(battle)) return "champion";
  return !battle.tournament && trainerDef(battle.trainer?.id)?.kind === "gym" ? "gym" : null;
}
export const victoryMusicKind = battle => isChampionBattle(battle) ? "champion"
  : battle?.kind === "wild" ? "wild" : "trainer";

export function activeInRedHp(battle) {
  if (!battle || battle.ended) return false;
  const ownSlot = battle.seats?.find(seat => seat.self);
  const mons = ownSlot ? [ownSlot.active] : battle.selfActive?.filter(Boolean) || [battle.self];
  return mons.some(mon => mon?.hp > 0 && mon?.maxhp > 0 && mon.hp / mon.maxhp <= .20);
}

export function routeAmbienceFor(area, method, activeWeather) {
  if (!area || !area.tables?.length || area.kind === "City / town") return null;
  if (area.art === "cave") return "cave";
  if (["heavy-rain", "thunderstorm", "rain"].includes(activeWeather ?? area.weather)) return "rain";
  if (area.art === "coast" || method === "surf" || method?.endsWith("-rod")) return "surf";
  return null;
}
