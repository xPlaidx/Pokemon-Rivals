import regionData from "./data/region-progress.json" with { type: "json" };
import { ticketQuest, recordTicketExpedition } from "./ticket-capacity.js";
import { speciesData } from "./game-data.js";
import { areaFor } from "./expeditions.js";

export const OLD_ROD_QUEST = "viridian-bait-study";
export const FISHING_QUEST = "vermilion-fisherman";
export const SUPER_ROD_QUEST = "fuchsia-fishing-survey";
export const EEVEE_QUEST = "celadon-eevee-team";
export const PORYGON_QUEST = "celadon-digital-discovery";
export const EEVEE_TYPES = ["Normal", "Water", "Electric", "Fire"];
const KANTO_RODS = [
  { id: OLD_ROD_QUEST, method: "old-rod", name: "Old Rod", level: 3, area: "viridian-city", place: "Viridian City", title: "A fisherman’s first lesson", target: 3,
    text: "Help a fisherman study bait: catch 3 Bug Pokémon in Viridian Forest using Land / interior. No fishing rod needed. Your Pokémon stay with you." },
  { id: FISHING_QUEST, method: "good-rod", name: "Good Rod", level: 10, previous: "old-rod", area: "vermilion-city", place: "Vermilion City", title: "The fisherman’s challenge", target: 10,
    text: "Catch 10 Magikarp in Vermilion City using the Old Rod. Your Pokémon stay with you." },
  { id: SUPER_ROD_QUEST, method: "super-rod", name: "Super Rod", level: 20, previous: "good-rod", area: "fuchsia-city", place: "Fuchsia City", title: "The angler’s field survey", target: 12,
    text: "Catch 12 Pokémon in Fuchsia City using the Good Rod, including 3 different species. Your Pokémon stay with you." },
];
// Each later region has rods of its own: a small fishing lesson there and a number of that region's badges. A Kanto rod
// does not work in Johto or Hoenn. `count` says which catches in the quest's area add up.
const later = (region, method, badges, area, place, title, target, count, text) => ({
  id: `${region}-${method}`, region, method, badges, area: `${region}-${area}`, place, title, target, count,
  name: `${{ johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" }[region]} ${{ "old-rod": "Old Rod", "good-rod": "Good Rod", "super-rod": "Super Rod" }[method]}`,
  ...(method === "old-rod" ? {} : { previous: method === "good-rod" ? "old-rod" : "good-rod" }),
  text: `${text} Needs ${badges} ${{ johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" }[region]} badge${badges === 1 ? "" : "s"}. Your Pokémon stay with you.`,
});
const LATER_RODS = [
  later("johto", "old-rod", 1, "route-32", "Route 32", "The Route 32 angler", 3, { method: "land" }, "Catch 3 Pokémon on Route 32 using Land / interior. No fishing rod needed."),
  later("johto", "good-rod", 4, "olivine-city", "Olivine City", "Olivine’s Magikarp count", 8, { method: "old-rod", species: "Magikarp" }, "Catch 8 Magikarp in Olivine City using the Johto Old Rod."),
  later("johto", "super-rod", 6, "cianwood-city", "Cianwood City", "The Cianwood shore survey", 12, { method: "good-rod", variety: 3 }, "Catch 12 Pokémon in Cianwood City using the Johto Good Rod, including 3 different species."),
  later("hoenn", "old-rod", 1, "granite-cave", "Granite Cave", "A Dewford fisherman’s bait", 3, { method: "land" }, "Catch 3 Pokémon in Granite Cave using Land / interior. No fishing rod needed."),
  later("hoenn", "good-rod", 4, "slateport-city", "Slateport City", "Slateport’s Magikarp count", 8, { method: "old-rod", species: "Magikarp" }, "Catch 8 Magikarp in Slateport City using the Hoenn Old Rod."),
  later("hoenn", "super-rod", 6, "mossdeep-city", "Mossdeep City", "The Mossdeep sea survey", 12, { method: "good-rod", variety: 3 }, "Catch 12 Pokémon in Mossdeep City using the Hoenn Good Rod, including 3 different species."),
  later("sinnoh", "old-rod", 1, "route-204", "Route 204", "The Route 204 angler", 3, { method: "land" }, "Catch 3 Pokémon on Route 204 using Land / interior. No fishing rod needed."),
  later("sinnoh", "good-rod", 4, "pastoria-city", "Pastoria City", "Pastoria’s Magikarp count", 8, { method: "old-rod", species: "Magikarp" }, "Catch 8 Magikarp in Pastoria City using the Sinnoh Old Rod."),
  later("sinnoh", "super-rod", 6, "canalave-city", "Canalave City", "The Canalave harbor survey", 12, { method: "good-rod", variety: 2 }, "Catch 12 Pokémon in Canalave City using the Sinnoh Good Rod, including 2 different species."),
];
export const ROD_QUESTS = [...KANTO_RODS, ...LATER_RODS];
export const rodRegion = (quest) => quest.region || "kanto";
export const rodChain = (region) => ROD_QUESTS.filter(q => rodRegion(q) === region);
export const ROD_LEVELS = Object.fromEntries(KANTO_RODS.map(q => [q.method, q.level]));
export const rodQuestFor = (method, region = "kanto") => rodChain(region).find(q => q.method === method);
export const rodBadges = (p, region) => (regionData[region]?.badges || []).filter(b => (p?.badges || []).includes(b.id)).length;
// Version 1 already gated the Good Rod; preserve that decision and its existing catch progress.
// Other rods migrate using the original 5/15/30 thresholds, never the newly lowered levels.
export function ensureAreaQuests(p, legacyGoodRod = false, legacyRods = []) {
  p.areaQuests ??= { version: 1, legacyGoodRod, catches: [], eeveeExpedition: null, claimed: {} };
  const q = p.areaQuests;
  q.version ??= 1; q.claimed ??= {}; q.catches ??= [];
  if (q.version < 2) {
    q.legacyRods = KANTO_RODS.filter(r => r.method === "good-rod" ? q.legacyGoodRod : legacyRods.includes(r.method)).map(r => r.method);
    q.baitCatches = [];
    q.superCatches = [];
    q.version = 2;
  }
  return q;
}
export const rodEarned = (p, method, region = "kanto") => region === "kanto"
  ? !!(p?.simulated || p?.areaQuests?.legacyRods?.includes(method) ||
    (method === "good-rod" && p?.areaQuests?.legacyGoodRod) || p?.areaQuests?.claimed?.[rodQuestFor(method)?.id])
  : !!(p?.simulated || p?.areaQuests?.claimed?.[rodQuestFor(method, region)?.id]);
export const goodRodEarned = p => rodEarned(p, "good-rod");
export function fishingProgress(p, quest) {
  const q = p.areaQuests;
  if (quest.region) {
    const list = q?.regional?.[quest.id] || [];
    const species = new Set(list.map(c => c.species)).size;
    return { value: Math.min(quest.target, list.length), target: quest.target, ...(quest.count.variety ? { species, speciesTarget: quest.count.variety } : {}) };
  }
  if (quest.id === OLD_ROD_QUEST) return { value: q?.baitCatches?.length || 0, target: 3 };
  if (quest.id === FISHING_QUEST) return { value: q?.catches?.length || 0, target: 10 };
  const species = new Set((q?.superCatches || []).map(c => c.species)).size;
  return { value: Math.min(12, q?.superCatches?.length || 0), target: 12, species, speciesTarget: 3 };
}
export const fishingReady = (p, quest) => {
  const progress = fishingProgress(p, quest);
  return progress.value >= progress.target && (!progress.speciesTarget || progress.species >= progress.speciesTarget) &&
    (!quest.previous || rodEarned(p, quest.previous, rodRegion(quest))) && (!quest.region || rodBadges(p, quest.region) >= quest.badges);
};
export function recordAreaCatch(p, { id, species, area, method }) {
  if (!id) return;
  area = areaFor(area)?.id || area;
  for (const quest of LATER_RODS) {
    const c = quest.count;
    if (quest.area !== area || c.method !== method || (c.species && c.species !== species)) continue;
    const list = ((ensureAreaQuests(p).regional ??= {})[quest.id] ??= []);
    const represented = new Set(list.map(x => x.species));
    if (!list.some(x => x.id === id) && (list.length < quest.target || (c.variety && represented.size < c.variety && !represented.has(species)))) list.push({ id, species });
  }
  const bait = area === "forest" && method === "land" && speciesData(species)?.types.includes("Bug");
  const good = species === "Magikarp" && area === "vermilion-city" && method === "old-rod";
  const advanced = area === "fuchsia-city" && method === "good-rod";
  if (!bait && !good && !advanced) return;
  const q = ensureAreaQuests(p);
  if (bait && q.baitCatches.length < 3 && !q.baitCatches.includes(id)) q.baitCatches.push(id);
  if (good && q.catches.length < 10 && !q.catches.includes(id)) q.catches.push(id);
  if (advanced && !q.superCatches.some(c => c.id === id)) {
    const represented = new Set(q.superCatches.map(c => c.species));
    // If the first twelve catches lack variety, later new species can still finish the survey.
    if (q.superCatches.length < 12 || (represented.size < 3 && !represented.has(species))) q.superCatches.push({ id, species });
  }
}
export function recordAreaIdle(p, session, { fullTime, encounters, types }) {
  recordTicketExpedition(p, session, { fullTime, encounters });
  if (!fullTime || !encounters || session.region !== "celadon-city") return;
  const represented = new Set(types || session.team.flatMap(c => speciesData(c.species, c.form).types));
  const q = ensureAreaQuests(p);
  if (represented.has("Electric")) q.porygonExpedition ||= session.id;
  if (EEVEE_TYPES.every(t => represented.has(t))) q.eeveeExpedition ||= session.id;
}
export function areaQuestsAt(p, area) {
  const q = p.areaQuests;
  if (area === "pallet-town") { const quest = ticketQuest(p); return quest ? [quest] : []; }
  const rod = ROD_QUESTS.find(r => r.area === area);
  if (rod?.region) {
    if (!p.simulated && !p.regionsOpen?.includes(rod.region)) return [];
    const owned = rodEarned(p, rod.method, rod.region), have = rodBadges(p, rod.region);
    const previous = rod.previous && !rodEarned(p, rod.previous, rod.region) ? `Claim the ${rodQuestFor(rod.previous, rod.region).name} first. ` : "";
    return [{ ...rod, reward: rod.name, ...fishingProgress(p, rod), ready: fishingReady(p, rod), claimed: owned,
      note: owned ? `${rod.name} received.` : `${previous}Badges ${Math.min(have, rod.badges)}/${rod.badges}. Active and settled idle catches count.` }];
  }
  if (rod) {
    const owned = rodEarned(p, rod.method);
    const previous = rod.previous && !rodEarned(p, rod.previous) ? `Claim the ${rodQuestFor(rod.previous).name} first. ` : "";
    return [{ ...rod, reward: rod.name, ...fishingProgress(p, rod), ready: fishingReady(p, rod), claimed: owned,
      note: owned ? `${rod.name} received. Requires Trainer Lv. ${rod.level} to use.` : `${previous}Active and settled idle catches count. Requires Trainer Lv. ${rod.level} to use.` }];
  }
  if (area === "celadon-city") return [{
    id: EEVEE_QUEST, title: "Eevee’s expedition", reward: "Eevee · Lv. 25",
    text: "Complete a full four-hour idle expedition in Celadon City with Normal, Water, Electric and Fire types on the starting team. Dual types can cover two requirements. Escape Rope returns do not count.",
    value: q?.eeveeExpedition ? 1 : 0, target: 1,
    ready: !!q?.eeveeExpedition, claimed: !!p.gifts?.["celadon-eevee"],
    note: "The team must encounter at least one Pokémon. Pokémon that faint still complete their four-hour commitment.",
  }, {
    id: PORYGON_QUEST, title: "Digital Discovery", reward: "Porygon · Lv. 25",
    text: "Complete a full four-hour idle expedition in Celadon City with an Electric-type Pokémon on the starting team. Escape Rope returns do not count.",
    value: q?.porygonExpedition ? 1 : 0, target: 1,
    ready: !!q?.porygonExpedition, claimed: !!p.gifts?.["celadon-porygon"],
    note: "The team must encounter at least one Pokémon. Pokémon that faint still complete their four-hour commitment.",
  }];
  return [];
}
