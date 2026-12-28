// Sinnoh's Journal chains (hidden until Sinnoh opens) and the Trainer Rank steps for Lv. 151-200, mirroring the
// other later regions' rewards: Gym Road and Circuit pay Pokédollars, the rest research.
import sinnohDex from "./data/sinnoh-dex.json" with { type: "json" };
import sinnohTrainers from "./data/sinnoh-trainers.json" with { type: "json" };
import { areaFor, areasOf } from "./expeditions.js";
import { badgeCountIn } from "./trainer-progress.js";
import { shinyDexIds } from "./shiny-dex.js";

const DEX = new Set(sinnohDex.species);
const GYM_IDS = new Set([...sinnohTrainers.gyms.map((g) => g.id), ...Object.values(sinnohTrainers.gymTrainers).flatMap((list) => list.map((t) => t.id))]);
const caught = (p) => (p.pokedex?.caught || []).filter((id) => DEX.has(id)).length;
const places = (p) => new Set((p.quests?.totals?.areas || []).filter((a) => areaFor(a)?.region === "sinnoh")).size;
const wins = (p) => Object.entries(p.trainerBattles?.trainers || {}).filter(([id, row]) => GYM_IDS.has(id) && (row?.wins || 0) > 0).length;
const story = (p) =>
  (p.trainerBattles?.rival?.done || []).filter((id) => /^rival-sinnoh-[1-6]$/.test(id)).length +
  (p.regionChampions?.includes("sinnoh") || p.trainerBattles?.rival?.done?.includes("champion-sinnoh") ? 1 : 0) +
  (p.trainerBattles?.rival?.done?.includes("rival-sinnoh-7") ? 1 : 0);
// Places with wild Pokémon: the ones that can be explored.
const WILD_PLACES = areasOf("sinnoh").filter((a) => a.tables.length).length;
// Platinum's 210 less its legendary and mythical entries.
const REGULAR_ENTRIES = shinyDexIds("sinnoh").length;
const chain = (id, title, blurb, species, value, steps) => ({ id, region: "sinnoh", title, blurb, species, value, steps });
const step = (target, text, rewards) => ({ target, text, rewards });

export const SINNOH_CHAINS = [
  chain("pnotes", "Sinnoh Field Notes", "Register Pokémon in the Sinnoh Pokédex.", "Bidoof", caught, [
    step(25, "Register 25 Pokémon from the Sinnoh Pokédex.", { great: 3, research: 40 }),
    step(50, "Register 50 Pokémon from the Sinnoh Pokédex.", { great: 4, research: 80, ultra: 2 }),
    step(100, "Register 100 Pokémon from the Sinnoh Pokédex.", { great: 6, research: 150, tickets: 1, ultra: 4, egg: "uncommon" }),
    step(150, "Register 150 Pokémon from the Sinnoh Pokédex.", { great: 10, research: 300, tickets: 2, ultra: 8 }),
    step(REGULAR_ENTRIES, "Register every Sinnoh Pokédex entry that is not legendary.", { great: 15, research: 600, tickets: 3, ultra: 15, master: 1, egg: "legendary" }),
  ]),
  chain("ptrail", "Sinnoh Trailblazer", "Explore Sinnoh's places.", "Starly", places, [
    step(10, "Explore 10 places in Sinnoh.", { balls: 5, research: 30 }),
    step(20, "Explore 20 places in Sinnoh.", { great: 3, research: 60 }),
    step(35, "Explore 35 places in Sinnoh.", { great: 5, research: 120, tickets: 1, ultra: 3 }),
    step(50, "Explore 50 places in Sinnoh.", { great: 8, research: 250, tickets: 2, ultra: 5 }),
    step(WILD_PLACES, "Explore every place in Sinnoh with wild Pokémon.", { great: 12, research: 420, tickets: 3, ultra: 10, egg: "rare" }),
  ]),
  chain("proad", "Sinnoh Gym Road", "Earn Sinnoh's badges.", "Cranidos", (p) => (p.simulated ? 8 : badgeCountIn(p, "sinnoh")), [
    step(1, "Earn your first Sinnoh badge.", { great: 3, research: 110 }),
    step(2, "Earn 2 Sinnoh badges.", { great: 4, research: 170 }),
    step(4, "Earn 4 Sinnoh badges.", { great: 6, research: 280, tickets: 1, ultra: 3 }),
    step(6, "Earn 6 Sinnoh badges.", { great: 8, research: 420, tickets: 2, ultra: 5, egg: "rare" }),
    step(8, "Earn all 8 Sinnoh badges.", { great: 15, research: 840, tickets: 3, ultra: 12 }),
  ]),
  chain("pcircuit", "Sinnoh Circuit", "Beat Sinnoh's Gyms.", "Machop", wins, [
    step(5, "Beat 5 Gym trainers or leaders in Sinnoh.", { great: 3, research: 80 }),
    step(15, "Beat 15 Gym trainers or leaders in Sinnoh.", { great: 5, research: 170, ultra: 3 }),
    step(30, "Beat 30 Gym trainers or leaders in Sinnoh.", { great: 8, research: 340, tickets: 1, ultra: 6 }),
    step(GYM_IDS.size, "Beat every Gym trainer and leader in Sinnoh.", { great: 12, research: 700, tickets: 2, ultra: 10, egg: "uncommon" }),
  ]),
  chain("pchampion", "Sinnoh Story", "Barry and the League.", "Staraptor", (p) => (p.simulated ? 8 : story(p)), [
    step(3, "Beat Barry three times.", { great: 5, research: 120 }),
    step(6, "Beat Barry six times.", { great: 8, research: 250, tickets: 1, ultra: 4 }),
    step(7, "Become Champion of Sinnoh.", { ultra: 10, research: 400, tickets: 2 }),
    step(8, "Beat Barry's last battle.", { ultra: 12, research: 630, tickets: 3, egg: "rare" }),
  ]),
];
export const SINNOH_MONEY_CHAINS = ["proad", "pcircuit"];
export const SINNOH_RANK_STEPS = [160, 170, 180, 190, 200].map((target, i) => ({
  region: "sinnoh",
  target,
  text: `Reach Trainer Lv. ${target}.`,
  rewards: [{ great: 6, research: 100 }, { great: 8, research: 160, tickets: 1, ultra: 4 }, { great: 10, research: 260, tickets: 2, ultra: 6 }, { great: 12, research: 400, tickets: 2, ultra: 8 }, { great: 15, research: 680, tickets: 3, ultra: 15, egg: "legendary" }][i],
}));
