import { rodQuestFor, rodEarned, fishingProgress, rodChain, rodBadges } from "./area-quests.js";
// Read-only Trainer ID milestones, derived from the same field-method rules used at encounter commit.
import { APPROACH_LEVELS, trainerLevel, approachBlock } from "./trainer-progress.js";
import { regionOpen, regionChampion, openRegionsOf } from "./region-content.js";
import { regionBadges } from "./region-progress.js";
import { METHOD_NAMES } from "./expeditions.js";
const title = region => region[0].toUpperCase() + region.slice(1);
const fields = { kanto: [["surf", "soul"]], johto: [["rock-smash", "plain"], ["surf", "fog"], ["whirlpool", "glacier"]], hoenn: [["rock-smash", "dynamo"], ["surf", "balance"], ["dive", "mind"]], sinnoh: [["rock-smash", "coal"], ["surf", "fen"]] };
export function trainerUnlocks(p) {
  const level = trainerLevel(p), list = [];
  for (const [method, required] of Object.entries(APPROACH_LEVELS)) {
    if (method === "land") continue;
    const quest = rodQuestFor(method), progress = quest && fishingProgress(p, quest);
    list.push({ id: method, name: METHOD_NAMES[method], unlocked: !approachBlock(p, method),
      requirement: quest && p.areaQuests && !rodEarned(p, method) ? `Reach Trainer Lv. ${required} and complete ${quest.title.toLowerCase()} in ${quest.place}` : `Reach Trainer Lv. ${required}`, progress: `Trainer Lv. ${level} / ${required}${quest && p.areaQuests && !rodEarned(p, method) ? ` · Catches ${progress.value}/${progress.target}${progress.speciesTarget ? ` · Species ${progress.species}/${progress.speciesTarget}` : ""}` : ""}` });
  }
  for (const region of openRegionsOf(p)) for (const quest of region === "kanto" ? [] : rodChain(region)) {
    const progress = fishingProgress(p, quest);
    list.push({ id: quest.id, name: quest.name, unlocked: !approachBlock(p, quest.method, { region }),
      requirement: `Earn ${quest.badges} ${title(region)} badge${quest.badges === 1 ? "" : "s"} and complete ${quest.title.toLowerCase()} in ${quest.place}`,
      progress: `Badges ${Math.min(rodBadges(p, region), quest.badges)}/${quest.badges} · Catches ${progress.value}/${progress.target}${progress.speciesTarget ? ` · Species ${progress.species}/${progress.speciesTarget}` : ""}` });
  }
  for (const region of openRegionsOf(p)) for (const [method, badgeId] of fields[region]) {
    const badge = regionBadges(region).find(b => b.id === badgeId);
    const unlocked = method === "whirlpool" ? !!p.simulated || !!p.badges?.includes(badgeId) : !approachBlock(p, method, { region });
    list.push({ id: `${region}:${method}`, name: `${METHOD_NAMES[method] || "Whirlpool"} · ${title(region)}`, unlocked,
      requirement: `Earn the ${badge.name}`, progress: `Defeat ${badge.leader} at ${title(region)} Gym ${badge.number}` });
  }
  for (const [region, prior] of [["johto", "kanto"], ["hoenn", "johto"], ["sinnoh", "hoenn"]])
    list.push({ id: `region:${region}`, name: title(region), unlocked: regionOpen(p, region),
      requirement: `Become ${title(prior)} Champion, then choose your next partner`,
      progress: regionChampion(p, prior) ? "Champion milestone complete · choose your partner" : `Win the ${title(prior)} League` });
  return list;
}
