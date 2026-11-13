// The player's next main progress goal, for the Home "Next" card. Each region has its own
// ladder (Kanto today); a player can track a region with `p.trackedRegion` once more exist.
import trainerData from "./data/trainers.json" with { type: "json" };
import { kantoAreas, areaFor } from "./expeditions.js";
import { badgeCount, capInfo, trainerLevel } from "./trainer-progress.js";
import { gymTrainersLeft } from "./trainers.js";

export const REGION_NAMES = { kanto: "Kanto" };
const DEX_TOTAL = 151;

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
  if (caught < DEX_TOTAL)
    return {
      kind: "dex",
      region: "kanto",
      title: "Complete the Kanto Pokédex",
      subtitle: `${caught} of ${DEX_TOTAL} registered`,
      progress: { value: caught, target: DEX_TOTAL },
      needs: [],
      reward: ["Shiny Charm", "Legendary Egg"],
      cap: null,
      go: "pokedex",
    };
  return { kind: "done", region: "kanto", title: "Kanto complete", subtitle: "Every main goal is done.", needs: [], reward: [], cap: null };
}
const REGIONS = { kanto };
export function nextGoal(p, region = p?.trackedRegion || "kanto") {
  return (REGIONS[region] || REGIONS.kanto)(p);
}
