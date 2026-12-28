// Journal chains for the newer long-term goals: types, battles, the Tower, the Safari Zone, breeding, training,
// balls, held items, starters, roamers, tutoring, rematches and friends. Like the other chains they are lifetime ladders:
// a step opens when the value reaches its target. Counters that only the newer game versions keep (hyper training,
// Pokérus, Safari catches and so on) start counting from this update; everything else reads what the save already holds.
import { regionChampion } from "./region-content.js";
import { friendshipOf, MAX_FRIENDSHIP } from "./friendship.js";
import { STAT_KEYS } from "./individuals.js";
import { counters, ballsUsed } from "./research-extra.js";

export const TYPES = ["Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground", "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel"];
export const STARTER_IDS = [
  "bulbasaur", "charmander", "squirtle", "chikorita", "cyndaquil", "totodile", "treecko", "torchic", "mudkip", "turtwig", "chimchar", "piplup",
  "venusaur", "charizard", "blastoise", "meganium", "typhlosion", "feraligatr", "sceptile", "blaziken", "swampert", "torterra", "infernape", "empoleon",
];
export const ROAMER_IDS = ["raikou", "entei", "suicune", "latias", "latios", "mesprit", "cresselia"];

const life = (p, key) => counters(p, "life")[key] || 0;
const party = (p) => p.party || [];
const bigPaid = [
  { great: 4, research: 60 },
  { great: 6, research: 140, ultra: 3 },
  { great: 8, research: 280, tickets: 1, ultra: 6 },
  { great: 12, research: 500, tickets: 2, ultra: 10, egg: "uncommon" },
];
const chain = (id, title, blurb, species, value, targets, say, extra = {}) => ({
  id,
  title,
  blurb,
  species,
  value,
  ...extra,
  steps: targets.map((target, i) => ({ target, text: say(target), rewards: bigPaid[Math.min(i, bigPaid.length - 1)] })),
});
const n = (v) => v.toLocaleString("en-US");
const kantoChampion = (p) => !!p.simulated || regionChampion(p, "kanto");
const noGuest = (p) => !p.guest && !p.simulated;

const typeTotals = (p) => p.quests?.totals?.byType || {};
const defeatTotals = (p) => p.quests?.totals?.defeatByType || {};
const berries = (p) => Object.entries(p.itemUsage || {}).reduce((total, [id, count]) => total + (id.endsWith("berry") ? count : 0), 0);
const hatchedSpecies = (p) => Object.values(p.speciesLog || {}).filter((row) => (row?.hatched || 0) > 0).length;
const caughtIds = (p) => new Set(p.pokedex?.caught || []);

export const EXTRA_CHAINS = [
  chain("xtypemaster", "Type Mastery", "Catch 50 or more Pokémon of many different types.", "Eevee", (p) => TYPES.filter((t) => (typeTotals(p)[t] || 0) >= 50).length, [3, 6, 10, 17], (t) => `Catch 50 Pokémon of ${t} different types.`),
  chain("xtypescholar", "Type Scholar", "Catch Pokémon of every type, over and over.", "Ditto", (p) => Math.min(...TYPES.map((t) => typeTotals(p)[t] || 0)), [1, 5, 10, 25], (t) => `Catch ${t} Pokémon of every one of the 17 types.`, { region: "johto" }),
  chain("xbattlestudy", "Battle Study", "Defeat many Pokémon of one type.", "Machop", (p) => Math.max(0, ...Object.values(defeatTotals(p))), [50, 200, 500, 1500], (t) => `Defeat ${n(t)} Pokémon of one type.`),
  chain("xtowerrecord", "Tower Record", "Win battles in a row at the Battle Tower.", "Hitmonlee", (p) => p.tower?.best || 0, [7, 14, 35, 70], (t) => `Win ${t} Battle Tower battles in a row.`, { requires: kantoChampion }),
  chain("xtowerbp", "Battle Points", "Earn Battle Points at the Battle Tower.", "Hitmonchan", (p) => life(p, "bpEarned"), [100, 500, 2000, 5000], (t) => `Earn ${n(t)} Battle Points.`, { requires: kantoChampion }),
  chain("xsafari", "Safari Collector", "Catch Pokémon in the Safari Zone.", "Kangaskhan", (p) => life(p, "safari"), [10, 30, 100, 250], (t) => `Catch ${n(t)} Pokémon in the Safari Zone.`),
  chain("xbreeding", "Breeding Journal", "Hatch many different species.", "Togepi", hatchedSpecies, [5, 15, 40, 100], (t) => `Hatch ${t} different species.`),
  chain("xnatures", "Nature Collection", "Own Pokémon of every Nature.", "Smeargle", (p) => new Set(party(p).map((c) => c.nature).filter(Boolean)).size, [5, 12, 20, 25], (t) => `Own Pokémon with ${t} different Natures.`),
  chain("xflawless", "Flawless Stats", "Own Pokémon with all six IVs at 31.", "Mew", (p) => party(p).filter((c) => STAT_KEYS.every((k) => (c.ivs?.[k] ?? 0) >= 31)).length, [1, 5, 15, 40], (t) => `Own ${t} Pokémon with perfect IVs.`),
  chain("xpokerus", "Pokérus Carrier", "Catch Pokérus and spread it around.", "Pikachu", (p) => life(p, "pokerus"), [1, 5, 20, 50], (t) => (t === 1 ? "Have a Pokémon catch Pokérus." : `Have ${t} Pokémon catch Pokérus.`)),
  chain("xfriendship", "Friendship Study", "Raise Pokémon to maximum friendship.", "Clefairy", (p) => party(p).filter((c) => friendshipOf(c) >= MAX_FRIENDSHIP).length, [1, 5, 10, 25], (t) => `Own ${t} Pokémon at maximum friendship.`),
  chain("xevtrain", "EV Training", "Train Pokémon until two stats reach 252 EVs.", "Machamp", (p) => party(p).filter((c) => STAT_KEYS.filter((k) => (c.evs?.[k] || 0) >= 252).length >= 2).length, [1, 5, 20, 50], (t) => `Own ${t} Pokémon with two stats at 252 EVs.`),
  chain("xhyper", "Hyper Training", "Hyper train Pokémon with Bottle Caps.", "Tauros", (p) => life(p, "hyper"), [1, 5, 20, 50], (t) => `Hyper train ${t} times.`),
  chain("xberries", "Berry Study", "Use berries on your Pokémon.", "Oddish", berries, [25, 100, 250, 500], (t) => `Use ${t} berries.`),
  chain("xballs", "Ball Collector", "Catch Pokémon with different kinds of Poké Ball.", "Voltorb", ballsUsed, [5, 10, 15, 20], (t) => `Catch Pokémon using ${t} different balls.`),
  chain("xheld", "Held-Item Hunter", "Catch wild Pokémon that are holding an item.", "Meowth", (p) => life(p, "heldCatches"), [5, 20, 50, 100], (t) => `Catch ${t} wild Pokémon that held an item.`),
  chain("xstarters", "Starter Hall", "Register every region's starters and their final forms.", "Charizard", (p) => STARTER_IDS.filter((id) => caughtIds(p).has(id)).length, [3, 6, 12, 24], (t) => `Register ${t} starter Pokémon and their final forms.`),
  chain("xroamers", "Roamer Tracker", "Catch the roaming legendaries.", "Raikou", (p) => ROAMER_IDS.filter((id) => (p.quests?.caughtLegends || []).includes(id)).length, [1, 3, 5, 7], (t) => `Catch ${t} roaming legendary Pokémon.`, { region: "johto" }),
  chain("xtutor", "Move Tutor", "Teach your Pokémon new moves with TMs.", "Alakazam", (p) => life(p, "tmsTaught"), [5, 15, 40, 100], (t) => `Teach ${t} TM moves.`),
  chain("xgauntlet", "Trainer Gauntlet", "Beat trainers you have already beaten.", "Hitmontop", (p) => life(p, "rematches"), [5, 15, 40, 100], (t) => `Win ${t} trainer rematches.`),
  chain("xsocial", "Friends and Trades", "Battle and trade with other trainers.", "Chansey", (p) => life(p, "friendBattles") + life(p, "trades"), [1, 10, 30, 100], (t) => (t === 1 ? "Finish a friend battle or a trade." : `Finish ${t} friend battles or trades.`), { requires: noGuest }),
];
