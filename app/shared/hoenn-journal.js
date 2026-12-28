// Hoenn's Rivals objectives use Emerald's Dex/trainer catalog and existing reward rules.
import dex from "./data/hoenn-dex.json" with { type: "json" };
import trainers from "./data/hoenn-trainers.json" with { type: "json" };
import { areasOf } from "./expeditions.js";
import { badgeCountIn } from "./trainer-progress.js";
import { speciesData } from "./game-data.js";
import { regionOpen } from "./region-content.js";
const fieldDex = new Set(dex.species.slice(0, dex.fieldEntries));
const trainerIds = new Set(
  [...trainers.gyms, ...Object.values(trainers.gymTrainers).flat()].map(
    (t) => t.id,
  ),
);
const places = new Set(
  areasOf("hoenn")
    .filter((a) => a.tables.length)
    .map((a) => a.id),
);
const state = (p) => ((p.quests ??= {}).hoenn ??= { evolved: [], babies: [] });
export const hoennFieldCaught = (p) =>
  (p.pokedex?.caught || []).filter((id) => fieldDex.has(id)).length;
export const hoennDexCaught = (p) => {
  const caught = new Set(p.pokedex?.caught || []);
  return dex.species.filter((id) => caught.has(id)).length;
};
export function noteHoennEvolution(p, to) {
  const s = speciesData(to);
  if (
    regionOpen(p, "hoenn") &&
    s?.number >= 252 &&
    s.number <= 386 &&
    !state(p).evolved.includes(s.id)
  )
    state(p).evolved.push(s.id);
}
export function noteHoennHatch(p, species) {
  const id = speciesData(species)?.id;
  if (
    regionOpen(p, "hoenn") &&
    ["azurill", "wynaut"].includes(id) &&
    !state(p).babies.includes(id)
  )
    state(p).babies.push(id);
}
const reward = (research, n = 3) => ({ great: n, research });
// Keep the existing Rivals chain curve: the last two steps include Ultra Balls.
const chain = (id, title, blurb, species, value, steps) => ({
  id,
  region: "hoenn",
  title,
  blurb,
  species,
  value,
  steps: steps.map((step, i) => ({
    ...step,
    rewards: {
      ...step.rewards,
      ...(i >= steps.length - 2
        ? { ultra: i === steps.length - 1 ? 12 : 5 }
        : {}),
    },
  })),
});
export const HOENN_CHAINS = [
  chain(
    "hnotes",
    "Hoenn Field Notes",
    "Complete the full 202-entry Hoenn Pokédex, including Jirachi and Deoxys.",
    "Treecko",
    hoennDexCaught,
    [25, 50, 100, 150, dex.species.length].map((target, i) => ({
      target,
      text: i === 4 ? "Complete the Hoenn Pokédex." : `Register ${target} Hoenn Pokédex entries.`,
      rewards: {
        ...reward([60, 120, 240, 420, 700][i], 3 + i * 2),
        ...(i === 4 ? { master: 1, egg: "legendary", tickets: 3, items: { shinycharm: 1 } } : {}),
      },
    })),
  ),
  chain(
    "htrail",
    "Hoenn Trailblazer",
    "Explore Hoenn’s wild destinations.",
    "Wingull",
    (p) =>
      new Set((p.quests?.totals?.areas || []).filter((id) => places.has(id)))
        .size,
    [10, 25, 40, places.size].map((target, i) => ({
      target,
      text: `Explore ${target} different wild destinations in Hoenn.`,
      rewards: reward([60, 140, 280, 500][i], 3 + i * 2),
    })),
  ),
  chain(
    "hroad",
    "Hoenn Gym Road",
    "Earn Hoenn’s eight badges.",
    "Mudkip",
    (p) => badgeCountIn(p, "hoenn"),
    [1, 2, 4, 6, 8].map((target, i) => ({
      target,
      text: `Earn ${target} Hoenn badge${target === 1 ? "" : "s"}.`,
      rewards: reward([120, 180, 300, 450, 900][i], 3 + i * 2),
    })),
  ),
  chain(
    "hcircuit",
    "Hoenn Circuit",
    "Defeat Hoenn’s Gym trainers and leaders.",
    "Makuhita",
    (p) =>
      Object.entries(p.trainerBattles?.trainers || {}).filter(
        ([id, row]) => trainerIds.has(id) && row.wins > 0,
      ).length,
    [10, 25, 45, trainerIds.size].map((target, i) => ({
      target,
      text: `Defeat ${target} different Hoenn Gym trainers and leaders.`,
      rewards: reward([100, 220, 420, 800][i], 3 + i * 2),
    })),
  ),
  chain(
    "hchampion",
    "Hoenn Champion",
    "Face May, Wally, Wallace and Steven.",
    "Metagross",
    (p) => {
      const done = new Set(p.trainerBattles?.rival?.done || []);
      return (
        trainers.rival.filter((t) => done.has(t.id)).length +
        (done.has("champion-hoenn") || p.regionChampions?.includes("hoenn")
          ? 1
          : 0) +
        trainers.post.filter((t) => done.has(t.id)).length
      );
    },
    [2, 5, 7, 8, 9].map((target, i) => ({
      target,
      text: [
        "Complete 2 Hoenn rival battles.",
        "Complete 5 Hoenn rival battles.",
        "Win all 7 pre-League Hoenn rival battles.",
        "Become Champion of Hoenn.",
        "Defeat Steven after becoming Champion.",
      ][i],
      rewards: {
        ...reward([120, 220, 360, 600, 900][i], 4 + i * 2),
        ...(i === 4 ? { egg: "rare", tickets: 3 } : {}),
      },
    })),
  ),
  chain(
    "hevo",
    "Hoenn Evolution Study",
    "Evolve into different Hoenn-native Pokémon.",
    "Beautifly",
    (p) => p.quests?.hoenn?.evolved?.length || 0,
    [3, 8, 15, 25].map((target, i) => ({
      target,
      text: `Evolve into ${target} different Hoenn-native Pokémon.`,
      rewards: reward([100, 220, 380, 600][i], 3 + i * 2),
    })),
  ),
  chain(
    "hbaby",
    "Hoenn Incense Study",
    "Hatch Azurill and Wynaut.",
    "Wynaut",
    (p) => p.quests?.hoenn?.babies?.length || 0,
    [1, 2].map((target, i) => ({
      target,
      text:
        target === 1
          ? "Hatch Azurill or Wynaut."
          : "Hatch both Azurill and Wynaut.",
      rewards: {
        ...reward([160, 400][i], 4 + i * 3),
        egg: i ? "rare" : "uncommon",
      },
    })),
  ),
];
export const HOENN_RANK_STEPS = [110, 120, 130, 140, 150].map((target, i) => ({
  region: "hoenn",
  target,
  text: `Reach Trainer Lv. ${target}.`,
  rewards: {
    ...reward([160, 240, 360, 520, 800][i], 8 + i * 2),
    ultra: [4, 6, 8, 10, 15][i],
    ...(i === 4 ? { egg: "legendary", tickets: 3 } : {}),
  },
}));
export const HOENN_MONEY_CHAINS = ["hroad", "hcircuit"];
