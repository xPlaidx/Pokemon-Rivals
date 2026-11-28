import platinumItems from "./platinum-item-icons.json" with { type: "json" };
import { battlePhase } from "../shared/time-of-day.js";

const items = new Set(platinumItems);
export function visualItemUrl(file, fallback, style, fallbackFile = file) {
  const base = import.meta.env?.BASE_URL ?? "/";
  return style === "gen4" && items.has(file)
    ? `${base}platinum/items/${file}.png`
    : `${base}emerald/${fallback}/${fallbackFile}.png`;
}

// A region's original scenery stays in automatic mode; explicit overrides use matching HUD and available scenery.
export function visualEnvironment(env = {}, preference = "region", hour = new Date().getHours()) {
  if (preference !== "gen3" && preference !== "gen4") return env;
  const background = env.background || "tall-grass";
  if (preference === "gen3") return { ...env, theme: null, backdrop: background };
  if (env.theme === "sinnoh" && env.backdrop) return env;
  const terrain = { water: "water", underwater: "water", cave: "cave", rock: "mountain", sand: "plain", building: "indoors", "tall-grass": "plain" }[background] || "plain";
  return { ...env, theme: "sinnoh", backdrop: `sinnoh/${terrain}-${battlePhase(hour)}` };
}
