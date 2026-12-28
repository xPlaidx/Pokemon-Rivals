// The newer daily and weekly Journal goals (types, dual types, Safari, Tower, trainers, time of day and so on).
// Built by research-quests.js, which hands over its reward tiers and region checks so this file imports nothing from it.
// Each goal reads the period's counters: the ordinary ones in the period stats, and the newer ones in `s.x`
// (see research-extra.js). A weekly goal's target is tripled by the weekly rules, so the targets here are one third of
// what the player is asked for; `textFor` writes the text for the final target.

const PART_NAMES = { morning: "in the morning", day: "during the day", night: "at night" };
const PARTS = ["morning", "day", "night"];
const REGION_NAMES = { johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" };
const sum = (o, types) => types.reduce((n, t) => n + (o?.[t] || 0), 0);
const list = (types) => (types.length === 1 ? `${types[0]}-type` : `${types.slice(0, -1).join(", ")} or ${types.at(-1)}-type`);

export function extraGoals({ TIER, regionOpen, kantoChampion }) {
  const x = (s) => s.x || {};
  const daily = (def) => ({ tier: "S", group: def.id, ...def });
  const defeatType = (id, title, types, level, tier = "S", target = 2) =>
    daily({
      id,
      title,
      level,
      tier,
      group: "typedefeat",
      make: (s) => ({
        id,
        title,
        text: `Defeat ${target} ${list(types)} Pokémon.`,
        value: sum(s.defeatByType, types),
        target,
        rewards: TIER.daily[tier],
      }),
    });
  const regionDay = (region) =>
    daily({
      id: `region-${region}`,
      title: `${REGION_NAMES[region]} day`,
      level: 1,
      tier: "S",
      group: "region",
      open: (p) => regionOpen(p, region),
      make: (s) => ({
        id: `region-${region}`,
        title: `${REGION_NAMES[region]} day`,
        text: `Catch or defeat 5 Pokémon in ${REGION_NAMES[region]}.`,
        value: x(s)[`region_${region}`] || 0,
        target: 5,
        rewards: TIER.daily.S,
      }),
    });
  const weekly = (def) => ({ tier: "M", ...def });
  // A weekly goal whose base target is tripled by the weekly rules; `textFor` writes the final text.
  const counted = (id, title, textFor, valueOf, base, extra = {}) =>
    weekly({
      id,
      level: 1,
      group: id,
      ...extra,
      make: (s) => ({
        id,
        title,
        text: textFor(base),
        textFor,
        value: valueOf(s),
        target: base,
        rewards: TIER.weekly[extra.tier || "M"],
      }),
    });

  const dailyGoals = [
    defeatType("typesweep-w", "Type sweep", ["Water"], 1, "S", 3),
    defeatType("typesweep-f", "Type sweep", ["Fire"], 4, "S", 3),
    defeatType("typesweep-g", "Type sweep", ["Grass"], 1, "S", 3),
    defeatType("elemfoe", "Elemental foes", ["Electric", "Ice", "Fire"], 5, "M", 2),
    defeatType("rarefoe", "Rare-type foes", ["Psychic", "Fighting", "Rock"], 8, "M", 2),
    daily({
      id: "dualcatch",
      title: "Double the types",
      level: 3,
      tier: "S",
      group: "dual",
      make: (s) => ({ id: "dualcatch", title: "Double the types", text: "Catch a Pokémon with two types.", value: x(s).dual || 0, target: 1, rewards: TIER.daily.S }),
    }),
    daily({
      id: "freshface",
      title: "Fresh face",
      level: 3,
      tier: "M",
      group: "fresh",
      make: (s) => ({ id: "freshface", title: "Fresh face", text: "Catch a species you have never caught.", value: x(s).fresh || 0, target: 1, rewards: TIER.daily.M }),
    }),
    daily({
      id: "landmark",
      title: "Landmark visit",
      level: 5,
      tier: "S",
      group: "areas",
      make: (s) => ({ id: "landmark", title: "Landmark visit", text: "Finish a wild encounter at a landmark with a catch or victory.", value: s.terrainClears?.landmark || 0, target: 1, rewards: TIER.daily.S }),
    }),
    daily({
      id: "habitat",
      title: "Habitat hop",
      level: 10,
      tier: "M",
      group: "areas",
      make: (s) => ({ id: "habitat", title: "Habitat hop", text: "Finish wild encounters in 3 different locations.", value: s.areas?.length || 0, target: 3, rewards: TIER.daily.M }),
    }),
    daily({
      id: "catch30",
      title: "Seasoned catch",
      level: 15,
      tier: "M",
      group: "levelcatch",
      make: (s) => ({ id: "catch30", title: "Seasoned catch", text: "Catch a Pokémon of Lv. 30 or higher.", value: x(s).catch30 || 0, target: 1, rewards: TIER.daily.M }),
    }),
    ...Object.keys(REGION_NAMES).map(regionDay),
    daily({
      id: "nightshift",
      title: "Around the clock",
      level: 5,
      tier: "M",
      group: "tod",
      open: (p) => regionOpen(p, "johto"),
      make: (s) => {
        const part = PARTS[(s.dayIndex || 0) % 3];
        return { id: "nightshift", title: "Around the clock", text: `Catch 2 Pokémon ${PART_NAMES[part]}.`, value: x(s)[`tod_${part}`] || 0, target: 2, rewards: TIER.daily.M };
      },
    }),
    daily({
      id: "trainwin",
      title: "Trainer tune-up",
      level: 3,
      tier: "M",
      group: "trainer",
      make: (s, lv) => {
        const target = Math.min(4, 2 + Math.floor((lv || 1) / 30));
        return { id: "trainwin", title: "Trainer tune-up", text: `Win ${target} trainer battles.`, value: x(s).trainerWins || 0, target, rewards: TIER.daily.M };
      },
    }),
    daily({
      id: "towerrun",
      title: "Tower run",
      level: 10,
      tier: "L",
      group: "tower",
      open: kantoChampion,
      make: (s) => ({ id: "towerrun", title: "Tower run", text: "Win 3 Battle Tower battles.", value: x(s).towerWins || 0, target: 3, rewards: TIER.daily.L }),
    }),
    daily({
      id: "safariday",
      title: "Safari day",
      level: 15,
      tier: "M",
      group: "safari",
      make: (s) => ({ id: "safariday", title: "Safari day", text: "Catch 2 Pokémon in the Safari Zone.", value: x(s).safari || 0, target: 2, rewards: TIER.daily.M }),
    }),
    daily({
      id: "trainingday",
      title: "Training day",
      level: 10,
      tier: "S",
      group: "training",
      make: (s) => ({ id: "trainingday", title: "Training day", text: "Use 3 vitamins or EV berries.", value: x(s).training || 0, target: 3, rewards: TIER.daily.S }),
    }),
  ];

  const weeklyGoals = [
    counted("typetour", "Type tour", (n) => `Defeat Pokémon of ${n} different types.`, (s) => Object.keys(s.defeatByType || {}).length, 2, { level: 3, group: "typedefeat" }),
    counted("dualweek", "Dual-type week", (n) => `Catch ${n} Pokémon with two types.`, (s) => x(s).dual || 0, 2, { level: 3, group: "dual" }),
    counted("dexpush", "Pokédex push", (n) => `Register ${n} new Pokémon in the Pokédex.`, (s) => x(s).newdex || 0, 2, { level: 5, group: "dex" }),
    counted("evoweek", "Evolution week", (n) => `Evolve ${n} Pokémon.`, (s) => x(s).evolved || 0, 1, { level: 10, group: "evolve" }),
    counted("eggweek", "Egg week", (n) => `Hatch ${n} eggs.`, (s) => x(s).hatched || 0, 1, { level: 5, group: "eggs" }),
    counted("gymgrind", "Gym grind", (n) => `Win ${n} Gym trainer or leader battles.`, (s) => x(s).gymWins || 0, 2, { level: 10, group: "gym", tier: "L" }),
    counted("towerweek", "Tower week", (n) => `Win ${n} Battle Tower battles.`, (s) => x(s).towerWins || 0, 5, { level: 10, group: "tower", tier: "L", open: kantoChampion }),
    counted("safariweek", "Safari week", (n) => `Catch ${n} Pokémon in the Safari Zone.`, (s) => x(s).safari || 0, 2, { level: 15, group: "safari" }),
    // One shiny is already a rare week, so this goal is not tripled.
    weekly({
      id: "shinywatch",
      level: 1,
      tier: "L",
      group: "shiny",
      make: (s) => ({
        id: "shinywatch",
        title: "Shiny watch",
        text: "Catch or hatch a shiny Pokémon.",
        value: x(s).shinies || 0,
        target: 1,
        fixed: true,
        rewards: TIER.weekly.L,
      }),
    }),
    counted("nightday", "Night and day", (n) => `Catch ${n} Pokémon in each part of the day: morning, day and night.`, (s) => Math.min(...PARTS.map((part) => x(s)[`tod_${part}`] || 0)), 1, { level: 5, group: "tod" }),
    counted("sighting", "Unseen sightings", (n) => `See ${n} Pokémon you have never seen before.`, (s) => x(s).sightings || 0, 1, { level: 3, group: "sighting" }),
    counted("friends", "Bring a friend", (n) => `Finish ${n} friend battles or trades.`, (s) => (x(s).friendBattles || 0) + (x(s).trades || 0), 1, { level: 5, group: "friends", open: (p) => !p?.guest && !p?.simulated }),
  ];
  return { dailyGoals, weeklyGoals };
}
