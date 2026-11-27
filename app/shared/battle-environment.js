import { areaFor, METHOD_NAMES } from "./expeditions.js";
import { battlePhase, localHour } from "./time-of-day.js";
export const BATTLE_BIOME_LABELS = {
  water: "Water",
  underwater: "Underwater",
  building: "Indoors",
  cave: "Cave",
  sand: "Shore",
  rock: "Rocky terrain",
  "tall-grass": "Tall grass",
};
// Johto's places pick one of Heart & Soul's six backdrops (public/emerald/battle/johto/<biome>-<phase>.png).
const JOHTO_ROCK = /mt-silver|route-4[567]|cliff-edge/;
function johtoBiome(area, method) {
  const id = area.id.replace(/^johto-/, "");
  if (method === "surf" || method.endsWith("-rod")) return "water";
  if (/gym|league|tower/.test(id)) return "building";
  if (area.kind === "City / town") return "tall-grass";
  if (JOHTO_ROCK.test(id)) return "rock";
  if (area.art === "cave") return "cave";
  if (area.art === "coast") return "sand";
  return "tall-grass";
}
// `p` (the player) gives the light: Johto's backdrops follow the player's own clock. Friend battles never pass a place.
export function battleEnvironment(encounter, p) {
  const area = areaFor(encounter?.area),
    method = encounter?.method || area?.defaultMethod || "land";
  const id = area?.id || "",
    water = method === "surf" || method.endsWith("-rod");
  const indoor =
    /tower|mansion|plant|hideout|silph|gym|dojo|lab|museum|house|cottage|ss-anne|game-corner|department|underground/.test(
      id,
    );
  const biome = method === "dive" ? "underwater" : water
    ? "water"
    : indoor
      ? "building"
      : area?.art === "cave"
        ? "cave"
        : area?.art === "coast"
          ? "sand"
          : /route-(3|4|9|10|23)$/.test(id)
            ? "rock"
            : "tall-grass";
  const johto = area?.region === "johto" ? johtoBiome(area, method) : null;
  // Sinnoh: Platinum's own background for the place (water when surfing or fishing), lit by the player's clock.
  const sinnoh = area?.region === "sinnoh" ? (water ? "water" : area.battleBg || "plain") : null;
  const phase = () => battlePhase(localHour(Date.now(), p?.tzOffset));
  return {
    background: johto || biome,
    ...(sinnoh ? { theme: "sinnoh", backdrop: `sinnoh/${sinnoh}-${phase()}` } : {}),
    ...(johto ? { theme: "johto", backdrop: `johto/${johto}-${battlePhase(localHour(Date.now(), p?.tzOffset))}` } : {}),
    location: area?.name || "Wild encounter",
    method,
    methodName: METHOD_NAMES[method] || "Land / interior",
    label: BATTLE_BIOME_LABELS[johto || biome],
  };
}
