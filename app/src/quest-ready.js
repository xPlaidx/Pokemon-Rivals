import { allSpeciesResearch, allAreaMastery } from "../shared/field-research.js";
import { ROD_QUESTS, areaQuestsAt } from "../shared/area-quests.js";
import { oakRequestViews } from "../shared/oak-requests.js";
import { chainViews, questGoals, legendaryQuestsFor, hasCaughtLegend, permitStatus, ensureResearch } from "../shared/research-quests.js";
import { draftOf, perPlayer } from "./view-cache.js";

export const QUEST_SPECIES = {
  hnotes: "Treecko",
  htrail: "Wingull",
  hroad: "Mudkip",
  hcircuit: "Makuhita",
  hchampion: "Metagross",
  hevo: "Beautifly",
  hbaby: "Wynaut",
  catch: "Pidgey",
  defeat: "Rattata",
  explore: "Squirtle",
  daily: "Bulbasaur",
  types: "Eevee",
  sweep: "Spearow",
  specialist: "Jigglypuff",
  veteran: "Growlithe",
  marathon: "Nidoran♂",
  campaign: "Machop",
  survey: "Abra",
  water: "Psyduck",
  grass: "Oddish",
  bug: "Caterpie",
  flying: "Doduo",
  poisonground: "Sandshrew",
  elemental: "Pikachu",
  rarefind: "Mankey",
  normalfoe: "Meowth",
  level20: "Arcanine",
  level40: "Dragonair",
  idlecatch: "Slowpoke",
  collector: "Clefairy",
  typefocus: "Ivysaur",
  terrain: "Geodude",
  idlehaul: "Snorlax",
  notes: "Oddish",
  trail: "Pidgey",
  road: "Pikachu",
  rank: "Eevee",
  away: "Slowpoke",
  circuit: "Machop",
  sparkle: "Gyarados",
  eggstudy: "Chansey",
  incubatortrials: "Dratini",
  pnotes: "Bidoof",
  ptrail: "Starly",
  proad: "Cranidos",
  pcircuit: "Machop",
  pchampion: "Staraptor",
  psnotes: "Pachirisu",
  lcatch: "Snorlax",
  lbattle: "Machamp",
  lresearch: "Alakazam",
  lmaster: "Pidgeot",
  ljdex: "Togetic",
  ljbadges: "Ampharos",
  ljmaster: "Noctowl",
  lhdex: "Flygon",
  lhbadges: "Aggron",
  lhmaster: "Swellow",
  lhlegend: "Salamence",
  // Later goals (types, Tower, Safari, breeding, training and so on).
  "typesweep-w": "Squirtle",
  "typesweep-f": "Charmander",
  "typesweep-g": "Bulbasaur",
  elemfoe: "Magmar",
  rarefoe: "Hitmonlee",
  dualcatch: "Gyarados",
  freshface: "Ditto",
  landmark: "Onix",
  habitat: "Pidgeotto",
  catch30: "Kadabra",
  "region-johto": "Chikorita",
  "region-hoenn": "Treecko",
  "region-sinnoh": "Turtwig",
  nightshift: "Hoothoot",
  trainwin: "Machoke",
  towerrun: "Hitmonchan",
  safariday: "Kangaskhan",
  trainingday: "Machop",
  typetour: "Eevee",
  dualweek: "Gyarados",
  dexpush: "Oddish",
  evoweek: "Pidgeot",
  eggweek: "Chansey",
  gymgrind: "Onix",
  towerweek: "Hitmonlee",
  safariweek: "Tauros",
  shinywatch: "Magikarp",
  nightday: "Umbreon",
  sighting: "Abra",
  friends: "Meowth",
  xtypemaster: "Eevee",
  xtypescholar: "Ditto",
  xbattlestudy: "Machop",
  xtowerrecord: "Hitmonlee",
  xtowerbp: "Hitmonchan",
  xsafari: "Kangaskhan",
  xbreeding: "Togepi",
  xnatures: "Smeargle",
  xflawless: "Mew",
  xpokerus: "Pikachu",
  xfriendship: "Clefairy",
  xevtrain: "Machamp",
  xhyper: "Tauros",
  xberries: "Oddish",
  xballs: "Voltorb",
  xheld: "Meowth",
  xstarters: "Charizard",
  xroamers: "Raikou",
  xtutor: "Alakazam",
  xgauntlet: "Hitmontop",
  xsocial: "Chansey",
};
// Pictures that suit a quest better than a Pokémon: a trainer, a ball, Professor Oak or the
// player's own trainer picture. Anything not listed uses its Pokémon above.
export const QUEST_ART = {
  "viridian-bait-study": { species: "Caterpie" },
  "vermilion-fisherman": { species: "Magikarp" },
  "fuchsia-fishing-survey": { species: "Goldeen" },
  "celadon-eevee-team": { species: "Eevee" },
  // Generic quests rotate through a small list: which one shows changes with the day or week.
  catch: [
    { item: "basic" },
    ...["Pidgey", "Rattata", "Caterpie", "Oddish", "Spearow"].map(
      (species) => ({ species }),
    ),
  ],
  marathon: [
    { item: "great" },
    ...["Eevee", "Growlithe", "Snorlax", "Doduo"].map((species) => ({
      species,
    })),
  ],
  collector: [
    { item: "ultra" },
    ...["Clefairy", "Jigglypuff", "Abra", "Meowth"].map((species) => ({
      species,
    })),
  ],
  defeat: ["Rattata", "Machop", "Geodude", "Mankey", "Meowth"].map(
    (species) => ({ species }),
  ),
  veteran: ["Growlithe", "Arcanine", "Machop", "Mankey"].map((species) => ({
    species,
  })),
  campaign: ["Machop", "Mankey", "Spearow", "Rattata"].map((species) => ({
    species,
  })),
  explore: ["picnicker", "camper", "hiker", "youngster", "lass"].map(
    (trainer) => ({ trainer }),
  ),
  sweep: ["bug_catcher", "camper", "picnicker", "bird_keeper"].map(
    (trainer) => ({ trainer }),
  ),
  terrain: ["camper", "hiker", "fisherman", "picnicker"].map((trainer) => ({
    trainer,
  })),
  daily: { image: "professor-oak.png" },
  notes: { trainer: "pokemaniac" },
  trail: { trainer: "hiker" },
  road: { trainer: "leader_brock" },
  rank: { avatar: true },
  circuit: { trainer: "cooltrainer_m" },
  sparkle: { species: "Gyarados", shiny: true },
  snotes: { species: "Eevee", shiny: true },
  jsnotes: { species: "Togepi", shiny: true },
  hsnotes: { species: "Skitty", shiny: true },
  smaster: { species: "Mew", shiny: true },
  incubatortrials: { image: "professor-oak.png" },
};
const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
// `seed` picks from a rotating list (use the day or week key, so it stays the same all day).
export const questArt = (id, seed = "") => {
  const a = QUEST_ART[id];
  if (Array.isArray(a)) return a[hash(`${seed}:${id}`) % a.length];
  return a || { species: QUEST_SPECIES[id] || "Bulbasaur" };
};
// The same picture as one file path under emerald/ (for the reward popup), or the Pokémon to draw.
export function questSprite(id, avatarId, seed = "") {
  const a = questArt(id, seed);
  if (a.trainer) return { image: `trainers/${a.trainer}.png` };
  if (a.image) return { image: a.image };
  if (a.item)
    return {
      image: `items/${{ basic: "poke_ball", great: "great_ball", ultra: "ultra_ball" }[a.item] || "poke_ball"}.png`,
    };
  if (a.avatar)
    return {
      image: `avatars/${avatarId === "leaf" ? "leaf" : "red"}-portrait.png`,
    };
  return { species: a.species, shiny: !!a.shiny };
}

/** Objectives that are complete but not yet claimed, for both periods. */
export function readyGoals(p) {
  if (!p?.quests) return [];
  const copy = JSON.parse(JSON.stringify(p));
  return goalsOf(copy);
}
function goalsOf(copy) {
  return ["daily", "weekly"].flatMap((period) =>
    questGoals(copy, period)
      .filter(
        (g) =>
          g.value >= g.target && !copy.quests[period].claimed.includes(g.id),
      )
      .map((goal) => ({
        period,
        goal,
        key: `${copy.quests[period].key}:${goal.id}`,
      })),
  );
}

// Read-only views: badge/notification inspection must never mutate saves or grant rewards.
export function readyLongTermGoals(p) {
  if (!p) return [];
  return longTermOf(structuredClone(p));
}
function longTermOf(copy) {
  const field = [
    ...ROD_QUESTS.flatMap((r) => areaQuestsAt(copy, r.area)),
    ...areaQuestsAt(copy, "celadon-city"),
  ];
  // The next unclaimed lesson of each region's chain.
  const nextRods = ["kanto", "johto", "hoenn", "sinnoh"].map(
    (region) => field.find((q) => ROD_QUESTS.some((r) => r.id === q.id) && (q.region || "kanto") === region && !q.claimed)?.id,
  );
  return [
    ...allSpeciesResearch(copy).filter(v => v.ready > 0).map(v => ({ key: `species:${v.family}:${v.claimed}`, page: "goals", goal: { id: "species-research", title: `${v.family} research`, text: `${v.ready} reward${v.ready === 1 ? "" : "s"} ready`, value: v.rank, target: v.ranks, ready: true } })),
    ...allAreaMastery(copy).filter(v => v.ready > 0).map(v => ({ key: `mastery:${v.id}:${v.claimed}`, page: "goals", goal: { id: "area-mastery", title: `${v.name} mastery`, text: `${v.ready} reward${v.ready === 1 ? "" : "s"} ready`, value: v.percent, target: 100, ready: true } })),
    ...field
      .filter(
        (q) =>
          q.ready &&
          !q.claimed &&
          (!ROD_QUESTS.some((r) => r.id === q.id) || nextRods.includes(q.id)),
      )
      .map((goal) => ({ goal, key: `field:${goal.id}`, page: "goals" })),
    ...chainViews(copy)
      .filter((c) => c.ready)
      .map((goal) => ({
        goal,
        key: `chain:${goal.id}:${goal.claimed}`,
        page: "goals",
      })),
  ];
}
// Oak’s ticket supplies live on the Research screen (Field Research), not in Goals.
export const readyResearchField = (p) => (p ? areaQuestsAt(p, "pallet-town").filter((q) => q.ready && !q.claimed).map((goal) => ({ goal, key: `field:${goal.id}`, page: "research-points" })) : []);
export function readyOakRequests(p, now = Date.now()) {
  return p
    ? oakRequestsOf(structuredClone(p), now)
    : [];
}
const oakRequestsOf = (copy, now) => oakRequestViews(copy, now).filter((r) => r.done && !r.claimed);

// The same three for screens, which ask on every draw: worked out once per player object (never changed in place by the
// screens), on one shared copy. See view-cache.js.
export const shownReadyGoals = (p) => (p?.quests ? perPlayer(p, "readyGoals", () => goalsOf(draftOf(p))) : []);
export const shownReadyLongTermGoals = (p) => (p ? perPlayer(p, "readyLongTermGoals", () => longTermOf(draftOf(p))) : []);
export const shownReadyResearchField = (p) => (p ? perPlayer(p, "readyResearchField", () => readyResearchField(p)) : []);
export const shownReadyOakRequests = (p) => (p ? perPlayer(p, "readyOakRequests", () => oakRequestsOf(draftOf(p), Date.now())) : []);


/** New legendary investigations whose permit research is complete. Caught
 * legendaries remain rematchable, but do not permanently mark Home as ready. */
export function readyLegendaryInvestigations(p, now = Date.now()) {
  if (!p?.quests) return [];
  return perPlayer(p, "readyLegendaryInvestigations", () => {
    const copy = draftOf(p, now), q = ensureResearch(copy, now);
    return legendaryQuestsFor(copy).filter(({ id }) =>
      q.legends[id]?.discovered &&
      q.legends[id]?.firstClaimed &&
      !hasCaughtLegend(copy, id) &&
      !permitStatus(copy, id, now));
  }, now);
}
