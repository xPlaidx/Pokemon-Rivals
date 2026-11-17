// The player's next main progress goal, for the Home "Next" card. Each region has its own
// ladder (Kanto today); a player can track a region with `p.trackedRegion` once more exist.
import trainerData from "./data/trainers.json" with { type: "json" };
import { kantoAreas, areaFor } from "./expeditions.js";
import { badgeCount, capInfo, trainerLevel } from "./trainer-progress.js";
import { gymTrainersLeft } from "./trainers.js";
import { regionBadges, regionBadgeCount, levelCapIn, regionalDex, dexProgress, championBeaten } from "./region-progress.js";
import { regionOpen } from "./region-content.js";

export const REGION_NAMES = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn" };
import { KANTO_DEX_IDS, kantoCaught } from "./kanto-dex.js";
const DEX_TOTAL = KANTO_DEX_IDS.size;

function kanto(p) {
  const level = p.simulated ? 999 : trainerLevel(p),
    caught = p.pokedex?.caught.length || 0;
  const gym = trainerData.gyms.find((g) => !(p.badges || []).includes(g.badge));
  if (gym) {
    const city = areaFor(gym.area)?.name || gym.area,
      left = gymTrainersLeft(p, gym.id).length,
      info = capInfo(p),
      opens = kantoAreas.filter((a) => a.badges === gym.number).map((a) => a.name);
    return {
      kind: "gym",
      region: "kanto",
      title: gym.name,
      subtitle: `Gym ${gym.number} · ${city}`,
      pic: gym.pic,
      needs: [
        { label: `Trainer Lv. ${gym.minTrainerLevel}`, met: level >= gym.minTrainerLevel },
        { label: `${gym.minDex} Pokédex`, met: p.simulated || caught >= gym.minDex },
        ...(left ? [{ label: `${left} Gym trainer${left > 1 ? "s" : ""} first`, met: false }] : []),
      ],
      reward: [
        `${gym.badgeName}`,
        ...(info?.raised ? [`Level cap ${info.cap} to ${info.raised}`] : []),
        ...(opens.length ? [`Opens ${opens.slice(0, 2).join(", ")}${opens.length > 2 ? ` and ${opens.length - 2} more` : ""}`] : []),
      ],
      cap: info ? { cap: info.cap } : null,
      go: "explore",
      area: gym.area,
      gym: { number: gym.number, minTrainerLevel: gym.minTrainerLevel, minDex: gym.minDex, left, city },
    };
  }
  if (!p.trainerBattles?.rival?.done?.includes("champion")) {
    return {
      kind: "league",
      region: "kanto",
      title: "Elite Four and Champion",
      subtitle: "Pokémon League",
      needs: [
        { label: `${badgeCount(p)} of ${trainerData.gyms.length} badges`, met: true },
        { label: "1 ticket a run", met: (p.tickets || 0) > 0 || !!p.simulated },
      ],
      reward: ["Removes the level cap", "Champion rewards"],
      cap: capInfo(p) ? { cap: capInfo(p).cap } : null,
      go: "explore",
      area: "pokemon-league",
    };
  }
  const kantoDex = kantoCaught(p);
  if (kantoDex < DEX_TOTAL)
    return {
      kind: "dex",
      region: "kanto",
      title: "Complete the Kanto Pokédex",
      subtitle: `${kantoDex} of ${DEX_TOTAL} registered`,
      progress: { value: kantoDex, target: DEX_TOTAL },
      needs: [],
      reward: ["Shiny Charm", "Legendary Egg"],
      cap: null,
      go: "pokedex",
    };
  return { kind: "done", region: "kanto", title: "Kanto complete", subtitle: "Every main goal is done.", needs: [], reward: [], cap: null };
}
// Johto's ladder (visible only to players who have opened Johto): its eight Gyms in order, the League, then the
// Johto Pokédex. Its Gym leaders have no Trainer level or Pokédex requirement of their own, so only the level cap
// stands between a player and the next badge.
function johto(p) {
  const badges = regionBadges("johto"),
    next = badges.find((b) => !(p.badges || []).includes(b.id));
  if (next) {
    const city = areaFor(next.gym)?.name || next.gym.replace(/-gym$/, "").replace(/(^|-)(\w)/g, (_, d, c) => (d ? " " : "") + c.toUpperCase());
    return {
      kind: "gym", region: "johto", title: next.leader, subtitle: `Gym ${next.number} · ${city}`,
      needs: [], reward: [next.name], cap: { cap: levelCapIn(p, "johto") }, go: "explore", area: next.gym,
      gym: { number: next.number, minTrainerLevel: 0, minDex: 0, left: 0, city },
    };
  }
  if (!championBeaten(p, "johto"))
    return { kind: "league", region: "johto", title: "Elite Four and Champion", subtitle: "Indigo Plateau", needs: [{ label: `${regionBadgeCount(p, "johto")} of ${badges.length} badges`, met: true }], reward: ["Removes the level cap", "Champion rewards"], cap: { cap: levelCapIn(p, "johto") }, go: "explore", area: "indigo-plateau" };
  const total = regionalDex("johto").length, caught = dexProgress(p, "johto").caught;
  if (caught < total)
    return { kind: "dex", region: "johto", title: "Complete the Johto Pokédex", subtitle: `${caught} of ${total} registered`, progress: { value: caught, target: total }, needs: [], reward: [], cap: null, go: "pokedex" };
  return { kind: "done", region: "johto", title: "Johto complete", subtitle: "Every main goal is done.", needs: [], reward: [], cap: null };
}
const REGIONS = { kanto, johto };
export function nextGoal(p, region = p?.trackedRegion || "kanto") {
  // A region the player has not opened is never tracked.
  const open = regionOpen(p, region) && REGIONS[region] ? region : "kanto";
  return REGIONS[open](p);
}
