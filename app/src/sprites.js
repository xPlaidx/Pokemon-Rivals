// Assets are bundled locally, including when copied into the Capacitor shell.
import gen4 from "./gen4-sprites.json" with { type: "json" };
import { formSpecies } from "../shared/forms.js";
export function spriteId(species) {
  return species
    .toLowerCase()
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/[^a-z0-9]/g, "");
}
// The name a Pokémon's pictures are filed under: its species, and Unown's letter ("Unown-B") when it has one.
// Takes anything with a `species` and an optional `form` (a collection entry, a battle view).
// With `art` it also carries the gender ("Pikachu-Female"), for the picture only: the Gen 4 art set has a female picture for
// some species (spriteKey falls back to the one picture everywhere else). Lookups by species (entry frames, cries) leave it off.
export const spriteName = (mon, art = false) => {
  const name = formSpecies(mon?.species, mon?.form);
  return art && mon?.gender === "F" ? `${name}-Female` : name;
};
const FEMALE = /-Female$/;
// Two art sets. Battles follow the region (Gen 1-3 style so far); elsewhere the player chooses in Settings.
// Whatever is asked for, a Pokémon without art in that set is shown with the set that has it.
const GEN4 = new Set(gen4.ids),
  ONLY_GEN4 = new Set(gen4.only),
  FEMALE_ART = new Set(gen4.female || []);
let visualRegion = "kanto";
export function setVisualRegion(region) {
  const next = region || "kanto";
  if (next !== visualRegion) {
    visualRegion = next;
    if (typeof window !== "undefined") window.dispatchEvent(new Event("rivals:visual-region"));
  }
}
export function visualStyle(preference, region = visualRegion) {
  if (preference === "gen3" || preference === "gen4") return preference;
  return region === "sinnoh" ? "gen4" : "gen3";
}
export function preferredSpriteStyle() {
  try {
    const prefs = JSON.parse(localStorage.getItem("rivals.game-preferences.v1")) || {};
    const saved = prefs.visualStyle ?? (prefs.battleSpriteStyle === "gen3" || prefs.battleSpriteStyle === "gen4" ? prefs.battleSpriteStyle : prefs.spriteStyle === "gen4" ? "gen4" : "region");
    return visualStyle(saved);
  } catch {
    return visualStyle("region");
  }
}
export function spriteStyleFor(species, style = "gen3") {
  const id = spriteId(species.replace(FEMALE, ""));
  if (ONLY_GEN4.has(id)) return "gen4";
  return style === "gen4" && GEN4.has(id) ? "gen4" : "gen3";
}
export function spriteVariant({ back = false, shiny = false, style = "gen3" } = {}) {
  return `${style}${back ? "-back" : ""}${shiny ? "-shiny" : ""}`;
}
// Battles follow the region they are fought in: the app sets this, and battle code asks for no style of its own.
let battleStyle = "gen3";
export const setBattleSpriteStyle = (style) => {
  battleStyle = style === "gen4" ? "gen4" : "gen3";
};
// The part of the 96 px picture that holds the art: Gen 4's frame is 80 px, Gen 3's 64 px.
export const battleFrame = (key) => (key.startsWith("gen4") ? [8, 8, 80, 80] : [16, 16, 64, 64]);
export function spriteKey(species, options = {}) {
  const name = species.replace(FEMALE, ""),
    style = spriteStyleFor(name, options.style ?? battleStyle),
    id = spriteId(name),
    female = FEMALE.test(species) && style === "gen4" && FEMALE_ART.has(id);
  return `${spriteVariant({ ...options, style })}/${id}${female ? "female" : ""}`;
}
export function spriteUrl(species, options = {}) {
  return `${import.meta.env.BASE_URL}sprites/${spriteKey(species, options)}.png`;
}
