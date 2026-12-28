// Trainer ID pins: major achievements you pin to your card (region Champion, all badges, shinies, Pokédex milestones,
// the Battle Tower). Pins cannot be bought: each is earned, then you choose which ones to show (up to MAX_PINS).
import { grandChampion } from "./trainers.js";
import { shinyTotal } from "./shiny-dex.js";
import { trainerPokedex } from "./trainer-pokedex.js";
import { trainerLevel } from "./trainer-progress.js";
import { regionBadgeCount, regionBadges } from "./region-progress.js";
import { regionChampion, regionOpen } from "./region-content.js";

export const MAX_PINS = 6;
// tone: the enamel color; icon: a name from the Icon set (src/art.jsx).
const champion = (region, name) => ({
  id: `champion-${region}`,
  name: `${name} Champion`,
  group: "Champions",
  tone: "gold",
  icon: "star",
  text: `Beat the ${name} Elite Four and Champion.`,
  earned: (p) => regionChampion(p, region),
  visible: (p) => regionOpen(p, region),
});
const badges = (region, name) => ({
  id: `badges-${region}`,
  name: `${name} Badges`,
  group: "Badges",
  tone: "silver",
  icon: "shield",
  text: `Earn all eight ${name} Gym badges.`,
  earned: (p) => regionBadgeCount(p, region) >= regionBadges(region).length,
  progress: (p) => `${regionBadgeCount(p, region)} / ${regionBadges(region).length}`,
  visible: (p) => regionOpen(p, region),
});
const shinies = (n, name, tone = "pink") => ({
  id: `shiny-${n}`,
  name,
  group: "Shinies",
  tone,
  icon: "shiny",
  text: n === 1 ? "Own a shiny Pokémon." : `Own shiny Pokémon of ${n} different species.`,
  earned: (p) => shinyTotal(p) >= n,
  progress: (p) => `${Math.min(shinyTotal(p), n)} / ${n}`,
});
const dex = (n, name) => ({
  id: `dex-${n}`,
  name,
  group: "Pokédex",
  tone: "blue",
  icon: "ball",
  text: `Catch ${n} different Pokémon.`,
  earned: (p) => trainerPokedex(p).caught >= n,
  progress: (p) => `${Math.min(trainerPokedex(p).caught, n)} / ${n}`,
});
const level = (n) => ({
  id: `trainer-${n}`,
  name: `Trainer Lv. ${n}`,
  group: "Trainer",
  tone: "green",
  icon: "heart",
  text: `Reach Trainer Level ${n}.`,
  earned: (p) => trainerLevel(p) >= n,
  progress: (p) => `${Math.min(trainerLevel(p), n)} / ${n}`,
});
const tower = (id, name, text, earned, progress, tone) => ({ id, name, group: "Battle Tower", tone, icon: "battle", text, earned, progress, visible: (p) => !!p?.simulated || !!p?.tower });

export const PINS = [
  champion("kanto", "Kanto"),
  champion("johto", "Johto"),
  champion("hoenn", "Hoenn"),
  champion("sinnoh", "Sinnoh"),
  { id: "grand-champion", name: "Grand Champion", group: "Champions", tone: "purple", icon: "star", text: "Become Champion of Kanto, Johto and Hoenn.", earned: (p) => grandChampion(p), visible: (p) => regionOpen(p, "hoenn") },
  badges("kanto", "Kanto"),
  badges("johto", "Johto"),
  badges("hoenn", "Hoenn"),
  badges("sinnoh", "Sinnoh"),
  shinies(1, "First Shiny"),
  shinies(10, "Shiny Collector"),
  shinies(25, "Shiny Hunter I", "gold"),
  shinies(100, "Shiny Hunter II", "gold"),
  dex(50, "Pokédex 50"),
  dex(100, "Pokédex 100"),
  dex(150, "Pokédex 150"),
  { id: "dex-complete", name: "Pokédex Complete", group: "Pokédex", tone: "gold", icon: "ball", text: "Catch every Pokémon in your Pokédex.", earned: (p) => { const d = trainerPokedex(p); return d.caught >= d.total; }, progress: (p) => { const d = trainerPokedex(p); return `${d.caught} / ${d.total}`; } },
  level(25),
  level(50),
  tower("tower-7", "Tower Round", "Win 7 Battle Tower battles in a row.", (p) => (p?.tower?.best || 0) >= 7, (p) => `${Math.min(p?.tower?.best || 0, 7)} / 7`, "green"),
  tower("tower-silver", "Silver Symbol", "Beat Frontier Brain Anabel at 35 wins in a row.", (p) => !!p?.tower?.symbols?.silver, undefined, "silver"),
  tower("tower-gold", "Gold Symbol", "Beat Frontier Brain Anabel at 70 wins in a row.", (p) => !!p?.tower?.symbols?.gold, undefined, "gold"),
];
export const PIN_IDS = PINS.map((x) => x.id);
export const pinDef = (id) => PINS.find((x) => x.id === id);
export const earnedPinIds = (p) => PINS.filter((x) => x.earned(p)).map((x) => x.id);
// Every pin the player can see, with whether it is earned and how far along they are.
export const pinStatus = (p) =>
  PINS.filter((x) => !x.visible || x.visible(p)).map((x) => {
    const earned = !!x.earned(p);
    return { id: x.id, name: x.name, group: x.group, tone: x.tone, icon: x.icon, text: x.text, earned, progress: earned ? null : x.progress?.(p) ?? null };
  });
