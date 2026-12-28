import { idleBallReservation, idleReservationIds } from "./idle-sessions.js";
import { trainingRoom, addTrainedEVs, rememberBuildTraits, availableBuildTraining } from "./build-training.js";
import { bump } from "./research-extra.js";
import { gameDay, gameWeek } from "./reset-clock.js";
import { NATURE_NAMES } from "./natures.js";
import { EV_BERRIES, useEVBerry } from "./ev-berries.js";
import { recordItemUse } from "./item-usage.js";
import { STACK_MAX } from "./stack.js";
import {
  evolutionFor,
  evolvePokemon,
  experienceNeeded,
  gainExperience,
  normalizeGrowth,
  ownedMoves,
} from "./pokemon-growth.js";
import { trainerLevel } from "./trainer-progress.js";
import { advanceAI, useBasePP } from "./battle.js";
import { badgeCount, badgeCountIn, BADGES } from "./trainer-progress.js";
import { milestoneReached, MILESTONES } from "./milestones.js";
import { grantRewards, creditOverflow } from "./rewards.js";
import { catalog, speciesData } from "./game-data.js";
import { TMS, tmId, HMS, hmId, VITAMINS, GEN12_TMS, isTM, tmUnlocked } from "./mart-data.js";
import { WHIRLPOOL_ID, WHIRLPOOL_BADGE } from "./johto-hms.js";
import { HOENN_PROJECTS, HOENN_PROJECT_BONUS } from "./hoenn-research.js";
import { HOENN_HMS } from "./hoenn-hms.js";
import { SINNOH_HMS } from "./sinnoh-hms.js";
import { regionOpen, regionChampion, itemAvailable, itemUsable } from "./region-content.js";
import { retireHeartScales, retireEVResetItems } from "./retired-items.js";
import { STAT_KEYS } from "./individuals.js";
import { fullEVBank, needsFullEVBank, validateKitTraining } from "./premium-training.js";
import { inDaycare } from "./daycare.js";
import { EV_STAT_MAX } from "./ev-limits.js";
import { syncHeldForm } from "./forms.js";
import { SPECIAL_BALLS } from "./balls.js";
import { adjustFriendship } from "./friendship.js";
import gen4Items from "./data/gen4-items.json" with { type: "json" };
import { ensureTimeline } from "./timeline.js";
const STAT_NAMES = {
  hp: "HP",
  atk: "Attack",
  def: "Defense",
  spa: "Sp. Atk",
  spd: "Sp. Def",
  spe: "Speed",
};
// Gen 4 items (hidden and unobtainable until Sinnoh opens; see region-content.js).
const gen4ItemEntry = (e) => [
  e.id,
  {
    name: e.name,
    kind: e.group === "stone" ? "growth" : e.group === "ball" ? "ball" : "held",
    weight: 0,
    text: e.text,
    ...(e.consumable ? { consumable: true } : {}),
    ...(e.valuable ? { valuable: true } : {}),
  },
];
const evolutionItems = {
  fire_stone: "Fire Stone",
  water_stone: "Water Stone",
  thunder_stone: "Thunder Stone",
  leaf_stone: "Leaf Stone",
  moon_stone: "Moon Stone",
  sun_stone: "Sun Stone", // Johto only (see region-content.js)
  linking_cord: "Linking Cord",
};
export const ITEMS = {
  machobrace: { name: "Macho Brace", kind: "held", weight: 0, text: "Doubles EVs gained from battles but halves Speed while held." },
  silkscarf: { name: "Silk Scarf", kind: "held", weight: 0, text: "Boosts the power of Normal-type moves." },
  xaccuracy: { name: "X Accuracy", kind: "battle", boost: "accuracy", weight: 0, text: "Raises Accuracy by one stage for this battle." },
  xspdef: { name: "X Sp. Def", kind: "battle", boost: "spd", weight: 0, text: "Raises Special Defense by one stage for this battle." },
  ...Object.fromEntries([["cheri", "Cures paralysis"], ["liechi", "Raises Attack in a pinch"], ["ganlon", "Raises Defense in a pinch"], ["salac", "Raises Speed in a pinch"], ["petaya", "Raises Special Attack in a pinch"], ["apicot", "Raises Special Defense in a pinch"], ["lansat", "Raises critical-hit rate in a pinch"], ["starf", "Sharply raises a random stat in a pinch"], ["enigma", "Restores HP after a super-effective hit"]].map(([id, text]) => [`${id}berry`, { name: `${id[0].toUpperCase()}${id.slice(1)} Berry`, kind: "held", consumable: true, weight: 0, text: `${text}. Single use when held.` }])),
  ...Object.fromEntries(gen4Items.items.map(gen4ItemEntry)),
  ...Object.fromEntries(Object.entries(EV_BERRIES).map(([id, berry]) => [id, { name: berry.name, kind: "growth", weight: 0, text: `Adds up to 10 ${berry.label} EVs and raises friendship. Use several at once.` }])),
  naturemint: { name: "Nature Mint", kind: "growth", weight: 0, text: "Unlocks and activates a chosen Nature for this Pokémon. Previously unlocked Natures can be selected again for free. IVs, EVs and level stay unchanged." },
  bottlecap: { name: "Silver Bottle Cap", kind: "growth", weight: 0, text: "Hyper trains one chosen stat: its IV becomes 31. EVs, nature and level stay unchanged. Single use." },
  mastertrainingcandy: { name: "Master Training Candy", kind: "growth", weight: 0, text: "Fully trains all six earned EVs to 252 (1,512 total). Allocate up to 510 yourself. Existing active and saved build spreads stay unchanged. Single use." },
  competitivetrainingkit: { name: "Competitive Training Kit", kind: "growth", weight: 0, text: "Raises this Pokémon to at least Lv. 50, fully trains all six earned EVs, and lets you choose its IVs (0 or 31), active EVs, nature and normal ability. Both normal abilities become available. Single use." },
  rustybottlecap: { name: "Rusty Bottle Cap", kind: "growth", weight: 0, text: "Sets one chosen stat’s IV to 0. Applies to this Pokémon in every build. EVs, nature and level stay unchanged. Single use." },
  goldbottlecap: { name: "Gold Bottle Cap", kind: "growth", weight: 0, text: "Hyper trains every stat: all six IVs become 31. EVs, nature and level stay unchanged. Single use." },
  abilitypill: {
    name: "Ability Pill", kind: "growth", weight: 0,
    text: "Unlocks and activates a Pokémon’s alternate normal ability. Switch between unlocked abilities for free. Does not grant hidden abilities.",
  },
  beautytreat: {
    name: "Beauty Treat",
    kind: "growth",
    weight: 0,
    text: "Raises Feebas’s Beauty by 40, up to 255. At 170 Beauty, level up to evolve. A Rivals alternative to Pokéblocks.",
  },
  seaincense: {
    name: "Sea Incense",
    kind: "held",
    weight: 0,
    text: "Boosts Water moves by 5%. A Marill-family parent holding it can produce Azurill eggs.",
  },
  laxincense: {
    name: "Lax Incense",
    kind: "held",
    weight: 0,
    text: "Lowers incoming move accuracy by 5%. A Wobbuffet parent holding it can produce Wynaut eggs.",
  },
  deepseatooth: {
    name: "Deep Sea Tooth",
    kind: "held",
    weight: 0,
    text: "Doubles Clamperl’s Sp. Atk. Use a Linking Cord while held to evolve into Huntail.",
  },
  deepseascale: {
    name: "Deep Sea Scale",
    kind: "held",
    weight: 0,
    text: "Doubles Clamperl’s Sp. Def. Use a Linking Cord while held to evolve into Gorebyss.",
  },
  souldew: {
    name: "Soul Dew",
    kind: "held",
    weight: 0,
    text: "Raises Latias’s and Latios’s Sp. Atk and Sp. Def by 50%.",
  },
  whiteherb: {
    name: "White Herb",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Restores lowered stats once.",
  },
  mentalherb: {
    name: "Mental Herb",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures infatuation once.",
  },
  everstone: {
    name: "Everstone",
    kind: "held",
    weight: 0, // found through the special values in discoverItem
    text: "Prevents the holder from evolving. Held by a Day Care parent, the egg may inherit its Nature (50% with one Everstone; always when both parents hold one and share a Nature; 50% either way when they differ).",
  },
  // A Gen 4 item: the battle simulator has no use for it, it is only carried. Day Care parents pass on five IVs instead of three.
  destinyknot: {
    name: "Destiny Knot",
    kind: "held",
    valuable: true,
    weight: 0, // never found: only Oak's Red string research stocks it
    text: "Held by a Day Care parent, the egg inherits five IVs from its parents instead of three.",
  },
  hm08: {
    name: "HM08 Dive",
    kind: "hm",
    move: "dive",
    moveType: "Water",
    badge: "mind",
    weight: 0,
    text: "Teaches Dive. Never used up. Earned with Hoenn’s Mind Badge.",
  },
  ...Object.fromEntries(
    Object.entries(evolutionItems).map(([id, name]) => [
      id,
      { name, kind: "growth", weight: 0, text: "Evolves eligible Pokémon." },
    ]),
  ),
  potion: {
    name: "Potion",
    kind: "battle",
    heal: 20,
    weight: 25,
    text: "Restores 20 HP.",
  },
  escaperope: {
    name: "Escape Rope",
    kind: "travel",
    weight: 5,
    text: "Bring your idle expedition team home immediately",
  },
  torkoalcoal: {
    name: "Torkoal Coal",
    kind: "travel",
    weight: 0,
    text: "Coal Torkoal coughed up, hot enough to run Rydel’s bikes. Load one when an expedition starts and your team rides home sooner. Found on expeditions once you have a bike.",
  },
  superpotion: {
    name: "Super Potion",
    kind: "battle",
    heal: 50,
    weight: 15,
    text: "Restores 50 HP.",
  },
  fullheal: {
    name: "Full Heal",
    kind: "battle",
    cure: true,
    weight: 6,
    text: "Cures a non-volatile status condition.",
  },
  xattack: {
    name: "X Attack",
    kind: "battle",
    boost: "atk",
    weight: 3,
    text: "Raises Attack by one stage for this battle.",
  },
  oranberry: {
    name: "Oran Berry",
    kind: "held",
    consumable: true,
    weight: 20,
    text: "At turn end, restores 10 HP at half HP or less.",
  },
  sitrusberry: {
    name: "Sitrus Berry",
    kind: "held",
    consumable: true,
    weight: 10,
    text: "At turn end, restores 30 HP at half HP or less.",
  },
  lumberry: {
    name: "Lum Berry",
    kind: "held",
    consumable: true,
    weight: 5,
    text: "Automatically cures status once.",
  },
  fiwapaberry: {
    name: "Fiwapa Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "At turn end, restores a quarter of max HP at half HP or less. Never confuses. Replaces the Figy, Wiki, Mago, Aguav and Iapapa Berries.",
  },
  charcoal: {
    name: "Charcoal",
    kind: "held",
    weight: 3,
    text: "Boosts Fire moves by 10%.",
  },
  mysticwater: {
    name: "Mystic Water",
    kind: "held",
    weight: 3,
    text: "Boosts Water moves by 10%.",
  },
  chestoberry: {
    name: "Chesto Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures sleep once.",
  },
  pechaberry: {
    name: "Pecha Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures poison once.",
  },
  rawstberry: {
    name: "Rawst Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures a burn once.",
  },
  aspearberry: {
    name: "Aspear Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures freezing once.",
  },
  persimberry: {
    name: "Persim Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Cures confusion once.",
  },
  leppaberry: {
    name: "Leppa Berry",
    kind: "held",
    consumable: true,
    weight: 0,
    text: "Restores 10 PP to a move that runs out.",
  },
  nugget: {
    name: "Nugget",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A nugget of pure gold. Sells for a lot.",
  },
  pearl: {
    name: "Pearl",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A small pearl. Sells for a fair price.",
  },
  bigpearl: {
    name: "Big Pearl",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A very pretty pearl. Sells for a high price.",
  },
  stardust: {
    name: "Stardust",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "Beautiful red sand. Sells for a high price.",
  },
  starpiece: {
    name: "Star Piece",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A red gem shard. Sells for a high price.",
  },
  heartscale: {
    name: "Heart Scale",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A lovely scale. Sells for a little.",
  },
  bigmushroom: {
    name: "Big Mushroom",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A rare mushroom. Sells for a high price.",
  },
  tinymushroom: {
    name: "Tiny Mushroom",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A plain little mushroom. Sells for a little.",
  },
  redshard: {
    name: "Red Shard",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A pretty glass shard. Sells for a fair price.",
  },
  blueshard: {
    name: "Blue Shard",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A pretty glass shard. Sells for a fair price.",
  },
  greenshard: {
    name: "Green Shard",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A pretty glass shard. Sells for a fair price.",
  },
  yellowshard: {
    name: "Yellow Shard",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "A pretty glass shard. Sells for a fair price.",
  },
  smokeball: {
    name: "Smoke Ball",
    kind: "held",
    valuable: true,
    weight: 0,
    text: "Lets its holder flee wild Pokémon in the cartridge games. Here it is only carried.",
  },
  miracleseed: {
    name: "Miracle Seed",
    kind: "held",
    weight: 3,
    text: "Boosts Grass moves by 10%.",
  },
  leftovers: {
    name: "Leftovers",
    kind: "held",
    weight: 1,
    text: "Restores 1/16 maximum HP each turn.",
  },
  ...Object.fromEntries(
    [
      ["freshwater", "Fresh Water", 50],
      ["sodapop", "Soda Pop", 60],
      ["lemonade", "Lemonade", 80],
      ["moomoomilk", "Moomoo Milk", 100],
    ].map(([id, name, heal]) => [
      id,
      { name, kind: "battle", heal, weight: 0, text: `Restores ${heal} HP.` },
    ]),
  ),
  // Healing items used from the Bag between battles (lasting HP and PP).
  revive: {
    name: "Revive",
    kind: "healing",
    weight: 0,
    text: "Brings a fainted Pokémon back at half HP.",
  },
  maxrevive: {
    name: "Max Revive",
    kind: "healing",
    weight: 0,
    text: "Brings a fainted Pokémon back at full HP.",
  },
  revivalherb: {
    name: "Revival Herb",
    kind: "healing",
    weight: 0,
    text: "Brings a fainted Pokémon back at full HP.",
  },
  ether: {
    name: "Ether",
    kind: "healing",
    weight: 0,
    text: "Restores 10 PP to one move.",
  },
  elixir: {
    name: "Elixir",
    kind: "healing",
    weight: 0,
    text: "Restores 10 PP to every move of one Pokémon.",
  },
  maxelixir: {
    name: "Max Elixir",
    kind: "healing",
    weight: 0,
    text: "Fully restores the PP of every move of one Pokémon.",
  },
  sacredash: {
    name: "Sacred Ash",
    kind: "healing",
    weight: 0,
    text: "Revives every fainted Pokémon in your party at full HP.",
  },
  centervoucher: {
    name: "Pokémon Center Voucher",
    kind: "healing",
    weight: 0,
    text: "Nurse Joy holds these for you. After your free visit each day, the Pokémon Center uses one to heal your party instead of a ticket.",
  },
  hyperpotion: {
    name: "Hyper Potion",
    kind: "battle",
    heal: 120,
    weight: 0,
    text: "Restores 120 HP.",
  },
  xdefend: {
    name: "X Defend",
    kind: "battle",
    boost: "def",
    weight: 0,
    text: "Raises Defense by one stage for this battle.",
  },
  xspeed: {
    name: "X Speed",
    kind: "battle",
    boost: "spe",
    weight: 0,
    text: "Raises Speed by one stage for this battle.",
  },
  ...Object.fromEntries(
    [
      ["magnet", "Magnet", "Electric"],
      ["nevermeltice", "Never-Melt Ice", "Ice"],
      ["hardstone", "Hard Stone", "Rock"],
      ["softsand", "Soft Sand", "Ground"],
      ["sharpbeak", "Sharp Beak", "Flying"],
      ["silverpowder", "Silver Powder", "Bug"],
      ["blackglasses", "Black Glasses", "Dark"],
      ["blackbelt", "Black Belt", "Fighting"],
      ["poisonbarb", "Poison Barb", "Poison"],
      ["spelltag", "Spell Tag", "Ghost"],
      ["twistedspoon", "Twisted Spoon", "Psychic"],
      ["dragonfang", "Dragon Fang", "Dragon"],
      ["metalcoat", "Metal Coat", "Steel"],
    ].map(([id, name, type]) => [
      id,
      { name, kind: "held", weight: 0, text: `Boosts ${type} moves by 10%.` },
    ]),
  ),
  // Johto's HM (hidden and unobtainable until Johto opens; see region-content.js and johto-hms.js).
  [WHIRLPOOL_ID]: {
    name: "HM Whirlpool",
    kind: "hm",
    move: "whirlpool",
    moveType: "Water",
    badge: WHIRLPOOL_BADGE,
    weight: 0,
    text: "Teaches Whirlpool (Water, Special, 15 power). Never used up. Earned with the Glacier Badge.",
  },
  // Sinnoh's HMs (hidden until Sinnoh opens; sinnoh-hms.js).
  ...Object.fromEntries(
    SINNOH_HMS.map(({ id, move, badge, badgeName }) => {
      const m = catalog.moves[move];
      return [
        id,
        {
          name: `HM ${m.name}`,
          kind: "hm",
          move,
          moveType: m.type,
          badge,
          weight: 0,
          text: `Teaches ${m.name} (${m.type}, ${m.category}${m.power > 1 ? `, ${m.power} power` : ""}). Never used up. Earned with the ${badgeName}.`,
        },
      ];
    }),
  ),
  // Johto held items (hidden and unobtainable until Johto opens; see region-content.js).
  kingsrock: {
    name: "King's Rock",
    kind: "held",
    weight: 0,
    text: "Evolves Poliwhirl and Slowpoke when traded while held.",
  },
  dragonscale: {
    name: "Dragon Scale",
    kind: "held",
    weight: 0,
    text: "Evolves Seadra when traded while held.",
  },
  upgrade: {
    name: "Up-Grade",
    kind: "held",
    weight: 0,
    text: "Evolves Porygon when traded while held.",
  },
  luckyegg: {
    name: "Lucky Egg",
    kind: "held",
    weight: 0,
    text: "The holder gains 50% more EXP from battles.",
  },
  amuletcoin: {
    name: "Amulet Coin",
    kind: "held",
    weight: 0,
    text: "Doubles the prize money from a trainer battle when the holder is on the team.",
  },
  soothebell: {
    name: "Soothe Bell",
    kind: "held",
    weight: 0,
    text: "The holder's friendship rises 50% faster.",
  },
  lightball: {
    name: "Light Ball",
    kind: "held",
    weight: 0,
    text: "Doubles Pikachu's Attack and Sp. Atk.",
  },
  thickclub: {
    name: "Thick Club",
    kind: "held",
    weight: 0,
    text: "Doubles Cubone's and Marowak's Attack.",
  },
  stick: {
    name: "Stick",
    kind: "held",
    weight: 0,
    text: "Raises Farfetch'd's critical hit ratio.",
  },
  luckypunch: {
    name: "Lucky Punch",
    kind: "held",
    weight: 0,
    text: "Raises Chansey's critical hit ratio.",
  },
  metalpowder: {
    name: "Metal Powder",
    kind: "held",
    weight: 0,
    text: "Raises Ditto's Defense.",
  },
  shellbell: {
    name: "Shell Bell",
    kind: "held",
    weight: 0,
    text: "Restores a share of the damage the holder deals.",
  },
  scopelens: {
    name: "Scope Lens",
    kind: "held",
    weight: 0,
    text: "Raises the holder's critical hit ratio.",
  },
  quickclaw: {
    name: "Quick Claw",
    kind: "held",
    weight: 0,
    text: "Sometimes lets the holder move first.",
  },
  focusband: {
    name: "Focus Band",
    kind: "held",
    weight: 0,
    text: "Sometimes lets the holder survive a knockout with 1 HP.",
  },
  choiceband: {
    name: "Choice Band",
    kind: "held",
    weight: 0,
    text: "Raises Attack by 50%, but locks the holder into one move.",
  },
  // A charm is always on while it is in the bag; it is never equipped or used.
  shinycharm: {
    name: "Shiny Charm",
    kind: "charm",
    weight: 0,
    text: "Doubles your chances of finding a shiny Pokémon, in active play and on idle expeditions. Always active. Four charms exist (one each for the Kanto, Johto and full Hoenn Pokédex, and one for becoming Sinnoh Champion). Each one doubles your chances again, so all four make them 16 times higher (1 in 512 without a chain). With a full 40-catch chain and all four charms, the chance reaches 1 in 25.",
  },
  rarecandy: {
    name: "Rare Candy",
    kind: "growth",
    weight: 1,
    text: "Raises an owned Pokémon by one level. Cannot exceed level 100.",
  },
  // Vitamins grant up to 10 EVs without exceeding normal training caps.
  ...Object.fromEntries(
    Object.entries(VITAMINS).map(([id, v]) => [
      id,
      {
        name: v.name,
        kind: "vitamin",
        stat: v.stat,
        weight: 0,
        text: `Raises ${STAT_NAMES[v.stat]} EVs by up to 10. Train up to ${EV_STAT_MAX} per stat.`,
      },
    ]),
  ),
  // Status heals, the strongest medicine and the other Gen 3 battle items.
  antidote: {
    name: "Antidote",
    kind: "battle",
    cure: "psn",
    weight: 0,
    text: "Cures poison.",
  },
  paralyzeheal: {
    name: "Paralyze Heal",
    kind: "battle",
    cure: "par",
    weight: 0,
    text: "Cures paralysis.",
  },
  awakening: {
    name: "Awakening",
    kind: "battle",
    cure: "slp",
    weight: 0,
    text: "Wakes a sleeping Pokémon.",
  },
  burnheal: {
    name: "Burn Heal",
    kind: "battle",
    cure: "brn",
    weight: 0,
    text: "Heals a burn.",
  },
  iceheal: {
    name: "Ice Heal",
    kind: "battle",
    cure: "frz",
    weight: 0,
    text: "Thaws a frozen Pokémon.",
  },
  maxpotion: {
    name: "Max Potion",
    kind: "battle",
    heal: 9999,
    weight: 0,
    text: "Fully restores HP.",
  },
  fullrestore: {
    name: "Full Restore",
    kind: "battle",
    heal: 9999,
    cure: true,
    weight: 0,
    text: "Fully restores HP and cures any status condition.",
  },
  xspecial: {
    name: "X Special",
    kind: "battle",
    boost: "spa",
    weight: 0,
    text: "Raises Sp. Atk by one stage for this battle.",
  },
  direhit: {
    name: "Dire Hit",
    kind: "battle",
    crit: true,
    weight: 0,
    text: "Makes critical hits more likely for this battle.",
  },
  guardspec: {
    name: "Guard Spec.",
    kind: "battle",
    mist: true,
    weight: 0,
    text: "Stops the foe lowering your stats for 5 turns.",
  },
  maxether: {
    name: "Max Ether",
    kind: "healing",
    weight: 0,
    text: "Fully restores the PP of one move.",
  },
  ppup: {
    name: "PP Up",
    kind: "healing",
    weight: 0,
    text: "Raises one move's maximum PP by a fifth of its base PP (up to 3 times).",
  },
  ppmax: {
    name: "PP Max",
    kind: "healing",
    weight: 0,
    text: "Raises one move's maximum PP as far as it can go.",
  },
  repel: {
    name: "Repel",
    kind: "healing",
    weight: 0,
    text: "For the next 10 explores, wild Pokémon weaker than your lead stay away.",
  },
  superrepel: {
    name: "Super Repel",
    kind: "healing",
    weight: 0,
    text: "For the next 20 explores, wild Pokémon weaker than your lead stay away.",
  },
  maxrepel: {
    name: "Max Repel",
    kind: "healing",
    weight: 0,
    text: "For the next 25 explores, wild Pokémon weaker than your lead stay away.",
  },
  // Gen 3 specialty balls (catch multipliers in balls.js).
  ...Object.fromEntries(
    Object.entries(SPECIAL_BALLS).map(([id, b]) => [
      id,
      { name: b.name, kind: "ball", weight: 0, text: b.text },
    ]),
  ),
  // HMs (FireRed): handed out with Gym badges, never used up or sold.
  ...Object.fromEntries(
    HMS.map(([n, move, badge]) => {
      const m = catalog.moves[move];
      return [
        hmId(n),
        {
          name: `HM${String(n).padStart(2, "0")} ${m.name}`,
          kind: "hm",
          move,
          moveType: m.type,
          badge,
          weight: 0,
          text: `Teaches ${m.name} (${m.type}, ${m.category}${m.power > 1 ? `, ${m.power} power` : ""}). Never used up.`,
        },
      ];
    }),
  ),
  // Red/Blue/Yellow's and Gold/Silver/Crystal's machines for moves nothing else here teaches (see mart-data.js).
  ...Object.fromEntries(
    GEN12_TMS.map(({ id, game, n, move }) => {
      const m = catalog.moves[move];
      return [
        id,
        {
          name: move === "metronome" ? "Metronome (TM)" : m.name, // the Metronome held item has the plain name
          kind: "tm",
          move,
          moveType: m.type,
          weight: 0,
          text: `${game === 1 ? "Red, Blue and Yellow's" : "Gold, Silver and Crystal's"} TM${String(n).padStart(2, "0")}. Teaches ${m.name} (${m.type}, ${m.category}${m.power > 1 ? `, ${m.power} power` : ""}). Unlock once to make this move available for all compatible Pokémon.`,
        },
      ];
    }),
  ),
  // TMs 01-50 (Gen 3, as in FireRed) and Platinum's 51-92. Each is a permanent teaching unlock.
  ...Object.fromEntries(
    TMS.map(([n, move]) => {
      const m = catalog.moves[move];
      return [
        tmId(n),
        {
          name: `TM${String(n).padStart(2, "0")} ${m.name}`,
          kind: "tm",
          move,
          moveType: m.type,
          weight: 0,
          text: `Teaches ${m.name} (${m.type}, ${m.category}${m.power > 1 ? `, ${m.power} power` : ""}). Unlock once to make this move available for all compatible Pokémon.`,
        },
      ];
    }),
  ),
};
// Professor Oak's research projects. Some are open from the start; others
// follow on from an earlier project (`requires`) and open at a Trainer level,
// a number of Gym badges and/or a milestone. A project is "available" once its
// gates are met and "complete" once it is fully funded and the Pokédex target
// is reached.
export const SPECIAL_ORDER_PERMIT = "specialorderpermit";
export const ELITE_EXPEDITIONS_PROJECT = "eliteexpeditions";
export const EXPEDITION_FOCUS_PROJECT = "expeditionfocus";
export const PROJECTS = [
  { id: EXPEDITION_FOCUS_PROJECT, name: "Expedition Specialization", cost: 12000, sinnohChampion: true, optionalEndgame: true, dex: 0, icon: "ticket", text: "Choose Training, Wildlife or Resource Focus for idle expeditions. Specialty bonuses scale with your expedition tier at no extra ticket cost." },
  { id: ELITE_EXPEDITIONS_PROJECT, name: "Elite Expeditions", cost: 10000, sinnohChampion: true, optionalEndgame: true, dex: 0, icon: "ticket", text: "Unlock Elite and Master expedition tiers at eligible postgame destinations. Longer trips give more encounters, boosted catch rates and a choice of completion cache rewards." },
  { id: "parallelidle", name: "Parallel expeditions", cost: 10000, champion: true, dex: 0, icon: "ticket", text: "Run two idle expeditions at once with separate teams. Each uses its own ticket, balls and optional bike fuel." },
  { id: SPECIAL_ORDER_PERMIT, name: "Special Order Permit", cost: 10000, champion: true, dex: 0, icon: "ticket", text: "Spend Expedition Tickets on daily bundles in the Pokémart." },
  { id: "abilitypill", name: "Ability studies", cost: 6000, level: 30, dex: 80, badges: 6, requires: "vitamins", icon: "abilitypill", text: "One Ability Pill and rare expedition finds. More Ability Pills are available in the Battle Tower shop. Switches normal abilities only." },
  {
    id: "supplies",
    name: "Field supply research",
    cost: 600,
    level: 5,
    dex: 10,
    icon: "potion",
    text: "Fresh Water, Soda Pop, Lemonade, Moomoo Milk and Ethers in the Poké Mart.",
  },
  {
    id: "ultra",
    name: "Ultra Ball research",
    cost: 1000,
    level: 10,
    dex: 20,
    icon: "ultra",
    text: "Ultra Balls in the Poké Mart (from badge 4) and on expeditions.",
  },
  {
    id: "curios",
    name: "Held item studies",
    cost: 1600,
    level: 15,
    dex: 40,
    icon: "leftovers",
    text: "Charcoal, Mystic Water, Miracle Seed and Leftovers (one a week) in the Poké Mart.",
  },
  {
    id: "fieldkit",
    name: "Advanced field supplies",
    cost: 1000,
    level: 18,
    dex: 30,
    badges: 2,
    requires: "supplies",
    icon: "hyperpotion",
    text: "Hyper Potions (from badge 4), Elixirs, X Defend and X Speed in the Poké Mart.",
  },
  {
    id: "center",
    name: "Pokémon Center partnership",
    cost: 2400,
    level: 25,
    dex: 40,
    badges: 3,
    requires: "supplies",
    icon: "centervoucher",
    text: "Pokémon Center Vouchers in the Poké Mart: a Center visit without spending a ticket. Up to 1 a day.",
  },
  {
    id: "vsseeker",
    name: "VS Seeker research",
    cost: 3600,
    level: 30,
    dex: 60,
    badges: 4,
    requires: "center",
    icon: "vsseeker",
    text: "Oak builds you a VS Seeker: your first trainer rematch each day, Gym runs included, needs no ticket.",
  },
  {
    id: "cycleworks",
    name: "Rydel’s Cycle Works",
    cost: 2400,
    level: 20,
    dex: 40,
    badges: 2,
    requires: "supplies",
    icon: "machbike",
    text: "Complete idle expeditions faster.",
  },
  {
    id: "acrotuning",
    name: "Rydel’s Mach Tuning",
    cost: 3600,
    level: 30,
    dex: 60,
    badges: 4,
    requires: "cycleworks",
    bikeRides: 15,
    icon: "machbike",
    text: "Complete idle expeditions even faster.",
  },
  {
    id: "daycare",
    name: "Day Care",
    cost: 1200,
    level: 10,
    dex: 15,
    badges: 1,
    requires: "supplies",
    art: "daycare",
    icon: "rarecandy",
    text: "A Day Care where two Pokémon can train while you are away. A male and a female of one species, or a Ditto with anything else, can also leave an egg there.",
  },
  {
    id: "daycare2",
    name: "Second Day Care pair",
    cost: 3200,
    level: 26,
    dex: 60,
    badges: 4,
    requires: "daycare",
    art: "daycare",
    icon: "rarecandy",
    text: "A second pair of Day Care spaces.",
  },
  {
    id: "beds1",
    name: "Comfier Beds (first pair)",
    cost: 3200,
    level: 50,
    dex: 120,
    badges: 0,
    requires: "daycare",
    art: "daycare",
    icon: "destinyknot",
    text: "Fluffier pillows and softer blankets for the first Day Care pair. They get cozy faster: eggs are 50% likelier each hour (12.5% becomes 18.75%).",
  },
  {
    id: "incubator1",
    name: "Second incubator",
    cost: 1500,
    level: 12,
    dex: 20,
    badges: 2,
    requires: "supplies",
    art: "incubator",
    icon: "rarecandy",
    text: "A second egg incubator, so two eggs can hatch at once.",
  },
  {
    id: "incubator2",
    name: "Third incubator",
    cost: 3200,
    level: 24,
    dex: 60,
    badges: 4,
    requires: "incubator1",
    art: "incubator",
    icon: "rarecandy",
    text: "A third egg incubator.",
  },
  {
    id: "shinyresearch",
    name: "Shiny research",
    cost: 2400,
    level: 20,
    dex: 30,
    shinyDex: 10,
    needsCharm: true,
    requires: "incubator1",
    icon: "shinycharm",
    text: "Eggs are 25% more likely to hatch shiny. Needs shinies of 10 different Pokémon. (The Shiny Incubator is separate: it comes from becoming Grand Champion.)",
  },
  {
    id: "elemental",
    name: "Elemental charms",
    cost: 2000,
    level: 20,
    dex: 50,
    badges: 2,
    requires: "curios",
    icon: "magnet",
    text: "Type-boosting held items: Electric, Ice, Rock, Ground, Flying and Bug.",
  },
  {
    id: "logistics",
    name: "Expedition logistics",
    cost: 1600,
    level: 22,
    dex: 45,
    badges: 3,
    requires: "ultra",
    milestone: "explorer10",
    icon: "ticket",
    text: "Buy up to 5 expedition tickets a day in the Poké Mart (instead of 3).",
  },
  {
    id: "gear",
    name: "Battle gear studies",
    cost: 2800,
    level: 28,
    dex: 70,
    badges: 4,
    requires: "curios",
    icon: "shellbell",
    text: "Shell Bell, Scope Lens, Quick Claw and Focus Band.",
  },
  {
    id: "rare",
    name: "Rare charms",
    cost: 3200,
    level: 32,
    dex: 80,
    badges: 5,
    requires: "elemental",
    milestone: "dex50",
    icon: "dragonfang",
    text: "Type-boosting held items: Dark, Fighting, Poison, Ghost, Psychic, Dragon and Steel.",
  },
  {
    id: "mastery",
    name: "Champion's gear",
    cost: 4800,
    level: 40,
    dex: 100,
    badges: 7,
    requires: "gear",
    milestone: "lv50",
    icon: "choiceband",
    text: "The Choice Band in the Poké Mart, one a week.",
  },
  {
    id: "stones",
    name: "Evolution stone studies",
    cost: 800,
    level: 8,
    dex: 15,
    badges: 1,
    requires: "supplies",
    icon: "fire_stone",
    text: "Fire, Water, Thunder, Leaf and Moon Stones and the Linking Cord in the Poké Mart.",
  },
  {
    id: "tm1",
    name: "TM research I",
    cost: 1500,
    level: 12,
    dex: 20,
    badges: 1,
    requires: "supplies",
    icon: "tm06",
    text: "TMs in the Poké Mart: Toxic, Protect, Dig, Aerial Ace, Rest, Return and more, plus the early Red, Blue, Yellow and Gold, Silver, Crystal machines like Water Gun, Mimic, Swift and Curse.",
  },
  {
    id: "tm2",
    name: "TM research II",
    cost: 2400,
    level: 20,
    dex: 40,
    badges: 3,
    requires: "tm1",
    icon: "tm29",
    text: "More TMs: Psychic, Shadow Ball, Brick Break, Calm Mind, Bulk Up, Reflect and more, plus Body Slam, Headbutt, Ice Punch, Fire Punch and the other mid-game classics from Kanto and Johto.",
  },
  {
    id: "tm3",
    name: "TM research III",
    cost: 4000,
    level: 30,
    dex: 70,
    badges: 5,
    requires: "tm2",
    icon: "tm24",
    text: "Stocks the powerful TMs as your Trainer level rises from Lv. 30–39. Flamethrower (TM35) opens at Lv. 34. Also Double-Edge, Mega Kick, Fissure, Sky Attack, Zap Cannon and the other big Kanto and Johto machines.",
  },
  {
    id: "vitamins",
    name: "Vitamin research",
    cost: 2400,
    level: 18,
    dex: 30,
    badges: 2,
    requires: "supplies",
    icon: "protein",
    text: "HP Up, Protein, Iron, Calcium, Zinc and Carbos in the Poké Mart.",
  },
  // Johto's research (only listed once Johto is open; each needs that many Johto badges). 17,200 RP in all.
  // Sinnoh research: hidden until Sinnoh opens.
  {
    id: "sstones",
    region: "sinnoh",
    name: "Sinnoh evolution research",
    cost: 3200,
    level: 40,
    dex: 200,
    icon: "shiny_stone",
    text: "Sinnoh's evolution stones and items, and its incenses, in the Poké Mart.",
  },
  {
    id: "sgear",
    region: "sinnoh",
    name: "Sinnoh battle gear",
    cost: 4000,
    level: 40,
    dex: 220,
    requires: "sstones",
    icon: "lifeorb",
    text: "Sinnoh's battle items, plates, power items and berries in the Poké Mart.",
  },
  {
    id: "jstones",
    region: "johto",
    name: "Johto stone research",
    cost: 1600,
    level: 30,
    dex: 100,
    badges: 1,
    icon: "sun_stone",
    text: "Sun Stones in the Poké Mart.",
  },
  {
    id: "jitems",
    region: "johto",
    name: "Gen II trade items",
    cost: 3200,
    level: 40,
    dex: 120,
    badges: 3,
    requires: "jstones",
    icon: "kingsrock",
    text: "King's Rock, Dragon Scale and Up-Grade in the Poké Mart.",
  },
  {
    id: "jgear",
    region: "johto",
    name: "Species gear studies",
    cost: 3600,
    level: 50,
    dex: 140,
    badges: 5,
    requires: "jitems",
    icon: "lightball",
    text: "Light Ball, Thick Club, Stick, Lucky Punch, Metal Powder and Soothe Bell in the Poké Mart.",
  },
  {
    id: "jlucky",
    region: "johto",
    name: "Lucky research",
    cost: 4800,
    level: 60,
    dex: 160,
    badges: 7,
    requires: "jgear",
    icon: "luckyegg",
    text: "Lucky Egg and Amulet Coin in the Poké Mart (one of each a week).",
  },
  {
    id: "daycare3",
    region: "johto",
    name: "Third Day Care pair",
    cost: 4000,
    level: 55,
    dex: 130,
    badges: 4,
    requires: "daycare2",
    art: "daycare",
    icon: "rarecandy",
    text: "A third pair of Day Care spaces.",
  },
  {
    id: "beds2",
    name: "Comfier Beds (second pair)",
    cost: 4800,
    level: 60,
    dex: 150,
    badges: 0,
    requires: "daycare2",
    art: "daycare",
    icon: "destinyknot",
    text: "Fluffier pillows and softer blankets for the second Day Care pair. They get cozy faster: eggs are 50% likelier each hour (12.5% becomes 18.75%).",
  },
  {
    id: "beds3",
    name: "Comfier Beds (third pair)",
    cost: 7200,
    level: 75,
    dex: 200,
    badges: 0,
    requires: "daycare3",
    art: "daycare",
    icon: "destinyknot",
    text: "Fluffier pillows and softer blankets for the third Day Care pair. They get cozy faster: eggs are 50% likelier each hour (12.5% becomes 18.75%).",
  },
  // Three more Oak projects (Dec 2026): places to put research points once the earlier ones are done.
  { id: "orchard", name: "Oak's orchard", cost: 1500, level: 20, dex: 30, requires: "supplies", icon: "sitrusberry", text: "Oran, Sitrus, Lum, Leppa, the status-curing berries and Oak's own Fiwapa Berry in the Poké Mart." },
  { id: "revival", name: "Revival ward", cost: 4000, level: 40, dex: 100, badges: 6, requires: "fieldkit", icon: "maxrevive", text: "Max Revives, Revival Herbs, Max Elixirs and Sacred Ash in the Poké Mart. Max Elixirs and Sacred Ash have weekly limits." },
  { id: "knot", name: "Red string research", cost: 6000, level: 40, dex: 120, requires: "daycare2", art: "daycare", icon: "destinyknot", text: "A Destiny Knot in the Poké Mart each week: a Day Care parent holding it passes on more of its IVs." },
  ...HOENN_PROJECTS,
  // Platinum's TMs, in three batches like the first fifty.
  { id: "stm1", region: "sinnoh", name: "Sinnoh TM research I", cost: 2400, level: 40, dex: 200, icon: "tm51", text: "Platinum's utility TMs in the Poké Mart: Roost, False Swipe, Will-O-Wisp, Rock Polish, Thunder Wave and more." },
  { id: "stm2", region: "sinnoh", name: "Sinnoh TM research II", cost: 3200, level: 46, dex: 230, requires: "stm1", icon: "tm53", text: "Platinum's attacking TMs: Energy Ball, Dragon Pulse, Dark Pulse, U-turn, X-Scissor and more." },
  { id: "stm3", region: "sinnoh", name: "Sinnoh TM research III", cost: 4800, level: 52, dex: 260, requires: "stm2", icon: "tm92", text: "Platinum's strongest TMs: Focus Blast, Explosion, Giga Impact and Trick Room." },
];
// The projects a player can see: Johto's only once Johto is open.
const ticketPurchaseRetired = (p) => p?.martOrderPolicy === 1 || p?.retiredItemsVersion === 1;
export const projectsFor = (p) =>
  PROJECTS.filter((g) => (g.id !== "logistics" || !ticketPurchaseRetired(p)) && (g.id !== SPECIAL_ORDER_PERMIT || p?.specialOrdersVersion >= 1) && (g.id !== ELITE_EXPEDITIONS_PROJECT || p?.eliteExpeditionsVersion >= 1 && regionChampion(p,"sinnoh")) && (g.id !== EXPEDITION_FOCUS_PROJECT || p?.expeditionFocusVersion >= 1 && regionChampion(p,"sinnoh")) && (!g.region || regionOpen(p, g.region)) && (!g.needsCharm || (p?.items?.shinycharm || 0) > 0));
// Projects are shown in tracks, in the order they open.
export const PROJECT_TRACKS = [
  {id:"hoenn",name:"Hoenn research",ids:HOENN_PROJECTS.map(g=>g.id)},
  {id:"sinnoh",name:"Sinnoh research",ids:["sstones","sgear","stm1","stm2","stm3"]},
  {
    id: "supplies",
    name: "Supplies and balls",
    ids: ["supplies", "ultra", "fieldkit", "center", "vsseeker", "logistics", "orchard", "revival", "parallelidle", ELITE_EXPEDITIONS_PROJECT, EXPEDITION_FOCUS_PROJECT, SPECIAL_ORDER_PERMIT],
  },
  { id: "bikes", name: "Rydel’s bikes", ids: ["cycleworks", "acrotuning"] },
  {
    id: "eggs",
    name: "Eggs and Day Care",
    ids: ["daycare", "beds1", "incubator1", "incubator2", "daycare2", "beds2", "beds3", "knot", "shinyresearch"],
  },
  {
    id: "gear",
    name: "Held items and gear",
    ids: ["curios", "elemental", "gear", "rare", "mastery"],
  },
  {
    id: "training",
    name: "Moves and training",
    ids: ["stones", "tm1", "vitamins", "abilitypill", "tm2", "tm3"],
  },
  {
    id: "johto",
    name: "Johto research",
    ids: ["jstones", "jitems", "jgear", "jlucky", "daycare3"],
  },
];
// Why a project has not opened yet (null when it is available). Simulated
// accounts skip every gate.
export function projectLock(p, g) {
  if (g.id === "logistics" && ticketPurchaseRetired(p)) return "Expedition Tickets are no longer sold.";
  if (g.sinnohChampion && !regionChampion(p,"sinnoh")) return "Become Sinnoh Champion";
  if (p.simulated) return null;
  if (g.champion && !["kanto", "johto", "hoenn", "sinnoh"].some(region => regionChampion(p, region))) return "Win a Pokémon League";
  if (g.region && !regionOpen(p, g.region)) return "A new region";
  if (g.requires && !projectReady(p, g.requires))
    return `Finish ${PROJECTS.find((x) => x.id === g.requires)?.name}`;
  if (trainerLevel(p) < g.level) return `Trainer Lv. ${g.level}`;
  if (
    g.badges &&
    (g.region ? badgeCountIn(p, g.region) : badgeCount(p)) < g.badges
  )
    return `${g.badges} ${g.region ? `${g.region[0].toUpperCase()+g.region.slice(1)} ` : "Gym "}badge${g.badges > 1 ? "s" : ""}`;
  if (g.bikeRides && (p.bike?.rides || 0) < g.bikeRides) return `${g.bikeRides} bike rides`;
  if (g.milestone && !milestoneReached(p, g.milestone))
    return MILESTONES.find((m) => m.id === g.milestone)?.title;
  if (g.shinyDex && new Set(p.pokedex?.shiny || []).size < g.shinyDex)
    return `${g.shinyDex} different shinies`;
  if (g.dex && (p.pokedex?.caught?.length || 0) < g.dex) return `${g.dex} Pokédex`;
  return null;
}
export const projectAvailable = (p, g) => !projectLock(p, g);
export function projectReady(p, id) {
  const g = PROJECTS.find((g) => g.id === id);
  return (
    !!g &&
    (p.oak?.projects?.[id] || 0) >= g.cost &&
    (p.simulated ||
      (!projectLock(p, g) && (p.pokedex?.caught?.length || 0) >= g.dex))
  );
}
export function donateResearch(p, body) {
  ensureItems(p);
  const g = PROJECTS.find((g) => g.id === body.id);
  if (!g || (body.amount !== "max" && ![50, 100, 250].includes(body.amount)))
    throw Error("Choose a project and a 50, 100, 250 or Max contribution.");
  // Funding opens only when every requirement is met (level, Pokédex, badges, earlier projects); points already
  // put in before this rule stay in the project.
  if (projectLock(p, g)) throw Error("This project is not open yet.");
  // Every amount is capped at what the project still needs; Max also caps at the points held.
  const need = g.cost - (p.oak.projects[g.id] || 0);
  if (need <= 0) throw Error("This project is fully funded.");
  const amount = Math.min(body.amount === "max" ? Math.max(0, p.research || 0) : body.amount, need);
  if (amount <= 0 || (p.research || 0) < amount) throw Error("Not enough research points.");
  p.research -= amount;
  p.oak.projects[g.id] = (p.oak.projects[g.id] || 0) + amount;
  return amount;
}
const day = gameDay;
const week = gameWeek;
// A held item the player cannot use yet (a Johto or Hoenn item that arrived on a traded Pokémon before that region opened)
// goes to the Bag instead, so it never takes effect early. Items a wild Pokémon can hold are always usable.
function reclaimLockedHeld(p) {
  for (const c of p.party || []) {
    if (!c?.heldItem || itemUsable(p, c.heldItem) || idleReserved(p, c.id)) continue;
    p.items[c.heldItem] = Math.min(STACK_MAX, (p.items[c.heldItem] || 0) + 1);
    c.heldItem = null;
    syncHeldForm(c);
  }
}
export function ensureItems(p) {
  p.items ??= {};
  retireHeartScales(p);
  retireEVResetItems(p);
  // Restore previously taught machines, and fold old stacks into one unlock.
  for (const id of Object.keys(p.itemUsage || {})) {
    if (tmUnlocked(p, id)) p.items[id] = 1;
  }
  for (const id of Object.keys(p.items)) {
    if (p.items[id] > 1 && isTM(id)) p.items[id] = 1;
  }
  reclaimLockedHeld(p);
  // Candy from catches used to sit in a separate counter that could not be
  // spent; it is the same Rare Candy as the one in the bag.
  if (p.candies > 0 && !p.simulated) {
    p.items.rarecandy = (p.items.rarecandy || 0) + p.candies;
    p.candies = 0;
  }
  p.oak ??= { projects: {}, trades: {} };
  p.oak.projects ??= {};
  p.oak.trades ??= {};
  p.ultra ??= 0;
  p.master ??= 0;
  ensureTimeline(p);
  grantBadgeHMs(p);
  grantRegionHMs(p);
  // Legacy unfinished EV reset research still gets its original RP back.
  if (p.oak.projects.evreset && !p.oak.bonuses?.evreset) {
    p.research = (p.research || 0) + p.oak.projects.evreset;
    delete p.oak.projects.evreset;
  }
  // A finished research project pays its completion bonus once (old saves get theirs too).
  if (!p.simulated) {
    p.oak.bonuses ??= {};
    for (const g of PROJECTS) {
      const bonus = PROJECT_BONUS[g.id];
      if (!bonus || p.oak.bonuses[g.id] || !projectReady(p, g.id)) continue;
      p.oak.bonuses[g.id] = true;
      grantRewards(p, bonus);
    }
  }
  return p;
}
// What finishing each Oak project pays, once. Ultra Balls arrive as Great Balls
// until the Ultra Ball research is done.
export const PROJECT_BONUS = {
  acrotuning: { tickets: 2, items: { torkoalcoal: 3 } },
  cycleworks: { tickets: 1, items: { torkoalcoal: 2 } },
  shinyresearch: { great: 10, tickets: 2 },
  orchard: { items: { sitrusberry: 3, lumberry: 3 } },
  revival: { ultra: 5, items: { maxrevive: 2, revivalherb: 2 } },
  knot: { egg: "rare" },
  ...HOENN_PROJECT_BONUS,
  supplies: { great: 5, tickets: 1 },
  ultra: { ultra: 10 },
  abilitypill: { items: { abilitypill: 1 } },
  curios: { items: { rarecandy: 3 } },
  fieldkit: { ultra: 5, tickets: 1 },
  center: { tickets: 2, items: { maxrevive: 1, revive: 2 } },
  vsseeker: { tickets: 1 },
  elemental: { ultra: 5, items: { rarecandy: 3 } },
  logistics: { ultra: 8, tickets: 2 },
  gear: { ultra: 8, items: { rarecandy: 5 } },
  rare: { ultra: 10, tickets: 2, items: { maxrevive: 1 } },
  mastery: {
    ultra: 20,
    master: 1,
    tickets: 3,
    items: { rarecandy: 10, maxrevive: 2 },
  },
  daycare: { egg: "common", items: { rarecandy: 2 } },
  daycare2: { egg: "uncommon", items: { rarecandy: 2 } },
  beds1: {},
  beds2: {},
  beds3: {},
  incubator1: { egg: "common" },
  incubator2: { egg: "uncommon" },
  stones: { great: 3 },
  tm1: { ultra: 3 },
  tm2: { ultra: 5, items: { rarecandy: 2 } },
  tm3: { ultra: 8, items: { rarecandy: 3 } },
  stm1: { ultra: 5, items: { rarecandy: 1 } },
  stm2: { ultra: 8, items: { rarecandy: 2 } },
  stm3: { ultra: 10, items: { rarecandy: 3 } },
  vitamins: { ultra: 3, items: { protein: 1 } },
  jstones: { ultra: 3 },
  jitems: { ultra: 5, items: { rarecandy: 2 } },
  jgear: { ultra: 5, items: { rarecandy: 3 } },
  sstones: { ultra: 5, items: { rarecandy: 2 } },
  sgear: { ultra: 8, items: { rarecandy: 3 } },
  jlucky: { ultra: 8, master: 1, tickets: 2, items: { rarecandy: 5 } },
  daycare3: { egg: "uncommon", items: { rarecandy: 2 } },
};
export function discoverItem(p, rand, idle = false, gate = null, idleDenominator = 3) {
  ensureItems(p);
  if (rand(idle ? idleDenominator : 20) !== 0) return null;
  if (gate && !gate()) return null;
  let value = rand(100),
    id;
  const ultra = projectReady(p, "ultra");
  if (projectReady(p, "abilitypill") && value === 99) id = "abilitypill";
  // Torkoal Coal takes 2% of finds (values 9 and 10) from the top of Potion's share once you own a bike; no other range moves.
  else if ((value === 9 || value === 10) && projectReady(p, "cycleworks")) id = "torkoalcoal";
  else if (ultra && value < 5) id = "ultra";
  // Everstone takes 1% of finds, from the top of Potion's share, so no other item's range moves. The Destiny Knot is never
  // found: Oak's Red string research is the only way to get one (value 11 is back in Potion's share).
  else if (value === 12) id = "everstone";
  // Six EV berries share 6% of successful finds (1% each). Odd partners
  // still go to Potion; other drop ranges and the overall find rate are unchanged.
  else if (value >= 13 && value < 25 && value % 2 === 1) id = Object.keys(EV_BERRIES)[(value - 13) / 2];
  else {
    if (ultra) value -= 5;
    for (const [key, item] of Object.entries(ITEMS)) {
      const weight = item.weight - (ultra && key === "potion" ? 5 : 0);
      if (value < weight) {
        id = key;
        break;
      }
      value -= weight;
    }
  }
  id ??= "potion";
  // Half of Rare Candy finds become Potions; the overall find rate is unchanged.
  if (id === "rarecandy" && rand(2) !== 0) id = "potion";
  // Not region-locked, but anything else from a region that is not open yet is not found: it turns into a Potion.
  if (!itemAvailable(p, id) && id !== "everstone") id = "potion";
  const count = id === "ultra" ? p.ultra : p.items[id] || 0;
  const reserved = idleBallReservation(p,id);
  if (count + reserved >= STACK_MAX) {
    // The stack is full: the find is paid back as research at its exchange price.
    creditOverflow(p, id, 1);
    return null;
  }
  if (id === "ultra") p.ultra = Math.min(STACK_MAX, count + 1);
  else p.items[id] = Math.min(STACK_MAX, count + 1);
  return id;
}
export function idleReserved(p, id) {
  return idleReservationIds(p).has(id);
}
export function heldName(c) {
  const i = ITEMS[c.heldItem];
  // Valuables (Nugget, Pearl...) are just carried: the battle simulator has no effect for them.
  return i?.kind === "held" && !i.valuable ? i.name : "";
}
export function battleHeld(p, c) {
  return idleReserved(p, c.id) ? "" : heldName(c);
}
export function equipItem(p, id, item) {
  ensureItems(p);
  const c = p.party.find((c) => c.id === id);
  if (!c) throw Error("Choose an owned Pokémon.");
  if (idleReserved(p, id))
    throw Error(
      "This Pokémon’s held item is reserved for its idle expedition.",
    );
  if (item && !itemUsable(p, item))
    throw Error("Open that item’s region first.");
  if (item !== null && ITEMS[item]?.kind !== "held")
    throw Error("Choose a supported held item.");
  if (c.heldItem === item) return;
  if (item && (p.items[item] || 0) < 1)
    throw Error("You do not own that item.");
  if (!p.simulated && c.heldItem && (p.items[c.heldItem] || 0) >= STACK_MAX)
    throw Error("Make room in your bag first.");
  if (item) { p.items[item]--; if (!ITEMS[item].consumable) recordItemUse(p, item); }
  if (c.heldItem)
    p.items[c.heldItem] = Math.min(STACK_MAX, (p.items[c.heldItem] || 0) + 1);
  c.heldItem = item;
  syncHeldForm(c); // Giratina's Origin Form and Arceus' type follow what it holds
}
// The same plan powers the confirmation and the actual transfer. It never writes to the player.
export function planHeldGather(p, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 1000 || new Set(ids).size !== ids.length) throw Error("Choose up to 1,000 Pokémon to gather from.");
  const owned = new Map(p.party.map(c => [c.id, c]));
  const gathered = {}, transfers = [];
  let skipped = 0;
  for (const id of ids) {
    const c = owned.get(id);
    if (!c) throw Error("Choose owned Pokémon.");
    const item = c.heldItem;
    if (!item) continue;
    if (!Object.hasOwn(ITEMS, item) || idleReserved(p, id) ||
        (!p.simulated && (p.items?.[item] || 0) + (gathered[item] || 0) >= STACK_MAX)) {
      skipped++;
      continue;
    }
    gathered[item] = (gathered[item] || 0) + 1;
    transfers.push({ id, item });
  }
  return { gathered, transfers, count: transfers.length, skipped };
}

export function gatherHeldItems(p, ids, expected) {
  ensureItems(p);
  const { gathered, transfers, count, skipped } = planHeldGather(p, ids);
  if (expected !== undefined && (!expected || Object.keys(expected).length !== transfers.length ||
      !transfers.every(({ id, item }) => Object.hasOwn(expected, id) && expected[id] === item)))
    throw Error("Held items or Bag space changed. Close this preview and try again.");
  if (!count) throw Error(skipped ? "Those items cannot be gathered right now (Pokémon away, or your bag is full of them)." : "None of those Pokémon are holding an item.");
  const owned = new Map(p.party.map(c => [c.id, c]));
  for (const { id, item } of transfers) {
    const c = owned.get(id);
    p.items[item] = Math.min(STACK_MAX, (p.items[item] || 0) + 1);
    c.heldItem = null;
    syncHeldForm(c);
  }
  return { gathered, count, skipped };
}
export function consumeHeld(p, b) {
  for (const mon of b?.p1?.pokemon || []) {
    const c = p.party.find((c) => c.id === mon.set.rivalsId);
    if (!c || !ITEMS[c.heldItem]?.consumable) continue;
    const initial = mon.set.item?.toLowerCase().replace(/[^a-z]/g, "");
    if (initial === c.heldItem && (mon.ateBerry || !mon.item)) {
      recordItemUse(p, c.heldItem);
      c.heldItem = null;
    }
  }
}
export function useGrowthItem(p, id, item = "rarecandy", quantity = 1, stat = null) {
  ensureItems(p);
  const c = p.party.find((c) => c.id === id);
  if (!c || idleReserved(p, id))
    throw Error("Choose an owned Pokémon that is available.");
  if (
    !(p.items[item] > 0) ||
    !["growth", "vitamin"].includes(ITEMS[item]?.kind)
  )
    throw Error("You do not own that growth item.");
  if (!itemUsable(p, item)) throw Error("Open that item’s region first.");
  if (EV_BERRIES[item]) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw Error("Choose how many berries to use.");
    if (quantity > p.items[item]) throw Error("You do not own that many berries.");
    useEVBerry(c, item, quantity);
    p.items[item] -= quantity; recordItemUse(p, item, quantity);
    return;
  }
  if (item === "abilitypill") {
    if (quantity !== 1) throw Error("Use one Ability Pill at a time.");
    const abilities = [...new Set(speciesData(c.species, c.form)?.abilities || [])];
    if (abilities.length !== 2) throw Error("This Pokémon has only one normal ability.");
    const current = abilities.includes(c.ability) ? c.ability : abilities[c.abilitySlot || 0];
    const next = abilities.find(a => a !== current);
    const alreadyUnlocked = availableBuildTraining(c).abilities.includes(next);
    rememberBuildTraits(c);
    c.ability = next;
    c.abilitySlot = speciesData(c.species, c.form).abilities.indexOf(c.ability);
    rememberBuildTraits(c);
    if (!alreadyUnlocked) { p.items[item]--; recordItemUse(p, item); }
    return;
  }
  if (item === "naturemint") {
    if (quantity !== 1) throw Error("Use one Nature Mint at a time.");
    if (!NATURE_NAMES.includes(stat)) throw Error("Choose a Nature.");
    if ((c.nature || "Serious") === stat) throw Error(`This Pokémon already has a ${stat} Nature.`);
    const alreadyUnlocked = availableBuildTraining(c).natures.includes(stat);
    rememberBuildTraits(c);
    c.originalNature ??= c.nature || "Serious";
    c.nature = stat;
    rememberBuildTraits(c);
    if (!alreadyUnlocked) { p.items[item]--; recordItemUse(p, item); }
    return;
  }
  if (item === "mastertrainingcandy" || item === "competitivetrainingkit") {
    if (p.encounter || p.gymRun?.active || p.leagueRun?.active || inDaycare(p, id))
      throw Error("This Pokémon is busy. Finish its activity first.");
    if (quantity !== 1) throw Error("Use one training item at a time.");
    if (item === "mastertrainingcandy") {
      if (!needsFullEVBank(c)) throw Error("Every earned EV is already 252.");
      c.trainedEvs = fullEVBank();
      // The bank fills but the existing active allocation and saved builds stay exact.
    } else {
      const plan = validateKitTraining(c, stat);
      const data = speciesData(c.species, c.form);
      // Preserve the current species, active moves and held item; normal
      // level-up moves still unlock in the learned-move collection.
      normalizeGrowth(c);
      const existingMoves = [...ownedMoves(c)];
      while (c.level < 50) gainExperience(p,c,Math.max(1,experienceNeeded(c)-(c.xp||0)),undefined,undefined,false,50);
      c.moveIds = existingMoves;
      c.ivs = plan.ivs;
      c.trainedEvs = fullEVBank();
      c.evs = plan.evs;
      c.activeEVAllocationManual = true;
      rememberBuildTraits(c);
      c.originalNature ??= c.nature || "Serious";
      c.nature = plan.nature;
      c.ability = plan.ability;
      c.abilitySlot = data.abilities.indexOf(plan.ability);
      c.trainedAbilities = [...new Set([...(c.trainedAbilities||[]), ...plan.legal])];
      rememberBuildTraits(c);
      if (c.cond) {
        const level = Math.min(100,c.level);
        const maxhp = data.number===292?1:Math.floor(((2*data.baseStats.hp+c.ivs.hp+Math.floor(c.evs.hp/4))*level)/100)+level+10;
        c.cond.hp = Math.max(0,Math.min(c.cond.hp??maxhp,maxhp));
        c.cond.maxhp = maxhp;
      }
      bump(p,"hyper");
    }
    p.items[item]--;
    recordItemUse(p,item);
    return;
  }
  if (item === "rustybottlecap") {
    if (p.encounter || p.gymRun?.active || p.leagueRun?.active || inDaycare(p, id))
      throw Error("This Pokémon is busy. Finish its activity first.");
    if (quantity !== 1) throw Error("Use one Bottle Cap at a time.");
    if (!STAT_KEYS.includes(stat)) throw Error("Choose one stat to set to 0 IV.");
    if ((c.ivs?.[stat] ?? 31) === 0) throw Error("That stat’s IV is already 0.");
    c.ivs = { ...(c.ivs || {}), [stat]: 0 };
    if (stat === "hp" && c.cond) {
      const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
      const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + Math.floor((c.evs?.hp || 0) / 4)) * level) / 100) + level + 10;
      // A smaller maximum must never revive or faint a Pokémon, or heal damage.
      if (c.cond.hp > 0) c.cond.hp = Math.max(1, Math.min(maxhp, c.cond.hp + Math.min(0, maxhp - (c.cond.maxhp ?? maxhp))));
      c.cond.maxhp = maxhp;
    }
    p.items[item]--;
    recordItemUse(p, item);
    bump(p, "hyper");
    return;
  }
  if (item === "bottlecap" || item === "goldbottlecap") {
    const gold = item === "goldbottlecap";
    if (quantity !== 1) throw Error("Use one Bottle Cap at a time.");
    if (!gold && !STAT_KEYS.includes(stat)) throw Error("Choose one stat to hyper train.");
    const stats = gold ? STAT_KEYS : [stat];
    if (stats.every((k) => (c.ivs?.[k] ?? 31) >= 31)) throw Error(gold ? "Every IV is already 31." : "That stat’s IV is already 31.");
    c.ivs = { ...(c.ivs || {}), ...Object.fromEntries(stats.map((k) => [k, 31])) };
    if (stats.includes("hp") && c.cond) {
      const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
      const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + 31 + Math.floor((c.evs?.hp || 0) / 4)) * level) / 100) + level + 10;
      if (c.cond.hp > 0) c.cond.hp += Math.max(0, maxhp - c.cond.maxhp);
      c.cond.hp = Math.min(c.cond.hp, maxhp); c.cond.maxhp = maxhp;
    }
    p.items[item]--;
    recordItemUse(p, item);
    bump(p, "hyper");
    return;
  }
  if (item === "beautytreat") {
    if (quantity !== 1) throw Error("Use one Beauty Treat at a time.");
    if (c.species !== "Feebas" || (c.beauty || 0) >= 255)
      throw Error("It won’t have any effect.");
    c.beauty = Math.min(255, (c.beauty || 0) + 40);
    p.items[item]--;
    recordItemUse(p, item);
    return;
  }
  if (ITEMS[item].kind === "vitamin") {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw Error("Choose how many vitamins to use.");
    const used = Math.min(quantity, vitaminMax(c, item, p.items[item]));
    if (!used) throw Error("It won't have any effect.");
    for (let i = 0; i < used; i++) useVitamin(c, item);
    p.items[item] -= used;
    recordItemUse(p, item, used);
    return;
  }
  const max = item === "rarecandy" ? Math.min(p.items[item], 100 - c.level) : 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > max)
    throw Error(
      "Choose a quantity within your stock and the Pokémon’s remaining levels.",
    );
  if (item === "rarecandy") {
    normalizeGrowth(c);
    for (let i = 0; i < quantity; i++)
      gainExperience(p, c, experienceNeeded(c) - c.xp);
  } else {
    const evolution = evolutionFor(c, item, p);
    if (!evolution) throw Error("This Pokémon cannot evolve with that item.");
    normalizeGrowth(c);
    if (evolution.method === "trade_item") { c.heldItem = null; syncHeldForm(c); }
    evolvePokemon(p, c, evolution.target);
  }
  p.items[item] -= quantity;
  recordItemUse(p, item, quantity);
}

export const useRareCandy = useGrowthItem;
// Every HM whose Gym badge the player holds (FireRed: badge 1 Flash, 2 Cut, 3 Fly, 4 Strength, 5 Surf,
// 6 Rock Smash, 7 Waterfall). Returns the HM ids newly given.
export function grantBadgeHMs(p) {
  const given = [];
  const held = (n) => (p.badges || []).includes(BADGES[n - 1]?.id);
  for (const [n, , badge] of HMS) {
    const id = hmId(n);
    if (held(badge) && !(p.items?.[id] > 0)) {
      p.items ??= {};
      p.items[id] = 1;
      given.push(id);
    }
  }
  return given;
}
// Johto's HM Whirlpool arrives with the Glacier Badge, once Johto is open. Returns the HM ids newly given.
export function grantRegionHMs(p) {
  const given = [];
  const give = (id) => {
    if (p.items?.[id] > 0) return;
    p.items ??= {};
    p.items[id] = 1;
    given.push(id);
  };
  if (
    regionOpen(p, "johto") &&
    (p.simulated || (p.badges || []).includes(WHIRLPOOL_BADGE))
  )
    give(WHIRLPOOL_ID);
  if (regionOpen(p, "hoenn"))
    for (const [id, badge] of HOENN_HMS)
      if (p.simulated || (p.badges || []).includes(badge)) give(id);
  if (regionOpen(p, "sinnoh"))
    for (const { id, badge } of SINNOH_HMS)
      if (p.simulated || (p.badges || []).includes(badge)) give(id);
  return given;
}
// A final vitamin may grant fewer than 10 EVs when either cap is close.
export function vitaminCapacity(c, item) {
  return ITEMS[item]?.kind === "vitamin" ? trainingRoom(c, ITEMS[item].stat) : 0;
}
export function vitaminRoom(c, item) {
  return Math.min(10, vitaminCapacity(c, item));
}
export function vitaminMax(c, item, stock) {
  return Math.max(0, Math.min(stock, Math.ceil(vitaminCapacity(c, item) / 10)));
}
export function useVitamin(c, item) {
  const add = vitaminRoom(c, item);
  if (add <= 0) throw Error("It won't have any effect.");
  addTrainedEVs(c, ITEMS[item].stat, add);
  adjustFriendship(c, "vitamin");
  return add;
}
const berryActions = {
  oranberry: { heal: 10 },
  sitrusberry: { heal: 30 },
  // Fiwapa Berry: a quarter of max HP (the one berry that stands in for Figy, Wiki, Mago, Aguav and Iapapa).
  fiwapaberry: { healFraction: 4 },
  lumberry: { cure: true },
};
// Revives and PP restorers work in battle too, with the same effects as from the Bag outside it. `one`: the player picks
// which move.
export const BATTLE_RESTORE = {
  revive: { revive: 0.5 },
  maxrevive: { revive: 1 },
  revivalherb: { revive: 1 },
  ether: { pp: 10, one: true },
  maxether: { pp: "all", one: true },
  elixir: { pp: 10 },
  maxelixir: { pp: "all" },
};
export function battleUsable(id) {
  return ITEMS[id]?.kind === "battle" || Object.hasOwn(berryActions, id) || Object.hasOwn(BATTLE_RESTORE, id);
}
// Brings back a fainted Pokémon on the bench, or refills move PP.
function prepareRestore(p, b, side, item, rule, mon, body) {
  if (rule.revive) {
    if (!mon.fainted && mon.hp > 0) throw Error("That Pokémon has not fainted.");
    if (mon.position < side.active.length) throw Error("A Revive only works on a Pokémon waiting on your bench.");
    return () => {
      b.add("message", `${p.name} used ${item.name}!`);
      mon.fainted = false;
      mon.faintQueued = false;
      mon.subFainted = false;
      mon.status = "";
      mon.hp = Math.max(1, Math.ceil(mon.maxhp * rule.revive));
      side.pokemonLeft++;
      b.add("message", `${mon.name} was revived!`);
    };
  }
  if (mon.fainted || mon.hp <= 0) throw Error("That Pokémon has fainted. Use a Revive.");
  const slots = [...new Set([...mon.baseMoveSlots, ...mon.moveSlots])];
  const chosen = rule.one ? slots.filter((s) => s.id === body.move) : slots;
  if (!chosen.length) throw Error("Choose a move.");
  const refill = (s) => (rule.pp === "all" ? s.maxpp : Math.min(s.maxpp, s.pp + rule.pp));
  if (!chosen.some((s) => refill(s) > s.pp)) throw Error("Its moves are already full.");
  return () => {
    b.add("message", `${p.name} used ${item.name}!`);
    for (const s of chosen) {
      s.pp = refill(s);
      if (s.pp > 0 && s.disabledSource === "") s.disabled = false;
    }
    b.add("message", rule.one ? `${mon.name}'s ${chosen[0].move} PP was restored.` : `${mon.name}'s PP was restored.`);
  };
}
export function prepareBattleItem(p, b, sideId, body) {
  ensureItems(p);
  const item = ITEMS[body.item];
  if (!b || b.ended || !battleUsable(body.item))
    throw Error("Choose a usable battle item.");
  const side = b[sideId];
  if (
    !side.activeRequest?.active ||
    side.activeRequest.forceSwitch ||
    side.choice.actions.length
  )
    throw Error("Choose a healthy active Pokémon first.");
  const mon = side.pokemon.find((c) =>
    body.id ? c.set.rivalsId === body.id : c.isActive,
  );
  const rule = BATTLE_RESTORE[body.item];
  if (!mon || (!rule && (mon.fainted || mon.hp <= 0)))
    throw Error("Choose a conscious party Pokémon.");
  if (!(p.items[body.item] > 0)) throw Error("You do not own that item.");
  if (rule) {
    useBasePP(b);
    return prepareRestore(p, b, side, item, rule, mon, body);
  }
  const { heal: flatHeal, healFraction, cure, boost, crit, mist } = berryActions[body.item] || item;
  const heal = healFraction ? Math.max(1, Math.floor(mon.maxhp / healFraction)) : flatHeal;
  const cures =
    cure === true
      ? !!mon.status
      : cure === "psn"
        ? ["psn", "tox"].includes(mon.status)
        : !!cure && mon.status === cure;
  if (heal && !cure && mon.hp >= mon.maxhp)
    throw Error("This Pokémon already has full HP.");
  if (heal && cure && mon.hp >= mon.maxhp && !cures)
    throw Error("It won't have any effect.");
  if (cure && !heal && !mon.status)
    throw Error("This Pokémon has no status to cure.");
  if (cure && !heal && !cures) throw Error("It won't have any effect.");
  if (crit && mon.volatiles?.focusenergy)
    throw Error("It's already getting pumped.");
  if (mist && b[sideId].sideConditions?.mist)
    throw Error("Guard Spec. is already working.");
  if (boost && (!mon.isActive || mon.boosts[boost] >= 6))
    throw Error("Choose your active Pokémon with room for a stat boost.");
  return () => {
    b.add(
      "message",
      berryActions[body.item]
        ? `${mon.name} ate its ${item.name}!`
        : `${p.name} used ${item.name}!`,
    );
    if (heal) {
      mon.heal(heal);
      b.add("-heal", mon, mon.getHealth, "[from] item: " + item.name);
    }
    if (cure && cures) mon.cureStatus();
    // Dire Hit works like Focus Energy, as in Gen 3; Guard Spec. sets up Mist for 5 turns.
    if (crit) mon.addVolatile("focusenergy");
    if (mist) b[sideId].addSideCondition("mist", mon);
    if (boost)
      b.boost({ [boost]: 1 }, mon, mon, {
        id: body.item,
        name: item.name,
        effectType: "Item",
      });
  };
}
export function lockBattleItem(p, b, side, body) {
  const apply = prepareBattleItem(p, b, side, body);
  p.items[body.item]--;
  recordItemUse(p, body.item);
  // X items raise the friendship of the Pokémon they're used on (FireRed's BATTLE_ITEM event).
  if (ITEMS[body.item]?.boost) {
    const mon = b[side].pokemon.find((m) =>
      body.id ? m.set.rivalsId === body.id : m.isActive,
    );
    adjustFriendship(
      p.party.find((c) => c.id === mon?.set?.rivalsId),
      "battleItem",
    );
  }
  b[side].choice.actions = [{ choice: "pass" }];
  b[side].choice.cantUndo = true;
  return apply;
}
// A failed capture attempt consumes the player's turn like any item.
export function spendCatchTurn(entry) {
  const b = entry.battle;
  b.p1.choice.actions = [{ choice: "pass" }];
  b.p1.choice.cantUndo = true;
  advanceAI(b);
}
export function useBattleItem(p, entry, body) {
  const b = entry?.battle;
  lockBattleItem(p, b, "p1", body)();
  advanceAI(b);
  if (entry.kind === "wild") consumeHeld(p, b);
}
export function refillItems(p) {
  ensureItems(p);
  if (p.simulated && !p.finiteSupplies) {
    for (const id of Object.keys(ITEMS)) p.items[id] = 50;
    p.ultra = Math.max(0, 50 - (idleBallReservation(p, "ultra")));
    p.master = 50;
    p.money = 999999; // simulated saves can buy anything
  }
  return p;
}
