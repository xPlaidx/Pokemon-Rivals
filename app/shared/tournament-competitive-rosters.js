// Tournament-specific teams. These are battle copies, not owned Pokémon:
// even footing at Lv. 50 with legal EVs/IVs and no consumables from the Bag.
const FAST_PHYSICAL = { hp: 4, atk: 252, spe: 252 };
const FAST_SPECIAL = { hp: 4, spa: 252, spe: 252 };
const BULKY_PHYSICAL = { hp: 252, atk: 252, spd: 4 };
const BULKY_SPECIAL = { hp: 252, spa: 252, spd: 4 };
const PHYSICAL_WALL = { hp: 252, def: 252, spd: 4 };
const SPECIAL_WALL = { hp: 252, def: 4, spd: 252 };
const MAX_IVS = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
const set = (species, ability, item, nature, evs, ...moves) => ({
  species, ability, item, nature, evs: { ...evs }, ivs: { ...MAX_IVS }, moves, level: 50,
});

const rosters = {
  kanto: {
    "cinnabar-gym": ["Fire pressure and coverage", [
      set("Arcanine", "Intimidate", "Life Orb", "Adamant", FAST_PHYSICAL, "Flare Blitz", "Extreme Speed", "Thunder Fang", "Morning Sun"),
      set("Venusaur", "Overgrow", "Black Sludge", "Calm", SPECIAL_WALL, "Grass Knot", "Sludge Bomb", "Sleep Powder", "Synthesis"),
      set("Infernape", "Blaze", "Expert Belt", "Naive", { atk: 64, spa: 192, spe: 252 }, "Fire Blast", "Close Combat", "Grass Knot", "U-turn"),
    ]],
    "viridian-gym": ["Ground offense with a Water answer", [
      set("Nidoking", "Poison Point", "Life Orb", "Timid", FAST_SPECIAL, "Earth Power", "Thunderbolt", "Ice Beam", "Flamethrower"),
      set("Gliscor", "Hyper Cutter", "Leftovers", "Jolly", { hp: 252, def: 4, spe: 252 }, "Earthquake", "Roost", "Taunt", "U-turn"),
      set("Vaporeon", "Water Absorb", "Sitrus Berry", "Bold", PHYSICAL_WALL, "Surf", "Ice Beam", "Toxic", "Protect"),
    ]],
    champion: ["Fast pivots and mixed offense", [
      set("Charizard", "Blaze", "Expert Belt", "Timid", FAST_SPECIAL, "Fire Blast", "Air Slash", "Focus Blast", "Roost"),
      set("Machamp", "No Guard", "Lum Berry", "Adamant", BULKY_PHYSICAL, "Dynamic Punch", "Payback", "Ice Punch", "Bullet Punch"),
      set("Starmie", "Natural Cure", "Life Orb", "Timid", FAST_SPECIAL, "Hydro Pump", "Thunderbolt", "Ice Beam", "Recover"),
    ]],
  },
  johto: {
    "blackthorn-gym": ["Dragon pressure with Ice and Electric answers", [
      set("Kingdra", "Swift Swim", "Lum Berry", "Adamant", FAST_PHYSICAL, "Dragon Dance", "Waterfall", "Outrage", "Substitute"),
      set("Empoleon", "Torrent", "Shuca Berry", "Modest", BULKY_SPECIAL, "Surf", "Ice Beam", "Grass Knot", "Aqua Jet"),
      set("Gliscor", "Hyper Cutter", "Leftovers", "Jolly", { hp: 252, def: 4, spe: 252 }, "Earthquake", "Ice Fang", "Roost", "U-turn"),
    ]],
    "rival-johto-7": ["Bulky pivots into a late sweep", [
      set("Umbreon", "Synchronize", "Leftovers", "Careful", SPECIAL_WALL, "Payback", "Wish", "Protect", "Toxic"),
      set("Magnezone", "Magnet Pull", "Choice Scarf", "Timid", FAST_SPECIAL, "Thunderbolt", "Flash Cannon", "Signal Beam", "Explosion"),
      set("Feraligatr", "Torrent", "Life Orb", "Jolly", FAST_PHYSICAL, "Dragon Dance", "Waterfall", "Ice Punch", "Earthquake"),
    ]],
    "champion-johto": ["Sand pressure, quick pivots, and a Dragonite endgame", [
      set("Tyranitar", "Sand Stream", "Choice Scarf", "Hasty", { atk: 252, spa: 4, spe: 252 }, "Crunch", "Stone Edge", "Superpower", "Fire Blast"),
      set("Scizor", "Technician", "Choice Band", "Adamant", BULKY_PHYSICAL, "Bullet Punch", "U-turn", "Superpower", "Pursuit"),
      set("Dragonite", "Inner Focus", "Yache Berry", "Adamant", FAST_PHYSICAL, "Dragon Dance", "Outrage", "Earthquake", "Fire Punch"),
    ]],
  },
  hoenn: {
    "sootopolis-gym": ["Rain offense and Electric immunity", [
      set("Ludicolo", "Swift Swim", "Damp Rock", "Modest", FAST_SPECIAL, "Rain Dance", "Surf", "Grass Knot", "Ice Beam"),
      set("Swampert", "Torrent", "Leftovers", "Relaxed", PHYSICAL_WALL, "Earthquake", "Ice Beam", "Roar", "Protect"),
      set("Kingdra", "Swift Swim", "Life Orb", "Modest", FAST_SPECIAL, "Hydro Pump", "Draco Meteor", "Surf", "Rain Dance"),
    ]],
    "rival-hoenn-5": ["Fire, Water, and Grass coverage", [
      set("Blaziken", "Blaze", "Life Orb", "Naive", { atk: 64, spa: 192, spe: 252 }, "Fire Blast", "Superpower", "Stone Edge", "Vacuum Wave"),
      set("Milotic", "Marvel Scale", "Leftovers", "Bold", PHYSICAL_WALL, "Surf", "Ice Beam", "Toxic", "Recover"),
      set("Sceptile", "Overgrow", "Choice Specs", "Timid", FAST_SPECIAL, "Leaf Storm", "Dragon Pulse", "Focus Blast", "Energy Ball"),
    ]],
    "champion-hoenn": ["Bulky Water pressure and fast cleanup", [
      set("Milotic", "Marvel Scale", "Leftovers", "Bold", PHYSICAL_WALL, "Surf", "Ice Beam", "Recover", "Toxic"),
      set("Ludicolo", "Swift Swim", "Life Orb", "Modest", FAST_SPECIAL, "Rain Dance", "Hydro Pump", "Grass Knot", "Ice Beam"),
      set("Swampert", "Torrent", "Rindo Berry", "Adamant", BULKY_PHYSICAL, "Earthquake", "Waterfall", "Ice Punch", "Avalanche"),
    ]],
  },
  sinnoh: {
    "sunyshore-gym": ["Quick Electric pressure with Ground coverage", [
      set("Electivire", "Motor Drive", "Expert Belt", "Adamant", FAST_PHYSICAL, "Thunder Punch", "Ice Punch", "Earthquake", "Cross Chop"),
      set("Jolteon", "Volt Absorb", "Choice Specs", "Timid", FAST_SPECIAL, "Thunderbolt", "Shadow Ball", "Signal Beam", "Baton Pass"),
      set("Octillery", "Suction Cups", "Sitrus Berry", "Modest", BULKY_SPECIAL, "Surf", "Ice Beam", "Energy Ball", "Fire Blast"),
    ]],
    "rival-sinnoh-7": ["Quick pivots and layered priority", [
      set("Staraptor", "Intimidate", "Choice Scarf", "Jolly", FAST_PHYSICAL, "Brave Bird", "Close Combat", "Return", "U-turn"),
      set("Infernape", "Blaze", "Life Orb", "Naive", { atk: 64, spa: 192, spe: 252 }, "Fire Blast", "Close Combat", "Grass Knot", "Mach Punch"),
      set("Floatzel", "Swift Swim", "Expert Belt", "Jolly", FAST_PHYSICAL, "Waterfall", "Aqua Jet", "Crunch", "Ice Punch"),
    ]],
    "champion-sinnoh": ["Balanced pressure with a Garchomp finish", [
      set("Spiritomb", "Pressure", "Leftovers", "Calm", SPECIAL_WALL, "Dark Pulse", "Will-O-Wisp", "Pain Split", "Taunt"),
      set("Milotic", "Marvel Scale", "Flame Orb", "Bold", PHYSICAL_WALL, "Surf", "Ice Beam", "Recover", "Hypnosis"),
      set("Garchomp", "Sand Veil", "Yache Berry", "Jolly", FAST_PHYSICAL, "Swords Dance", "Earthquake", "Dragon Claw", "Fire Fang"),
    ]],
  },
  world: {
    champion: ["A mixed offense that changes with its lineup", [
      set("Aerodactyl", "Pressure", "Focus Sash", "Jolly", FAST_PHYSICAL, "Stealth Rock", "Taunt", "Stone Edge", "Earthquake"),
      set("Venusaur", "Overgrow", "Black Sludge", "Timid", FAST_SPECIAL, "Sleep Powder", "Leaf Storm", "Sludge Bomb", "Synthesis"),
      set("Charizard", "Blaze", "Choice Specs", "Timid", FAST_SPECIAL, "Fire Blast", "Air Slash", "Focus Blast", "Dragon Pulse"),
      set("Alakazam", "Synchronize", "Choice Scarf", "Timid", FAST_SPECIAL, "Psychic", "Focus Blast", "Shadow Ball", "Trick"),
      set("Rhyperior", "Solid Rock", "Leftovers", "Adamant", BULKY_PHYSICAL, "Earthquake", "Stone Edge", "Megahorn", "Substitute"),
      set("Jolteon", "Volt Absorb", "Life Orb", "Timid", FAST_SPECIAL, "Thunderbolt", "Shadow Ball", "Signal Beam", "Baton Pass"),
    ]],
    "champion-johto": ["Fast offense with an adaptable defensive core", [
      set("Aerodactyl", "Pressure", "Focus Sash", "Jolly", FAST_PHYSICAL, "Stealth Rock", "Taunt", "Rock Slide", "Earthquake"),
      set("Dragonite", "Inner Focus", "Life Orb", "Rash", { atk: 112, spa: 196, spe: 200 }, "Draco Meteor", "Fire Blast", "Superpower", "Extreme Speed"),
      set("Metagross", "Clear Body", "Occa Berry", "Adamant", BULKY_PHYSICAL, "Meteor Mash", "Earthquake", "Bullet Punch", "Ice Punch"),
      set("Gyarados", "Intimidate", "Wacan Berry", "Adamant", FAST_PHYSICAL, "Dragon Dance", "Waterfall", "Earthquake", "Stone Edge"),
      set("Tyranitar", "Sand Stream", "Babiri Berry", "Jolly", FAST_PHYSICAL, "Dragon Dance", "Crunch", "Stone Edge", "Fire Punch"),
      set("Kingdra", "Swift Swim", "Lum Berry", "Adamant", FAST_PHYSICAL, "Dragon Dance", "Waterfall", "Outrage", "Rest"),
    ]],
    "champion-hoenn": ["Rain pressure with alternatives when the matchup changes", [
      set("Ludicolo", "Swift Swim", "Damp Rock", "Modest", FAST_SPECIAL, "Rain Dance", "Hydro Pump", "Energy Ball", "Ice Beam"),
      set("Kabutops", "Swift Swim", "Life Orb", "Adamant", FAST_PHYSICAL, "Swords Dance", "Waterfall", "Stone Edge", "Aqua Jet"),
      set("Milotic", "Marvel Scale", "Leftovers", "Calm", SPECIAL_WALL, "Surf", "Recover", "Haze", "Toxic"),
      set("Lanturn", "Volt Absorb", "Shuca Berry", "Modest", BULKY_SPECIAL, "Thunderbolt", "Surf", "Ice Beam", "Thunder Wave"),
      set("Breloom", "Poison Heal", "Toxic Orb", "Adamant", FAST_PHYSICAL, "Spore", "Seed Bomb", "Focus Punch", "Substitute"),
      set("Flygon", "Levitate", "Choice Scarf", "Jolly", FAST_PHYSICAL, "Earthquake", "Outrage", "U-turn", "Stone Edge"),
    ]],
    "champion-sinnoh": ["Balanced offense with both speed and bulk", [
      set("Roserade", "Natural Cure", "Focus Sash", "Timid", FAST_SPECIAL, "Sleep Powder", "Toxic Spikes", "Leaf Storm", "Sludge Bomb"),
      set("Spiritomb", "Pressure", "Leftovers", "Bold", PHYSICAL_WALL, "Dark Pulse", "Calm Mind", "Rest", "Sleep Talk"),
      set("Garchomp", "Sand Veil", "Choice Scarf", "Jolly", FAST_PHYSICAL, "Outrage", "Earthquake", "Stone Edge", "Fire Fang"),
      set("Milotic", "Marvel Scale", "Wacan Berry", "Bold", PHYSICAL_WALL, "Surf", "Ice Beam", "Recover", "Haze"),
      set("Lucario", "Inner Focus", "Life Orb", "Adamant", FAST_PHYSICAL, "Swords Dance", "Close Combat", "Extreme Speed", "Crunch"),
      set("Togekiss", "Serene Grace", "Lum Berry", "Timid", { hp: 252, spa: 4, spe: 252 }, "Air Slash", "Aura Sphere", "Thunder Wave", "Roost"),
    ]],
  },
};

const entryFor = (cup, trainerId) => Object.hasOwn(rosters, cup) && Object.hasOwn(rosters[cup], trainerId)
  ? rosters[cup][trainerId] : null;

export function tournamentCompetitiveRoster(cup, trainerId) {
  const entry = entryFor(cup, trainerId);
  return entry ? structuredClone(entry[1]) : null;
}

// Public scouting text; this intentionally excludes specific moves and items.
export function tournamentStrategy(cup, trainerId) {
  return entryFor(cup, trainerId)?.[0] ?? null;
}

// Ordered, hidden packages using the public roster's zero-based positions.
// This avoids combinations such as a pure rain attacker without its support.
const worldLineups = {
  champion: [[0, 1, 2], [4, 3, 5], [0, 3, 4], [5, 1, 2]],
  "champion-johto": [[0, 1, 2], [2, 3, 5], [4, 1, 2], [0, 3, 4]],
  "champion-hoenn": [[0, 1, 3], [0, 1, 5], [5, 2, 4], [2, 4, 3]],
  "champion-sinnoh": [[0, 1, 2], [0, 3, 4], [2, 0, 5], [1, 4, 5]],
};

export function tournamentCompetitiveLineups(cup, trainerId) {
  return cup === "world" && Object.hasOwn(worldLineups, trainerId)
    ? structuredClone(worldLineups[trainerId]) : null;
}
