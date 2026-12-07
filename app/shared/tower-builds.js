import { catalog, speciesData } from "./game-data.js";

const SKIP = new Set([
  "explosion", "selfdestruct", "perishsong", "memento", "destinybond", "counter", "mirrorcoat", "spitup",
  "snore", "dreameater", "focuspunch", "endeavor", "lastresort", "naturalgift", "fling", "present", "bide",
]);
// These can be worth running, but a set should never depend on several attacks that lock the user in
// or spend a turn charging or recharging. Outrage is a signature option, not generic coverage.
const COMMIT = new Set([
  "outrage", "thrash", "petaldance", "uproar", "rollout", "iceball",
  "solarbeam", "fly", "bounce", "dig", "dive", "shadowforce", "razorwind", "skyattack", "skullbash",
  "hyperbeam", "gigaimpact", "blastburn", "hydrocannon", "frenzyplant", "rockwrecker", "roaroftime",
]);
const PHYSICAL_SETUP = ["swordsdance", "dragondance", "bulkup", "howl", "meditate", "sharpen"];
const SPECIAL_SETUP = ["nastyplot", "calmmind", "tailglow"];
const SPEED_SETUP = ["agility", "rockpolish"];
const DISRUPTION = ["thunderwave", "willowisp", "toxic", "glare", "stunspore", "sleeppowder", "spore", "hypnosis", "leechseed", "yawn", "taunt"];
const RECOVERY = ["recover", "softboiled", "slackoff", "milkdrink", "roost", "synthesis", "moonlight", "morningsun", "healorder"];
const FIELD = ["stealthrock", "spikes", "toxicspikes", "reflect", "lightscreen"];
const GENERAL_ITEMS = ["Sitrus Berry", "Lum Berry", "Focus Band", "Scope Lens", "Shell Bell"];

// A fully evolved Lv. 50 trainer can keep a setup egg move from its breeding line
// (for example, Bagon's Dragon Dance on Salamence). Only curated setup moves are
// inherited here and the builder uses at most one, avoiding conflicting egg sets.
const EGG_SETUP = new Set([...PHYSICAL_SETUP, ...SPECIAL_SETUP, ...SPEED_SETUP]);
let parentsByName;
function inheritedSetup(mon, seen = new Set()) {
  if (seen.has(mon.name)) return [];
  seen.add(mon.name);
  if (!parentsByName) {
    parentsByName = new Map();
    for (const base of Object.values(catalog.pokemon)) {
      for (const evolution of base.evolutions || []) {
        const target = evolution.target;
        if (!parentsByName.has(target)) parentsByName.set(target, []);
        parentsByName.get(target).push(base);
      }
    }
  }
  const own = (mon.gen3Learnable || []).filter(entry => entry.methods.includes("egg") && EGG_SETUP.has(entry.move)).map(entry => entry.move);
  return [...own, ...(parentsByName.get(mon.name) || []).flatMap(parent => inheritedSetup(parent, seen))];
}

const level50Moves = (species) => [...new Set([
  ...(species.levelUp || []).filter(entry => entry.level <= 50).map(entry => entry.move),
  ...(species.gen3Learnable || []).filter(entry => entry.methods.some(method => method === "machine" || method === "tutor")).map(entry => entry.move),
  ...inheritedSetup(species),
])].filter(id => catalog.moves[id] && !SKIP.has(id) && (id !== "outrage" || species.types.includes("Dragon")));

const trainedOffense = (stat) => 2 * stat + 65;
const priority = (id) => catalog.moves[id].priority || 0;
const isAttack = (id) => catalog.moves[id].category !== "Status";

function attackScore(mon, id, role, favored) {
  const move = catalog.moves[id];
  const stat = move.category === "Physical" ? mon.baseStats.atk : mon.baseStats.spa;
  // Most variable-power attacks are less dependable than a normal coverage move, but still
  // usable on a suitable set. Return is reliable at the Tower's fixed 255 friendship.
  const power = id === "return" ? 102 : id === "frustration" ? 1 : move.power > 1 ? move.power :
    ["grassknot", "lowkick", "gyroball", "seismictoss", "nightshade", "dragonrage", "sonicboom"].includes(id) ? 60 : 0;
  if (!power) return 0;
  const fixed = ["seismictoss", "nightshade", "dragonrage", "sonicboom"].includes(id);
  const ownType = mon.types.includes(move.type);
  const stance = role === "setup" && move.category !== favored ? 0.72 : 1;
  // Don't rank a two-turn attack like a one-turn attack, or prioritize STAB for fixed damage.
  const tempo = COMMIT.has(id) ? (id === "outrage" || id === "petaldance" || id === "thrash" ? 0.90 : 0.66) :
    /RECOIL/.test(move.effect || "") ? 0.92 : 1;
  const priorityValue = priority(id) > 0 && mon.baseStats.spe < 100 ? 1.2 : 1;
  return power * ((move.accuracy || 100) / 100) * (fixed ? 235 : trainedOffense(stat)) *
    (ownType && !fixed ? 1.5 : 1) * (!ownType && move.type === "Normal" ? 0.68 : 1) * tempo * priorityValue * stance;
}

// Stable ordering; one seeded choice among worthwhile options, never randomness inside a sort comparator.
function pickNear(pool, score, rand, fraction) {
  const choices = pool.map(id => ({ id, score: score(id) })).filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  if (!choices.length) return null;
  const strong = choices.filter(entry => entry.score >= choices[0].score * fraction).slice(0, 4);
  return strong[rand(strong.length)].id;
}

const randomFrom = (entries, rand) => entries.length ? entries[rand(entries.length)] : null;

export function towerBuild(species, rand) {
  const mon = speciesData(species);
  const ids = level50Moves(mon);
  const usable = new Set(ids);
  const known = (list) => list.filter(id => usable.has(id));
  const atk = mon.baseStats.atk, spa = mon.baseStats.spa;
  const favored = atk >= spa * 1.28 ? "Physical" : spa >= atk * 1.28 ? "Special" :
    rand(atk + spa) < atk ? "Physical" : "Special";
  const speedSetup = mon.baseStats.spe >= 65 && mon.baseStats.spe < 110 ? known(SPEED_SETUP) : [];
  const setup = [...known(favored === "Physical" ? PHYSICAL_SETUP : SPECIAL_SETUP), ...speedSetup];
  const recovery = known(RECOVERY);
  const disruption = known(DISRUPTION);
  const pressure = known(FIELD);
  const roles = ["attacker", "balanced"];
  if (setup.length) roles.push("setup");
  if (recovery.length && (mon.baseStats.hp + mon.baseStats.def + mon.baseStats.spd) >= 190) roles.push("defensive");
  const role = randomFrom(roles, rand);

  const attacks = ids.filter(id => isAttack(id) &&
    (id !== "outrage" || role === "attacker" || (role === "setup" && favored === "Physical")));
  const score = (id) => attackScore(mon, id, role, favored);
  const moves = [];
  const add = (id) => { if (id && !moves.includes(id) && moves.length < 4) moves.push(id); };
  const viable = () => attacks.filter(id => !moves.includes(id) &&
    (!COMMIT.has(id) || !moves.some(move => COMMIT.has(move))));

  // Begin with a reliable source of damage. Favor STAB if it competes with the best alternative.
  const strongest = Math.max(0, ...attacks.map(score));
  const ownType = attacks.filter(id => mon.types.includes(catalog.moves[id].type) && score(id) >= strongest * 0.68);
  const opening = ownType.length ? ownType : attacks;
  add(pickNear(opening, score, rand, 0.78));

  const addCoverage = () => {
    const types = new Set(moves.filter(isAttack).map(id => catalog.moves[id].type));
    add(pickNear(viable(), id => score(id) * (types.has(catalog.moves[id].type) ? 0.61 : 1), rand, 0.78));
  };
  addCoverage();

  if (role === "setup") {
    // An offensive boost belongs on a set that can actually use it.
    if (moves.some(id => catalog.moves[id].category === favored)) add(randomFrom(setup, rand));
    else add(randomFrom(speedSetup, rand));
  }
  if (role === "defensive") {
    add(randomFrom(recovery, rand));
    add(randomFrom([...disruption, ...pressure], rand));
  }
  if (role === "balanced") add(randomFrom([...disruption, ...pressure, ...recovery], rand));
  while (moves.length < 4) {
    const before = moves.length;
    addCoverage();
    if (moves.length === before) break;
  }
  // Rare sparse learnsets still get a usable set; do not add a second locking or charging attack.
  for (const id of viable()) if (!COMMIT.has(id)) add(id);
  for (const id of [...disruption, ...pressure, ...recovery]) add(id);

  const items = [...GENERAL_ITEMS];
  if (mon.baseStats.spe <= 90) items.push("Quick Claw");
  items.push(...(role === "defensive" ? ["Leftovers", "Leftovers", "Leftovers"] : ["Leftovers"]));
  // Never lock a trainer into a support move, and never give a special attacker a physical item.
  if (moves.length === 4 && moves.every(id => catalog.moves[id].category === "Physical")) {
    items.push("Choice Band");
  }
  return { moves, item: randomFrom(items, rand) };
}
