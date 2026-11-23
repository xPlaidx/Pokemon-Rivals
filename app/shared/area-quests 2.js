import { ticketQuest, recordTicketExpedition } from "./ticket-capacity.js";
import { speciesData } from "./game-data.js";
import { areaFor } from "./expeditions.js";

export const OLD_ROD_QUEST = "viridian-bait-study";
export const FISHING_QUEST = "vermilion-fisherman";
export const SUPER_ROD_QUEST = "fuchsia-fishing-survey";
export const EEVEE_QUEST = "celadon-eevee-team";
export const EEVEE_TYPES = ["Normal", "Water", "Electric", "Fire"];
export const ROD_QUESTS = [
  { id: OLD_ROD_QUEST, method: "old-rod", name: "Old Rod", level: 3, area: "viridian-city", place: "Viridian City", title: "A fisherman’s first lesson", target: 3,
    text: "Help a fisherman study bait: catch 3 Bug Pokémon in Viridian Forest using Land / interior. No fishing rod needed. Your Pokémon stay with you." },
  { id: FISHING_QUEST, method: "good-rod", name: "Good Rod", level: 10, previous: "old-rod", area: "vermilion-city", place: "Vermilion City", title: "The fisherman’s challenge", target: 10,
    text: "Catch 10 Magikarp in Vermilion City using the Old Rod. Your Pokémon stay with you." },
  { id: SUPER_ROD_QUEST, method: "super-rod", name: "Super Rod", level: 20, previous: "good-rod", area: "fuchsia-city", place: "Fuchsia City", title: "The angler’s field survey", target: 12,
    text: "Catch 12 Pokémon in Fuchsia City using the Good Rod, including 3 different species. Your Pokémon stay with you." },
];
export const ROD_LEVELS = Object.fromEntries(ROD_QUESTS.map(q => [q.method, q.level]));
export const rodQuestFor = method => ROD_QUESTS.find(q => q.method === method);
// Version 1 already gated the Good Rod; preserve that decision and its existing catch progress.
// Other rods migrate using the original 5/15/30 thresholds, never the newly lowered levels.
export function ensureAreaQuests(p, legacyGoodRod = false, legacyRods = []) {
  p.areaQuests ??= { version: 1, legacyGoodRod, catches: [], eeveeExpedition: null, claimed: {} };
  const q = p.areaQuests;
  q.version ??= 1; q.claimed ??= {}; q.catches ??= [];
  if (q.version < 2) {
    q.legacyRods = ROD_QUESTS.filter(r => r.method === "good-rod" ? q.legacyGoodRod : legacyRods.includes(r.method)).map(r => r.method);
    q.baitCatches = [];
    q.superCatches = [];
    q.version = 2;
  }
  return q;
}
export const rodEarned = (p, method) => !!(p?.simulated || p?.areaQuests?.legacyRods?.includes(method) ||
  (method === "good-rod" && p?.areaQuests?.legacyGoodRod) || p?.areaQuests?.claimed?.[rodQuestFor(method)?.id]);
export const goodRodEarned = p => rodEarned(p, "good-rod");
export function fishingProgress(p, quest) {
  const q = p.areaQuests;
  if (quest.id === OLD_ROD_QUEST) return { value: q?.baitCatches?.length || 0, target: 3 };
  if (quest.id === FISHING_QUEST) return { value: q?.catches?.length || 0, target: 10 };
  const species = new Set((q?.superCatches || []).map(c => c.species)).size;
  return { value: Math.min(12, q?.superCatches?.length || 0), target: 12, species, speciesTarget: 3 };
}
export const fishingReady = (p, quest) => {
  const progress = fishingProgress(p, quest);
  return progress.value >= progress.target && (!progress.speciesTarget || progress.species >= progress.speciesTarget) &&
    (!quest.previous || rodEarned(p, quest.previous));
};
export function recordAreaCatch(p, { id, species, area, method }) {
  if (!id) return;
  area = areaFor(area)?.id || area;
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
  const represented = new Set(types || session.team.flatMap(c => speciesData(c.species).types));
  if (!EEVEE_TYPES.every(t => represented.has(t))) return;
  ensureAreaQuests(p).eeveeExpedition ||= session.id;
}
export function areaQuestsAt(p, area) {
  const q = p.areaQuests;
  if (area === "pallet-town") { const quest = ticketQuest(p); return quest ? [quest] : []; }
  const rod = ROD_QUESTS.find(r => r.area === area);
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
  }];
  return [];
}
