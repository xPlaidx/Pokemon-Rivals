import gen4Items from "./data/gen4-items.json" with { type: "json" };
import { EV_BERRIES } from "./ev-berries.js";
import gen12 from "./data/gen12-machines.json" with { type: "json" };
// What the Poké Mart sells, at what price, and what opens each item. Plain data with no imports, so the
// reward code can read prices without a circular import. The rules live in mart.js.
//
// Prices are Emerald's (pokeemerald src/data/items.h) wherever Emerald sells the item. Emerald never sold
// held items, Elixirs or Pokémon Center Vouchers, so those prices are ours.
// Gates: `badges` (Gym badges), `level` (Trainer level) and `project` (an Oak's Lab project, finished).
// `limit`/`period`: at most that many a day or week; `boost`: a finished project that raises the limit.

export const MART_SECTIONS = [
  { id: "balls", name: "Balls" },
  { id: "medicine", name: "Medicine" },
  { id: "battle", name: "Battle" },
  { id: "tms", name: "TMs" },
  { id: "evolution", name: "Evolution" },
  { id: "vitamins", name: "Vitamins" },
  { id: "held", name: "Held items" },
  { id: "travel", name: "Travel" },
];

// The Gen 3 TMs 01-50 as in FireRed (pokefirered src/data/items.json; the same moves and prices as Emerald):
// [number, move id, price, Oak project that stocks it]. TM research I has the early utility moves, II the
// mid-game attacks, III the strongest ones. Each TM also needs a Trainer level (TM_LEVELS below). New regions
// can add their own TMs and items here later.
export const TMS = [
  [1, "focuspunch", 3000, "tm2"],
  [2, "dragonclaw", 3000, "tm2"],
  [3, "waterpulse", 3000, "tm1"],
  [4, "calmmind", 3000, "tm2"],
  [5, "roar", 1000, "tm1"],
  [6, "toxic", 3000, "tm1"],
  [7, "hail", 3000, "tm2"],
  [8, "bulkup", 3000, "tm2"],
  [9, "bulletseed", 3000, "tm1"],
  [10, "hiddenpower", 3000, "tm1"],
  [11, "sunnyday", 2000, "tm1"],
  [12, "taunt", 3000, "tm2"],
  [13, "icebeam", 3000, "tm3"],
  [14, "blizzard", 5500, "tm3"],
  [15, "hyperbeam", 7500, "tm3"],
  [16, "lightscreen", 3000, "tm2"],
  [17, "protect", 3000, "tm1"],
  [18, "raindance", 2000, "tm1"],
  [19, "gigadrain", 3000, "tm2"],
  [20, "safeguard", 3000, "tm2"],
  [21, "frustration", 1000, "tm1"],
  [22, "solarbeam", 3000, "tm3"],
  [23, "irontail", 3000, "tm2"],
  [24, "thunderbolt", 3000, "tm3"],
  [25, "thunder", 5500, "tm3"],
  [26, "earthquake", 3000, "tm3"],
  [27, "return", 1000, "tm1"],
  [28, "dig", 2000, "tm1"],
  [29, "psychic", 2000, "tm2"],
  [30, "shadowball", 3000, "tm2"],
  [31, "brickbreak", 3000, "tm2"],
  [32, "doubleteam", 2000, "tm1"],
  [33, "reflect", 3000, "tm2"],
  [34, "shockwave", 3000, "tm1"],
  [35, "flamethrower", 3000, "tm3"],
  [36, "sludgebomb", 1000, "tm2"],
  [37, "sandstorm", 2000, "tm2"],
  [38, "fireblast", 5500, "tm3"],
  [39, "rocktomb", 3000, "tm1"],
  [40, "aerialace", 3000, "tm1"],
  [41, "torment", 3000, "tm2"],
  [42, "facade", 3000, "tm2"],
  [43, "secretpower", 3000, "tm1"],
  [44, "rest", 3000, "tm1"],
  [45, "attract", 3000, "tm1"],
  [46, "thief", 3000, "tm1"],
  [47, "steelwing", 3000, "tm1"],
  [48, "skillswap", 3000, "tm2"],
  [49, "snatch", 3000, "tm2"],
  [50, "overheat", 3000, "tm3"],
  // Platinum's TM51-92 (its own prices, at least 1,000), stocked by Sinnoh's three TM research projects.
  [51, "roost", 2000, "stm1"],
  [52, "focusblast", 5500, "stm3"],
  [53, "energyball", 3000, "stm2"],
  [54, "falseswipe", 2000, "stm1"],
  [55, "brine", 3000, "stm2"],
  [56, "fling", 2000, "stm1"],
  [57, "chargebeam", 3000, "stm2"],
  [58, "endure", 2000, "stm1"],
  [59, "dragonpulse", 3000, "stm2"],
  [60, "drainpunch", 3000, "stm2"],
  [61, "willowisp", 2000, "stm1"],
  [62, "silverwind", 3000, "stm2"],
  [63, "embargo", 2000, "stm1"],
  [64, "explosion", 7500, "stm3"],
  [65, "shadowclaw", 3000, "stm2"],
  [66, "payback", 3000, "stm2"],
  [67, "recycle", 1000, "stm1"],
  [68, "gigaimpact", 7500, "stm3"],
  [69, "rockpolish", 1500, "stm1"],
  [70, "flash", 1000, "stm1"],
  [71, "stoneedge", 3000, "stm2"],
  [72, "avalanche", 3000, "stm2"],
  [73, "thunderwave", 2000, "stm1"],
  [74, "gyroball", 3000, "stm2"],
  [75, "swordsdance", 1500, "stm1"],
  [76, "stealthrock", 2000, "stm1"],
  [77, "psychup", 1500, "stm1"],
  [78, "captivate", 1500, "stm1"],
  [79, "darkpulse", 3000, "stm2"],
  [80, "rockslide", 3000, "stm2"],
  [81, "xscissor", 3000, "stm2"],
  [82, "sleeptalk", 1000, "stm1"],
  [83, "naturalgift", 2000, "stm1"],
  [84, "poisonjab", 3000, "stm2"],
  [85, "dreameater", 3000, "stm2"],
  [86, "grassknot", 3000, "stm2"],
  [87, "swagger", 1500, "stm1"],
  [88, "pluck", 3000, "stm2"],
  [89, "uturn", 3000, "stm2"],
  [90, "substitute", 2000, "stm1"],
  [91, "flashcannon", 3000, "stm2"],
  [92, "trickroom", 5500, "stm3"],
];
export const tmId = (n) => `tm${String(n).padStart(2, "0")}`;
// Within each research batch TMs open with Trainer level, cheapest first: research I from Lv. 12 (two a level),
// II from Lv. 20 (two a level), III from Lv. 30 (one a level).
const BATCH = { tm1: [12, 2], tm2: [20, 2], tm3: [30, 1], stm1: [40, 3], stm2: [46, 4], stm3: [52, 1] };
export const TM_LEVELS = Object.fromEntries(
  Object.entries(BATCH).flatMap(([project, [base, perLevel]]) =>
    TMS.filter((t) => t[3] === project)
      .sort((a, b) => a[2] - b[2] || a[0] - b[0])
      .map((t, i) => [tmId(t[0]), base + Math.floor(i / perLevel)]),
  ),
);

// FireRed's HMs and the badge that grants each (party_menu.c: field move n needs badge n + 1). HMs are never
// used up and never sold. HM08 Dive is Hoenn-only.
export const HMS = [
  [1, "cut", 2],
  [2, "fly", 3],
  [3, "surf", 5],
  [4, "strength", 4],
  [5, "flash", 1],
  [6, "rocksmash", 6],
  [7, "waterfall", 7],
];
export const hmId = (n) => `hm${String(n).padStart(2, "0")}`;

// Red/Blue/Yellow's and Gold/Silver/Crystal's machines for moves no other TM here teaches (Mega Punch, Headbutt, ...),
// from pret/pokered and pret/pokecrystal (shared/data/gen12-machines.json, scripts/import-gen12-machines.mjs). Each keeps
// its own game's number, real price and real species compatibility. Their numbers repeat the Gen 3 ones, so ids and
// names carry the game: `tmk` + the Gen 1 number (Kanto, open to everyone), `tmj` + the Gen 2 number (Johto). Swift is
// a TM in both games: one Kanto item, open to every species either game's TM39 taught. Moves that already have a TM,
// HM or tutor here (Swords Dance, Rock Slide, Substitute, ...) keep it, so nothing is sold twice.
const OWNED_MOVES = new Set([...TMS.map((t) => t[1]), ...HMS.map((h) => h[1]), "whirlpool", "dive", "defog", "rockclimb"]);
// Which Oak TM research stocks each: I the weak and utility moves, II the mid attacks, III the strongest.
const GEN12_TIER = {
  1: "whirlwind watergun payday rage megadrain dragonrage teleport mimic bide metronome swift softboiled psywave curse rollout sweetscent snore mudslap defensecurl detect furycutter nightmare",
  2: "megapunch razorwind bodyslam takedown bubblebeam submission counter seismictoss triattack headbutt icywind dragonbreath icepunch thunderpunch firepunch",
  3: "megakick horndrill doubleedge fissure selfdestruct eggbomb skullbash skyattack dynamicpunch zapcannon",
};
const GEN12_PROJECT = Object.fromEntries(
  Object.entries(GEN12_TIER).flatMap(([tier, moves]) => moves.split(" ").map((m) => [m, `tm${tier}`])),
);
export const GEN12_TMS = [];
// Species that can learn each Gen 1/2 machine item.
export const GEN12_SPECIES = {};
for (const [game, prefix, region] of [["gen1", "tmk", null], ["gen2", "tmj", "johto"]])
  for (const t of gen12[game]) {
    if (OWNED_MOVES.has(t.move)) continue;
    const have = GEN12_TMS.find((x) => x.move === t.move);
    if (have) {
      GEN12_SPECIES[have.id] = new Set([...GEN12_SPECIES[have.id], ...t.species]);
      continue;
    }
    if (!GEN12_PROJECT[t.move]) throw Error(`No TM research for ${t.move}`);
    const id = `${prefix}${String(t.n).padStart(2, "0")}`;
    GEN12_TMS.push({ id, game: game === "gen1" ? 1 : 2, n: t.n, move: t.move, price: t.price, project: GEN12_PROJECT[t.move], region });
    GEN12_SPECIES[id] = new Set(t.species);
  }
// They open with Trainer level inside the same spans as the first fifty (I from Lv. 12, II from 20, III from 30, ten
// levels each), cheapest first.
for (const [project, [base]] of Object.entries({ tm1: BATCH.tm1, tm2: BATCH.tm2, tm3: BATCH.tm3 })) {
  const list = GEN12_TMS.filter((t) => t.project === project).sort((a, b) => a.price - b.price || a.game - b.game || a.n - b.n);
  list.forEach((t, i) => (TM_LEVELS[t.id] = base + Math.floor((i * 10) / list.length)));
}

// Vitamins: +10 EVs in one stat, only while that stat has fewer than 100 EVs (Emerald's EV_ITEM_RAISE_LIMIT),
// and never past 510 in total.
export const VITAMINS = {
  hpup: { name: "HP Up", stat: "hp" },
  protein: { name: "Protein", stat: "atk" },
  iron: { name: "Iron", stat: "def" },
  calcium: { name: "Calcium", stat: "spa" },
  zinc: { name: "Zinc", stat: "spd" },
  carbos: { name: "Carbos", stat: "spe" },
};

const stones = [
  "fire_stone",
  "water_stone",
  "thunder_stone",
  "leaf_stone",
  "moon_stone",
  "linking_cord",
];
// Gen 4's stock (listed only once Sinnoh is open): Rivals prices, in line with the Gen 2 and 3 items.
const GEN4_STOCK = {
  stone: { section: "evolution", price: 2100, project: "sstones" },
  trade: { section: "evolution", price: 3000, project: "sstones" },
  incense: { section: "held", price: 2000, project: "sstones" },
  battle: { section: "held", price: 6000, project: "sgear" },
  plate: { section: "held", price: 3000, project: "sgear" },
  power: { section: "held", price: 3000, project: "sgear" },
  berry: { section: "held", price: 500, project: "sgear" },
  ball: { section: "balls", price: 1000 },
};
export const MART = {
  silkscarf: { section: "held", price: 3000, project: "fieldkit" },
  ...Object.fromEntries(["fastball", "friendball", "heavyball", "levelball", "loveball", "lureball", "moonball"].map(id => [id, { section: "balls", price: 1000 }])),
  xaccuracy: { section: "battle", price: 950, project: "fieldkit" },
  xspdef: { section: "battle", price: 350, project: "fieldkit" },
  ...Object.fromEntries(gen4Items.items.map((e) => [e.id, { ...GEN4_STOCK[e.group] }])),
  ...Object.fromEntries(Object.keys(EV_BERRIES).map(id => [id, { section: "vitamins", price: 500, project: "vitamins" }])),
  escaperope: { section: "travel", price: 500 },
  punchingbag: { section: "vitamins", price: 20000, project: "vitamins" },
  evresetband: { section: "vitamins", price: 3000, project: "vitamins" },
  // Silver and Gold Bottle Caps and Nature Mints are not sold here: they will be Battle Point purchases only (Battle Tower).
  // Rivals availability/prices for Hoenn items not sold in the cartridge.
  beautytreat: {
    project: "hfield", section: "evolution", price: 1000 },
  seaincense: {
    project: "hincense", section: "held", price: 3000 },
  laxincense: {
    project: "hincense", section: "held", price: 3000 },
  deepseatooth: {
    project: "hsea", section: "held", price: 5000 },
  deepseascale: {
    project: "hsea", section: "held", price: 5000 },
  souldew: {
    project: "hsoul", section: "held", price: 10000, limit: 1, period: "week" },
  whiteherb: {
    project: "hherbs", section: "held", price: 3000 },
  mentalherb: {
    project: "hherbs", section: "held", price: 3000 },
  everstone: {
    project: "hfield", section: "held", price: 2000 },
  // Balls (stored as p.balls, p.great and p.ultra).
  basic: { section: "balls", price: 200 },
  great: { section: "balls", price: 450, badges: 3 },
  ultra: { section: "balls", price: 900, badges: 4, project: "ultra" },
  // Gen 3 specialty balls open with Trainer level (the Premier Ball is never sold: the clerk adds one for every 10 balls of any kind bought at once).
  netball: { section: "balls", price: 1000, level: 15 },
  nestball: { section: "balls", price: 1000, level: 15 },
  repeatball: { section: "balls", price: 1000, level: 20 },
  diveball: { section: "balls", price: 1000, level: 20 },
  timerball: { section: "balls", price: 1000, level: 25 },
  luxuryball: { section: "balls", price: 1000, level: 30 },
  // Status heals, Max Potion, Full Restore, Max Ether, PP Up / PP Max (Emerald prices).
  antidote: { section: "medicine", price: 100 },
  paralyzeheal: { section: "medicine", price: 200 },
  awakening: { section: "medicine", price: 250, badges: 1 },
  burnheal: { section: "medicine", price: 250, badges: 1 },
  iceheal: { section: "medicine", price: 250, badges: 2 },
  maxpotion: { section: "medicine", price: 2500, badges: 6 },
  fullrestore: { section: "medicine", price: 3000, badges: 7 },
  maxether: {
    section: "medicine",
    price: 2000,
    project: "fieldkit",
    level: 25,
  },
  ppup: { section: "vitamins", price: 9800, project: "vitamins" },
  ppmax: { section: "vitamins", price: 20000, project: "vitamins", level: 35 },
  // Medicine.
  potion: { section: "medicine", price: 300 },
  superpotion: { section: "medicine", price: 700, badges: 1 },
  fullheal: { section: "medicine", price: 600, badges: 2 },
  revive: { section: "medicine", price: 1500, badges: 3 },
  hyperpotion: {
    section: "medicine",
    price: 1200,
    badges: 4,
    project: "fieldkit",
  },
  freshwater: { section: "medicine", price: 200, project: "supplies" },
  sodapop: { section: "medicine", price: 300, project: "supplies" },
  lemonade: { section: "medicine", price: 350, project: "supplies" },
  moomoomilk: { section: "medicine", price: 500, project: "supplies" },
  ether: { section: "medicine", price: 1200, project: "supplies" },
  elixir: { section: "medicine", price: 3000, project: "fieldkit" },
  centervoucher: {
    section: "medicine",
    price: 3000,
    project: "center",
    limit: 1,
    period: "day",
  },
  // Battle items.
  xattack: { section: "battle", price: 500, level: 10 },
  xdefend: { section: "battle", price: 550, project: "fieldkit" },
  xspeed: { section: "battle", price: 350, project: "fieldkit" },
  xspecial: { section: "battle", price: 350, level: 10 },
  direhit: { section: "battle", price: 650, badges: 2 },
  guardspec: { section: "battle", price: 700, badges: 2 },
  // Repels.
  repel: { section: "travel", price: 350 },
  superrepel: { section: "travel", price: 500, badges: 2 },
  maxrepel: { section: "travel", price: 700, badges: 4 },
  // Evolution stones (and the Linking Cord, which stands in for trading).
  ...Object.fromEntries(
    stones.map((id) => [
      id,
      { section: "evolution", price: 2100, project: "stones" },
    ]),
  ),
  // Johto stock: only listed once Johto is open (region-content.js).
  sun_stone: { section: "evolution", price: 2100, project: "jstones" },
  ...Object.fromEntries(
    [
      ["kingsrock", 3000],
      ["dragonscale", 5000],
      ["upgrade", 5000],
    ].map(([id, price]) => [id, { section: "held", price, project: "jitems" }]),
  ),
  ...Object.fromEntries(
    [
      "soothebell",
      "lightball",
      "thickclub",
      "stick",
      "luckypunch",
      "metalpowder",
    ].map((id) => [
      id,
      {
        section: "held",
        price: id === "soothebell" ? 3000 : 2000,
        project: "jgear",
      },
    ]),
  ),
  luckyegg: {
    section: "held",
    price: 10000,
    project: "jlucky",
    limit: 1,
    period: "week",
  },
  amuletcoin: {
    section: "held",
    price: 10000,
    project: "jlucky",
    limit: 1,
    period: "week",
  },
  // Vitamins.
  ...Object.fromEntries(
    Object.keys(VITAMINS).map((id) => [
      id,
      { section: "vitamins", price: 9800, project: "vitamins" },
    ]),
  ),
  // TMs.
  ...Object.fromEntries(
    TMS.map(([n, , price, project]) => [
      tmId(n),
      { section: "tms", price: price * 3, project, level: TM_LEVELS[tmId(n)] },
    ]),
  ),
  ...Object.fromEntries(
    GEN12_TMS.map(({ id, price, project }) => [id, { section: "tms", price: price * 3, project, level: TM_LEVELS[id] }]),
  ),
  // Held items (our prices).
  ...Object.fromEntries(
    ["charcoal", "mysticwater", "miracleseed"].map((id) => [
      id,
      { section: "held", price: 1000, project: "curios" },
    ]),
  ),
  leftovers: {
    section: "held",
    price: 5000,
    project: "curios",
    limit: 1,
    period: "week",
  },
  ...Object.fromEntries(
    [
      "magnet",
      "nevermeltice",
      "hardstone",
      "softsand",
      "sharpbeak",
      "silverpowder",
    ].map((id) => [id, { section: "held", price: 1000, project: "elemental" }]),
  ),
  ...Object.fromEntries(
    [
      "blackglasses",
      "blackbelt",
      "poisonbarb",
      "spelltag",
      "twistedspoon",
      "dragonfang",
      "metalcoat",
    ].map((id) => [id, { section: "held", price: 1500, project: "rare" }]),
  ),
  ...Object.fromEntries(
    ["shellbell", "scopelens", "quickclaw", "focusband"].map((id) => [
      id,
      { section: "held", price: 3000, project: "gear" },
    ]),
  ),
  choiceband: {
    section: "held",
    price: 10000,
    project: "mastery",
    limit: 1,
    period: "week",
  },
  // Oak's three later projects: berries, revival supplies and the Destiny Knot. Rare Candy stays a reward only.
  oranberry: { section: "held", price: 100, project: "orchard" },
  ...Object.fromEntries(["chestoberry", "pechaberry", "rawstberry", "aspearberry", "persimberry"].map((id) => [id, { section: "held", price: 250, project: "orchard" }])),
  ...Object.fromEntries(["sitrusberry", "lumberry", "leppaberry", "fiwapaberry"].map((id) => [id, { section: "held", price: 1000, project: "orchard" }])),
  maxrevive: { section: "medicine", price: 8000, project: "revival" },
  revivalherb: { section: "medicine", price: 5600, project: "revival" },
  maxelixir: { section: "medicine", price: 9000, project: "revival", limit: 3, period: "week" },
  sacredash: { section: "medicine", price: 12000, project: "revival", limit: 1, period: "week" },
  destinyknot: { section: "held", price: 15000, project: "knot", limit: 1, period: "week" },
  // Expedition tickets: never above the player’s earned capacity.
  ticket: {
    section: "travel",
    price: 1000,
    limit: 3,
    period: "day",
    boost: { logistics: 5 },
  },
};

// What items the Mart never sells are worth, for selling them back (half of this) and for rewards that do
// not fit in the Bag. Emerald's price where it has one.
export const UNSOLD_PRICES = {
  rarecandy: 4800,
  maxrevive: 4000,
  revivalherb: 2800,
  sacredash: 6000,
  maxelixir: 4500,
  chestoberry: 100,
  pechaberry: 100,
  rawstberry: 100,
  aspearberry: 100,
  persimberry: 100,
  leppaberry: 400,
  nugget: 10000,
  pearl: 1400,
  bigpearl: 7500,
  stardust: 2000,
  starpiece: 9800,
  heartscale: 200,
  bigmushroom: 5000,
  tinymushroom: 500,
  redshard: 2000,
  blueshard: 2000,
  greenshard: 2000,
  yellowshard: 2000,
  smokeball: 200,
  oranberry: 40,
  sitrusberry: 400,
  lumberry: 400,
  fiwapaberry: 400,
  master: 0,
  shinycharm: 0,
  premierball: 200,
};
export const isTM = (id) => MART[id]?.section === "tms";
export const tmUnlocked = (p, id) => isTM(id) && (p.items?.[id] > 0 || p.itemUsage?.[id] > 0);
export const priceOf = (id) => MART[id]?.price ?? UNSOLD_PRICES[id] ?? 0;
// Selling pays half, as in the cartridges. Items worth nothing (the Master Ball, the Shiny Charm) can't be sold.
// Items the Mart now stocks at a higher price (Max Revive, berries) still sell for their old worth.
export const sellPrice = (id) => isTM(id) ? 0 : Math.floor((UNSOLD_PRICES[id] ?? priceOf(id)) / 2);
