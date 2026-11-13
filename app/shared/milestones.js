import { badgeCount } from "./trainer-progress.js";
// Milestones are read straight from the save, so they can never go out of sync
// and veterans already have the ones they earned. Reaching one is announced
// once, and a few of them open Professor Oak's follow-up research projects.
const dexCount = (p) => p.pokedex?.caught?.length || 0;
export const MILESTONES = [
  {
    id: "firstBadge",
    title: "First Gym badge",
    text: "Earn a Gym badge.",
    check: (p) => badgeCount(p) >= 1,
  },
  {
    id: "explorer10",
    title: "Seasoned explorer",
    text: "Successfully explore 10 locations.",
    check: (p) => (p.quests?.totals?.areas?.length || 0) >= 10,
  },
  {
    id: "dex50",
    title: "Budding researcher",
    text: "Register 50 Pokémon in the Pokédex.",
    check: (p) => dexCount(p) >= 50,
  },
  {
    id: "lv50",
    title: "Champion-class partner",
    text: "Raise a Pokémon to Lv. 50.",
    check: (p) => (p.party || []).some((c) => c.level >= 50),
  },
  {
    id: "shiny",
    title: "Something shiny",
    text: "Own a shiny Pokémon.",
    check: (p) => (p.party || []).some((c) => c.shiny),
  },
  {
    id: "legend",
    title: "Legend caught",
    text: "Catch a legendary Pokémon.",
    check: (p) => (p.quests?.caughtLegends?.length || 0) >= 1,
  },
  {
    id: "allBadges",
    title: "Kanto's best",
    text: "Earn all 8 Gym badges.",
    check: (p) => badgeCount(p) >= 8,
  },
];
export const milestoneReached = (p, id) => {
  const m = MILESTONES.find((m) => m.id === id);
  return !!m && (p.simulated || m.check(p));
};
export const reachedMilestones = (p) =>
  MILESTONES.filter((m) => !!p && m.check(p)).map((m) => m.id);
