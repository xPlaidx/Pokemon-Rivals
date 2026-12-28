// Johto's Journal chains (hidden until Johto opens), the counters they read, and the Trainer Rank steps for Lv. 51-100.
// Research per Johto chain set: about 8,350 RP in all (Field Notes 1,170, Trailblazer 880, Champion 1,400, Time of Day 1,100,
// Evolution 1,100, Babies 1,100, Trainer Rank 1,600); Gym Road and Circuit pay Pokédollars like Kanto's. See the audit document.
import johtoDex from "./data/johto-dex.json" with { type: "json" };
import johtoTrainers from "./data/johto-trainers.json" with { type: "json" };
import { areaFor } from "./expeditions.js";
import { badgeCountIn, trainerLevel } from "./trainer-progress.js";
import { speciesData } from "./game-data.js";
import { timeOfDayFor } from "./time-of-day.js";

const JOHTO_DEX = new Set(johtoDex.species);
// The baby Pokémon: Togepi is Johto's own, the rest are Gen II babies of Kanto species.
export const BABY_POKEMON = ["pichu", "cleffa", "igglybuff", "togepi", "tyrogue", "smoochum", "elekid", "magby"];
const JOHTO_TRAINER_IDS = new Set([
  ...johtoTrainers.gyms.map((g) => g.id),
  ...Object.values(johtoTrainers.gymTrainers).flatMap((list) => list.map((t) => t.id)),
]);
// ── Counters (kept on p.quests.johto, only ever added to) ──
const state = (p) => ((p.quests ??= {}).johto ??= { tod: { morning: 0, day: 0, night: 0 }, babies: [], evolved: [] });
// A catch in a Johto place counts for the part of the player's own day it happened in.
export function noteJohtoCatch(p, areaId, now = Date.now()) {
  if (areaFor(areaId)?.region !== "johto") return;
  state(p).tod[timeOfDayFor(p, now)]++;
}
export function noteBabyHatched(p, species) {
  const id = speciesData(species)?.id;
  if (id && BABY_POKEMON.includes(id) && !state(p).babies.includes(id)) state(p).babies.push(id);
}
// Evolving into a Gen II species (including the Gen II evolutions of Kanto species) counts once per species.
export function noteEvolved(p, to) {
  const s = speciesData(to);
  if (s && s.number >= 152 && s.number <= 251 && !state(p).evolved.includes(s.id)) state(p).evolved.push(s.id);
}
const johtoCaught = (p) => (p.pokedex?.caught || []).filter((id) => JOHTO_DEX.has(id)).length;
const johtoPlaces = (p) => new Set((p.quests?.totals?.areas || []).filter((a) => areaFor(a)?.region === "johto")).size;
const johtoWins = (p) => Object.entries(p.trainerBattles?.trainers || {}).filter(([id, row]) => JOHTO_TRAINER_IDS.has(id) && (row?.wins || 0) > 0).length;
const rivalStages = (p) => (p.trainerBattles?.rival?.done || []).filter((id) => /^rival-johto-\d$/.test(id)).length;
const champion = (p) => ((p.trainerBattles?.rival?.done || []).includes("champion-johto") || (p.regionChampions || []).includes("johto") ? 1 : 0);

export const JOHTO_CHAINS = [
  {
    id: "jnotes",
    region: "johto",
    title: "Johto Field Notes",
    blurb: "Register Pokémon in the Johto Pokédex.",
    species: "Sentret",
    value: johtoCaught,
    steps: [
      { target: 25, text: "Register 25 Pokémon from the Johto Pokédex.", rewards: { great: 3, research: 40 } },
      { target: 50, text: "Register 50 Pokémon from the Johto Pokédex.", rewards: { great: 4, research: 80, ultra: 2 } },
      { target: 100, text: "Register 100 Pokémon from the Johto Pokédex.", rewards: { great: 6, research: 150, tickets: 1, ultra: 4, egg: "uncommon" } },
      { target: 200, text: "Register 200 Pokémon from the Johto Pokédex.", rewards: { great: 10, research: 300, tickets: 2, ultra: 8 } },
      { target: 251, text: "Complete the Johto Pokédex.", rewards: { great: 15, research: 600, tickets: 3, items: { shinycharm: 1 }, ultra: 15, master: 1, egg: "legendary" } },
    ],
  },
  {
    id: "jtrail",
    region: "johto",
    title: "Johto Trailblazer",
    blurb: "Explore Johto's places.",
    species: "Hoothoot",
    value: johtoPlaces,
    steps: [
      { target: 10, text: "Explore 10 places in Johto.", rewards: { balls: 5, research: 30 } },
      { target: 20, text: "Explore 20 places in Johto.", rewards: { great: 3, research: 60 } },
      { target: 35, text: "Explore 35 places in Johto.", rewards: { great: 5, research: 120, tickets: 1, ultra: 3 } },
      { target: 50, text: "Explore 50 places in Johto.", rewards: { great: 8, research: 250, tickets: 2, ultra: 5 } },
      { target: 63, text: "Explore every place in Johto.", rewards: { great: 12, research: 420, tickets: 3, ultra: 10, egg: "rare" } },
    ],
  },
  {
    id: "jroad",
    region: "johto",
    title: "Johto Gym Road",
    blurb: "Earn Johto's eight Gym badges.",
    species: "Totodile",
    value: (p) => (p.simulated ? 8 : badgeCountIn(p, "johto")),
    steps: [
      { target: 1, text: "Earn your first Johto badge.", rewards: { great: 3, research: 110 } },
      { target: 2, text: "Earn 2 Johto badges.", rewards: { great: 4, research: 170 } },
      { target: 4, text: "Earn 4 Johto badges.", rewards: { great: 6, research: 280, tickets: 1, ultra: 3 } },
      { target: 6, text: "Earn 6 Johto badges.", rewards: { great: 8, research: 420, tickets: 2, ultra: 5, egg: "rare" } },
      { target: 8, text: "Earn all 8 Johto badges.", rewards: { great: 15, research: 840, tickets: 3, ultra: 12 } },
    ],
  },
  {
    id: "jcircuit",
    region: "johto",
    title: "Johto Circuit",
    blurb: "Beat Johto's Gym trainers and leaders.",
    species: "Marill",
    value: johtoWins,
    steps: [
      { target: 5, text: "Beat 5 trainers in Johto.", rewards: { great: 3, research: 80 } },
      { target: 10, text: "Beat 10 trainers in Johto.", rewards: { great: 5, research: 170, ultra: 3 } },
      { target: 20, text: "Beat 20 trainers in Johto.", rewards: { great: 8, research: 340, tickets: 1, ultra: 6 } },
      { target: 36, text: "Beat every Gym trainer and leader in Johto.", rewards: { great: 12, research: 700, tickets: 2, ultra: 10, egg: "uncommon" } },
    ],
  },
  {
    id: "jchampion",
    region: "johto",
    title: "Johto Champion",
    blurb: "Face Silver and the Johto League.",
    species: "Dragonite",
    value: (p) => (p.simulated ? 8 : rivalStages(p) + champion(p)),
    steps: [
      { target: 3, text: "Beat Silver three times.", rewards: { great: 5, research: 120 } },
      { target: 6, text: "Beat Silver six times.", rewards: { great: 8, research: 250, tickets: 1, ultra: 4 } },
      { target: 7, text: "Become Champion of Johto.", rewards: { ultra: 10, research: 400, tickets: 2 } },
      { target: 8, text: "Beat Silver's last battle.", rewards: { ultra: 12, research: 630, tickets: 3, egg: "rare" } },
    ],
  },
  {
    id: "jtod",
    region: "johto",
    title: "Time of Day Study",
    blurb: "Catch Pokémon in Johto in the morning, by day and at night.",
    species: "Umbreon",
    value: (p) => {
      const t = p.quests?.johto?.tod;
      return t ? Math.min(t.morning, t.day, t.night) : 0;
    },
    steps: [
      { target: 3, text: "Catch 3 Pokémon in Johto in each part of the day.", rewards: { great: 4, research: 100 } },
      { target: 10, text: "Catch 10 Pokémon in Johto in each part of the day.", rewards: { great: 6, research: 200, ultra: 3 } },
      { target: 25, text: "Catch 25 Pokémon in Johto in each part of the day.", rewards: { great: 8, research: 300, tickets: 1, ultra: 5 } },
      { target: 50, text: "Catch 50 Pokémon in Johto in each part of the day.", rewards: { great: 12, research: 500, tickets: 2, ultra: 10, egg: "uncommon" } },
    ],
  },
  {
    id: "jevo",
    region: "johto",
    title: "Evolution Research",
    blurb: "Evolve into Gen II Pokémon, including the new forms of Kanto's.",
    species: "Espeon",
    value: (p) => p.quests?.johto?.evolved?.length || 0,
    steps: [
      { target: 3, text: "Evolve into 3 different Gen II Pokémon.", rewards: { great: 4, research: 80 } },
      { target: 6, text: "Evolve into 6 different Gen II Pokémon.", rewards: { great: 6, research: 160, ultra: 3 } },
      { target: 10, text: "Evolve into 10 different Gen II Pokémon.", rewards: { great: 8, research: 320, tickets: 1, ultra: 5 } },
      { target: 15, text: "Evolve into 15 different Gen II Pokémon.", rewards: { great: 12, research: 540, tickets: 2, ultra: 10 } },
    ],
  },
  {
    id: "jbaby",
    region: "johto",
    title: "Baby Pokémon Study",
    blurb: "Hatch Pichu, Cleffa, Togepi and the other baby Pokémon.",
    species: "Togepi",
    value: (p) => p.quests?.johto?.babies?.length || 0,
    steps: [
      { target: 2, text: "Hatch 2 different baby Pokémon.", rewards: { great: 4, research: 80 } },
      { target: 4, text: "Hatch 4 different baby Pokémon.", rewards: { great: 6, research: 160, ultra: 3 } },
      { target: 6, text: "Hatch 6 different baby Pokémon.", rewards: { great: 8, research: 320, tickets: 1, ultra: 5 } },
      { target: 8, text: "Hatch all 8 baby Pokémon.", rewards: { great: 12, research: 540, tickets: 2, ultra: 10, egg: "rare" } },
    ],
  },
];
// Trainer Rank continues past Lv. 50 once Johto is open (Trainer levels run 51-100 there).
export const JOHTO_RANK_STEPS = [
  { region: "johto", target: 60, text: "Reach Trainer Lv. 60.", rewards: { great: 6, research: 100 } },
  { region: "johto", target: 70, text: "Reach Trainer Lv. 70.", rewards: { great: 8, research: 160, tickets: 1, ultra: 4 } },
  { region: "johto", target: 80, text: "Reach Trainer Lv. 80.", rewards: { great: 10, research: 260, tickets: 2, ultra: 6 } },
  { region: "johto", target: 90, text: "Reach Trainer Lv. 90.", rewards: { great: 12, research: 400, tickets: 2, ultra: 8 } },
  { region: "johto", target: 100, text: "Reach Trainer Lv. 100.", rewards: { great: 15, research: 680, tickets: 3, ultra: 15, egg: "legendary" } },
];
export const JOHTO_MONEY_CHAINS = ["jroad", "jcircuit"];
