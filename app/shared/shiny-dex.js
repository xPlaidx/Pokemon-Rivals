// The Shiny Dex: one list per region, filled by owning a shiny of each species (see registerShinyDex).
// It unlocks with the first Shiny Charm, but shinies count from the start.
import { regionalDex } from "./region-progress.js";
import hoennDex from "./data/hoenn-dex.json" with { type: "json" };

export const SHINY_REGIONS = ["kanto", "johto", "hoenn", "sinnoh"];
// Hoenn's two event-only entries (Jirachi, Deoxys) remain optional for the *Shiny* Dex. The ordinary Pokédex charm requires all 202.
// Sinnoh's legendary and mythical entries are not required either.
const SINNOH_SPECIAL = new Set(["uxie", "mesprit", "azelf", "dialga", "palkia", "giratina", "heatran", "regigigas", "cresselia", "manaphy", "phione", "darkrai", "shaymin", "arceus"]);
export const shinyDexIds = (region) => (region === "sinnoh" ? regionalDex("sinnoh").filter((id) => !SINNOH_SPECIAL.has(id)) : region === "hoenn" ? regionalDex("hoenn").slice(0, hoennDex.fieldEntries) : regionalDex(region));
export const shinyCount = (p, region) => {
  const have = new Set(p?.pokedex?.shiny || []);
  return shinyDexIds(region).filter((id) => have.has(id)).length;
};
export const shinyDexComplete = (p, region) => shinyDexIds(region).length > 0 && shinyCount(p, region) >= shinyDexIds(region).length;
// Like Grand Champion, the Shiny Master stays the first three regions.
export const MASTER_REGIONS = ["kanto", "johto", "hoenn"];
export const shinyDexesDone = (p) => MASTER_REGIONS.filter((r) => shinyDexComplete(p, r)).length;
export const shinyDexUnlocked = (p) => (p?.items?.shinycharm || 0) > 0;
export const shinyTotal = (p) => new Set(p?.pokedex?.shiny || []).size;

// "Shiny Hunter" titles by how many different shiny species you own in all.
export const SHINY_HUNTER = [
  { at: 25, title: "Shiny Hunter I" },
  { at: 100, title: "Shiny Hunter II" },
  { at: 250, title: "Shiny Hunter III" },
];
export const shinyHunterTitle = (p) => [...SHINY_HUNTER].reverse().find((t) => shinyTotal(p) >= t.at)?.title || null;

// Trainer ID frames: one for completing each regional Shiny Dex, and the Master frame for completing all of them.
export const SHINY_FRAMES = [
  { id: "kanto", name: "Kanto Shiny Frame" },
  { id: "johto", name: "Johto Shiny Frame" },
  { id: "hoenn", name: "Hoenn Shiny Frame" },
  { id: "sinnoh", name: "Sinnoh Shiny Frame" },
  { id: "master", name: "Shiny Master Frame" },
];
export const earnedShinyFrames = (p) => [
  ...SHINY_REGIONS.filter((r) => shinyDexComplete(p, r)).map((r) => SHINY_FRAMES.find((f) => f.id === r)),
  ...(shinyDexesDone(p) === MASTER_REGIONS.length ? [SHINY_FRAMES.find((f) => f.id === "master")] : []),
];
// The frame shown on the card: the Master frame if earned, otherwise the newest regional one.
export const topShinyFrame = (p) => earnedShinyFrames(p).slice(-1)[0] || null;
