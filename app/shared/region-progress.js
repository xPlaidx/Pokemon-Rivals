// Per-region progress: each region has its own eight badges and its own level cap (from its Gym leaders), and its own
// regional Pokédex next to the National one (the Johto plan, decisions 3, 4, 6 and 13). Kanto's rules live in
// trainer-progress.js and are unchanged; this adds the same rules for the regions after it. Nothing here makes a
// closed region visible: callers pass regions the player has opened (region-content.js `regionOpen`).
import progress from "./data/region-progress.json" with { type: "json" };
import hoennDex from "./data/hoenn-dex.json" with { type: "json" };
import johtoDex from "./data/johto-dex.json" with { type: "json" };
import sinnohDex from "./data/sinnoh-dex.json" with { type: "json" };
import { catalog } from "./game-data.js";
import { BADGES as KANTO_BADGES, levelCap, registerDex } from "./trainer-progress.js";
import { regionOpen } from "./region-content.js";

export const REGION_IDS = ["kanto", "johto", "hoenn", "sinnoh"];
export const regionBadges = (region) => (region === "kanto" ? KANTO_BADGES : progress[region]?.badges || []);
const held = (p, region) => regionBadges(region).filter((b) => (p?.badges || []).includes(b.id));
export const regionBadgeCount = (p, region) => held(p, region).length;
// A region's Champion is beaten: Kanto keeps it on the rival record; later regions on `regionChampions`.
export const championBeaten = (p, region) =>
  region === "kanto" ? !!p?.trainerBattles?.rival?.done?.includes("champion") : !!p?.regionChampions?.includes(region);
// The level cap in a region: the ace of the next Gym leader not yet beaten, then the Champion's, then none.
export function levelCapIn(p, region) {
  if (region === "kanto") return levelCap(p);
  if (championBeaten(p, region)) return 100;
  const info = progress[region];
  if (!info) return 100;
  const next = info.badges.find((b) => !(p?.badges || []).includes(b.id));
  // The cap never falls: Johto's Pryce (34) comes after Jasmine (35), so beating Jasmine keeps the cap at 35.
  if (!next) return info.championCap;
  return Math.max(next.ace, ...info.badges.filter((b) => b.number < next.number).map((b) => b.ace));
}
// The cap a Pokémon levels up to: its own region's (where it was caught, hatched or started), set by that region's badges.
export const capForMon = (p, c) => levelCapIn(p, c?.region || "kanto");
// Why a Pokémon cannot explore or go on idle expeditions in a region (null when it can): it is above the region's cap.
// This holds in every region, Kanto included: a Pokémon raised past the cap sits out until the next badge.
export function explorationBlock(p, c, region) {
  if (!region) return null;
  const cap = levelCapIn(p, region);
  return c && c.level > cap ? `Above the level cap here (Lv. ${cap})` : null;
}
// Exploring needs at least one team member that can go (decision 13: otherwise swap one in from the box).
export function assertTeamCanExplore(p, region) {
  if (!region) return;
  const team = (p?.teamIds || []).map((id) => (p.party || []).find((c) => c.id === id)).filter(Boolean);
  if (!team.length || team.some((c) => !explorationBlock(p, c, region))) return;
  throw Error(`None of your team can explore here. Swap in a Pokémon at or below Lv. ${levelCapIn(p, region)}.`);
}
// The team members that cannot go to a region (for the swap popup).
export const overCapMembers = (p, region) =>
  (p?.teamIds || []).map((id) => (p.party || []).find((c) => c.id === id)).filter((c) => c && explorationBlock(p, c, region));

// ── Pokédex: a National Dex plus one per region. A species in two regional Dexes (Pidgey) counts in both. ──
const KANTO_DEX = Object.values(catalog.pokemon).filter((s) => s.number <= 151).sort((a, b) => a.number - b.number).map((s) => s.id);
const REGIONAL_DEX = { kanto: KANTO_DEX, johto: johtoDex.species, hoenn: hoennDex.species, sinnoh: sinnohDex.species };
export const regionalDex = (region) => REGIONAL_DEX[region] || [];
export const dexRegionsOf = (speciesId) => REGION_IDS.filter((r) => regionalDex(r).includes(speciesId));
export function dexProgress(p, region) {
  const list = regionalDex(region),
    seen = new Set(p?.pokedex?.seen || []),
    caught = new Set(p?.pokedex?.caught || []);
  return { total: list.length, seen: list.filter((id) => seen.has(id)).length, caught: list.filter((id) => caught.has(id)).length };
}
// The Pokédexes a player sees: the regions they have opened (the National Dex joins once there is a second).
export const visibleDexRegions = (p) => REGION_IDS.filter((r) => regionalDex(r).length && regionOpen(p, r));
export const nationalProgress = (p) => ({ seen: (p?.pokedex?.seen || []).length, caught: (p?.pokedex?.caught || []).length });

// The swap popup's suggestions: for each team member over the cap, the Pokémon in the box (not on the team, not away)
// that can go in its place, strongest first. Decision 13: skipping the swap explores with whoever can come.
export function swapSuggestions(p, region, away = new Set()) {
  const onTeam = new Set(p?.teamIds || []);
  const spare = (p?.party || []).filter((c) => !onTeam.has(c.id) && !away.has(c.id) && !explorationBlock(p, c, region)).sort((a, b) => b.level - a.level);
  return overCapMembers(p, region).map((blocked) => ({ blocked, options: spare }));
}

// ── The free starter a new region gives (decision 5): Lv. 5, joins the party and registers in the Pokédex ──
export const REGION_STARTERS = { johto: ["Chikorita", "Cyndaquil", "Totodile"], hoenn: ["Treecko", "Torchic", "Mudkip"], sinnoh: ["Turtwig", "Chimchar", "Piplup"] };
export const PREVIOUS_REGION = { johto: "kanto", hoenn: "johto", sinnoh: "hoenn" };
// ── The unlock event: Professor Oak offers Johto once Kanto's Champion is beaten, and the player picks a partner ──
export const regionReady = (p, region) => !!PREVIOUS_REGION[region] && !regionOpen(p, region) && regionOpen(p, PREVIOUS_REGION[region]) && championBeaten(p, PREVIOUS_REGION[region]);
export const nextRegionReady = (p) => Object.keys(PREVIOUS_REGION).find((r) => regionReady(p, r)) || null;
// Opens the region, gives the chosen starter and moves the player there. Returns the Pokémon given and who must be swapped out.
export function openRegion(p, region, starter, mon) {
  if (regionOpen(p, region)) throw Error("That region is already open.");
  const previous = PREVIOUS_REGION[region];
  if (!previous) throw Error("That region cannot be opened.");
  if (!regionReady(p, region)) throw Error(`Become ${previous[0].toUpperCase() + previous.slice(1)}'s Champion first.`);
  if (!REGION_STARTERS[region]?.includes(starter)) throw Error("Choose one of the region's starters.");
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active) throw Error("Finish your battle or League run before opening a new region.");
  if (p.regionStarters?.[region]) throw Error("You have already chosen this region's partner.");
  if (!mon?.id || p.party.some((c) => c.id === mon.id)) throw Error("Choose a new partner.");
  p.regionsOpen = [...new Set([...(p.regionsOpen || []), region])];
  const given = giveRegionStarter(p, region, starter, mon);
  p.currentRegion = region;
  return { given, swaps: swapSuggestions(p, region) };
}
// `mon` is a fresh Lv. 5 Pokémon the caller made (the server and the guest client each build their own).
export function giveRegionStarter(p, region, species, mon) {
  if (!regionOpen(p, region)) throw Error("That region is not open yet.");
  if (!REGION_STARTERS[region]?.includes(species)) throw Error("Choose one of the region's starters.");
  if (p.regionStarters?.[region]) throw Error("You have already chosen this region's partner.");
  mon.species = species;
  mon.level = 5;
  mon.xp = 0; // shininess stays as rolled: a partner has the same odds as any other Pokémon
  mon.region = region;
  p.party.push(mon);
  if ((p.teamIds || []).length < 6) p.teamIds.push(mon.id);
  p.regionStarters = { ...(p.regionStarters || {}), [region]: species };
  registerDex(p, species, true, false);
  return mon;
}
