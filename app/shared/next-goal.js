// The player's next main progress goal, for the Home "Next" card. Each region has its own
// ladder (Kanto today); a player can track a region with `p.trackedRegion` once more exist.
import trainerData from "./data/trainers.json" with { type: "json" };
import hoennTrainers from "./data/hoenn-trainers.json" with { type: "json" };
import sinnohTrainers from "./data/sinnoh-trainers.json" with { type: "json" };
import { hoennFieldCaught } from "./hoenn-journal.js";
import { kantoAreas, areaFor } from "./expeditions.js";
import { badgeCount, capInfo, trainerLevel } from "./trainer-progress.js";
import { gymTrainersLeft, displayName, trainerStatus, roadTrainersLeft } from "./trainers.js";
import {
  regionBadges,
  regionBadgeCount,
  levelCapIn,
  regionalDex,
  dexProgress,
  championBeaten,
} from "./region-progress.js";
import { regionOpen } from "./region-content.js";

export const REGION_NAMES = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" };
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
      opens = kantoAreas
        .filter((a) => a.badges === gym.number)
        .map((a) => a.name);
    return {
      kind: "gym",
      region: "kanto",
      title: gym.name,
      subtitle: `Gym ${gym.number} · ${city}`,
      pic: gym.pic,
      needs: [
        {
          label: `Trainer Lv. ${gym.minTrainerLevel}`,
          met: level >= gym.minTrainerLevel,
        },
        {
          label: `${gym.minDex} Pokédex`,
          met: p.simulated || caught >= gym.minDex,
        },
        ...(left
          ? [
              {
                label: `${left} Gym trainer${left > 1 ? "s" : ""} first`,
                met: false,
              },
            ]
          : []),
      ],
      reward: [
        `${gym.badgeName}`,
        ...(info?.raised ? [`Level cap ${info.cap} to ${info.raised}`] : []),
        ...(opens.length
          ? [
              `Opens ${opens.slice(0, 2).join(", ")}${opens.length > 2 ? ` and ${opens.length - 2} more` : ""}`,
            ]
          : []),
      ],
      cap: info ? { cap: info.cap } : null,
      go: "explore",
      area: gym.area,
      gym: {
        number: gym.number,
        minTrainerLevel: gym.minTrainerLevel,
        minDex: gym.minDex,
        left,
        city,
      },
    };
  }
  if (!p.trainerBattles?.rival?.done?.includes("champion")) {
    return {
      kind: "league",
      region: "kanto",
      title: "Elite Four and Champion",
      subtitle: "Pokémon League",
      needs: [
        {
          label: `${badgeCount(p)} of ${trainerData.gyms.length} badges`,
          met: true,
        },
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
  return {
    kind: "done",
    region: "kanto",
    title: "Kanto complete",
    subtitle: "Every main goal is done.",
    needs: [],
    reward: [],
    cap: null,
  };
}
// Johto's ladder (visible only to players who have opened Johto): its eight Gyms in order, the League, then the
// Johto Pokédex. Its Gym leaders have no Trainer level or Pokédex requirement of their own, so only the level cap
// stands between a player and the next badge.
function johto(p) {
  const badges = regionBadges("johto"),
    next = badges.find((b) => !(p.badges || []).includes(b.id));
  if (next) {
    const city =
      areaFor(next.gym)?.name ||
      next.gym
        .replace(/-gym$/, "")
        .replace(/(^|-)(\w)/g, (_, d, c) => (d ? " " : "") + c.toUpperCase());
    return {
      kind: "gym",
      region: "johto",
      title: next.leader,
      subtitle: `Gym ${next.number} · ${city}`,
      needs: [],
      reward: [next.name],
      cap: { cap: levelCapIn(p, "johto") },
      go: "explore",
      area: next.gym,
      gym: {
        number: next.number,
        minTrainerLevel: 0,
        minDex: 0,
        left: 0,
        city,
      },
    };
  }
  if (!championBeaten(p, "johto"))
    return {
      kind: "league",
      region: "johto",
      title: "Elite Four and Champion",
      subtitle: "Indigo Plateau",
      needs: [
        {
          label: `${regionBadgeCount(p, "johto")} of ${badges.length} badges`,
          met: true,
        },
      ],
      reward: ["Removes the level cap", "Champion rewards"],
      cap: { cap: levelCapIn(p, "johto") },
      go: "explore",
      area: "indigo-plateau",
    };
  const total = regionalDex("johto").length,
    caught = dexProgress(p, "johto").caught;
  if (caught < total)
    return {
      kind: "dex",
      region: "johto",
      title: "Complete the Johto Pokédex",
      subtitle: `${caught} of ${total} registered`,
      progress: { value: caught, target: total },
      needs: [],
      reward: [],
      cap: null,
      go: "pokedex",
    };
  return {
    kind: "done",
    region: "johto",
    title: "Johto complete",
    subtitle: "Every main goal is done.",
    needs: [],
    reward: [],
    cap: null,
  };
}
function hoenn(p) {
  const done = new Set(p.trainerBattles?.rival?.done || []);
  const count = regionBadgeCount(p, "hoenn");
  const rival = hoennTrainers.rival.find((t) => !done.has(t.id));
  const story =
    rival && count >= (rival.minBadges || 0)
      ? rival
      : championBeaten(p, "hoenn")
        ? hoennTrainers.post.find((t) => !done.has(t.id))
        : null;
  if (story) {
    const status = trainerStatus(p, story.id);
    return {
      kind: "rival",
      region: "hoenn",
      title: displayName(story, p),
      subtitle: areaFor(story.area)?.name || story.area,
      pic: story.pic,
      needs:
        status.state === "locked" ? [{ label: status.reason, met: false }] : [],
      reward: ["Trainer rewards"],
      cap: { cap: levelCapIn(p, "hoenn") },
      go: "explore",
      area: story.area,
    };
  }
  const gym = hoennTrainers.gyms.find(
    (g) => !(p.badges || []).includes(g.badge),
  );
  if (gym) {
    const left = gymTrainersLeft(p, gym.id).length;
    const city = areaFor(gym.area)?.name || gym.area;
    return {
      kind: "gym",
      region: "hoenn",
      title: gym.name,
      subtitle: `Gym ${gym.number} · ${city}`,
      pic: gym.pic,
      needs: left ? [{ label: `${left} Gym trainers first`, met: false }] : [],
      reward: [gym.badgeName],
      cap: { cap: levelCapIn(p, "hoenn") },
      go: "explore",
      area: gym.area,
      gym: {
        number: gym.number,
        minTrainerLevel: gym.minTrainerLevel || 0,
        minDex: gym.minDex || 0,
        left,
        city,
      },
    };
  }
  if (!championBeaten(p, "hoenn")) {
    const next =
      p.leagueRun?.active && p.leagueRun.region === "hoenn"
        ? hoennTrainers.league[p.leagueRun.step]
        : null;
    return {
      kind: "league",
      region: "hoenn",
      title: next ? displayName(next, p) : "Elite Four and Wallace",
      subtitle: "Hoenn Pokémon League",
      pic: next?.pic,
      needs: [
        {
          label: "1 ticket a run",
          met: !!p.leagueRun?.active || p.simulated || p.tickets > 0,
        },
      ],
      reward: ["Removes Hoenn’s level cap", "Champion rewards"],
      cap: { cap: levelCapIn(p, "hoenn") },
      go: "explore",
      area: "hoenn-pokemon-league",
    };
  }
  const caught = hoennFieldCaught(p);
  if (caught < 200)
    return {
      kind: "dex",
      region: "hoenn",
      title: "Complete the Hoenn field Pokédex",
      subtitle: `${caught} of 200 standard entries registered`,
      progress: { value: caught, target: 200 },
      needs: [],
      reward: [],
      cap: null,
      go: "pokedex",
    };
  return {
    kind: "done",
    region: "hoenn",
    title: "Hoenn journey complete",
    subtitle: "Keep exploring and working on your Journal.",
    needs: [],
    reward: [],
    cap: null,
  };
}
// Sinnoh's ladder: Barry when he is waiting, the eight Gyms, the League, then the Pokédex.
function sinnoh(p) {
  const done = new Set(p.trainerBattles?.rival?.done || []);
  const count = regionBadgeCount(p, "sinnoh");
  const base = { region: "sinnoh", needs: [], reward: [], cap: { cap: levelCapIn(p, "sinnoh") } };
  const waiting = sinnohTrainers.rival.find((t) => !done.has(t.id));
  const story = waiting && count >= (waiting.minBadges || 0) && (waiting.id !== "rival-sinnoh-7" || championBeaten(p, "sinnoh")) ? waiting : null;
  if (story) {
    const status = trainerStatus(p, story.id);
    return { ...base, kind: "rival", title: displayName(story, p), subtitle: areaFor(story.area)?.name || story.area, pic: story.pic, needs: status.state === "locked" ? [{ label: status.reason, met: false }] : [], reward: ["Trainer rewards"], go: "explore", area: story.area };
  }
  const gym = sinnohTrainers.gyms.find((g) => !(p.badges || []).includes(g.badge));
  if (gym) {
    const left = gymTrainersLeft(p, gym.id).length;
    const city = areaFor(gym.area)?.name || gym.area;
    return { ...base, kind: "gym", title: gym.name, subtitle: `Gym ${gym.number} · ${city}`, pic: gym.pic, needs: left ? [{ label: `${left} Gym trainers first`, met: false }] : [], reward: [gym.badgeName], go: "explore", area: gym.area, gym: { number: gym.number, minTrainerLevel: 0, minDex: 0, left, city } };
  }
  if (!championBeaten(p, "sinnoh")) {
    const next = p.leagueRun?.active && p.leagueRun.region === "sinnoh" ? sinnohTrainers.league[p.leagueRun.step] : null;
    return { ...base, kind: "league", title: next ? displayName(next, p) : "Elite Four and Cynthia", subtitle: "Sinnoh Pokémon League", pic: next?.pic, needs: [{ label: "1 ticket a run", met: !!p.leagueRun?.active || p.simulated || p.tickets > 0 }], reward: ["Removes Sinnoh’s level cap", "Champion rewards"], go: "explore", area: "sinnoh-pokemon-league" };
  }
  const dex = dexProgress(p, "sinnoh");
  if (dex.caught < SINNOH_DEX_GOAL)
    return { ...base, kind: "dex", title: "Complete the Sinnoh Pokédex", subtitle: `${dex.caught} of ${SINNOH_DEX_GOAL} entries registered`, progress: { value: dex.caught, target: SINNOH_DEX_GOAL }, cap: null, go: "pokedex" };
  return { ...base, kind: "done", title: "Sinnoh journey complete", subtitle: "Keep exploring and working on your Journal.", cap: null };
}
// Platinum's 210 less the legendary and mythical entries, which come through their own research.
const SINNOH_DEX_GOAL = regionalDex("sinnoh").filter((id) => !["uxie", "mesprit", "azelf", "dialga", "palkia", "giratina", "heatran", "regigigas", "cresselia", "manaphy", "phione", "darkrai", "shaymin", "arceus"].includes(id)).length;
const REGIONS = { kanto, johto, hoenn, sinnoh };
export function nextGoal(
  p,
  region = p?.trackedRegion || p?.currentRegion || "kanto",
) {
  // A region the player has not opened is never tracked.
  const open = regionOpen(p, region) && REGIONS[region] ? region : "kanto";
  const goal = REGIONS[open](p);
  if (goal.kind === "league" && !p.leagueRun?.active) {
    const left = roadTrainersLeft(p, open);
    if (left.length) return { ...goal, kind: "road", title: "Clear Victory Road", subtitle: `${left.length} trainer${left.length === 1 ? "" : "s"} remaining`, area: left[0].area, needs: [], go: "explore" };
  }
  return goal;
}
