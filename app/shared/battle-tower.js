import { bump } from "./research-extra.js";
// The Battle Tower: a streak of back-to-back battles, 7 to a round, Lv. 50 with three of your own Pokémon.
// Everything here is shared by the server and the Local engine. The engines only create the battle (they own the
// simulator), so the rules live here: who can enter, the opposing teams (made from a seed, so they never need to be
// stored), a full heal between battles, Battle Points and the BP shop.
import { addMoney } from "./money.js";
import { gameDay } from "./reset-clock.js";
import { catalog, speciesData } from "./game-data.js";
import { randomTraits, STAT_KEYS } from "./individuals.js";
import { regionChampion } from "./region-content.js";
import { friendBattleSet, FRIEND_BATTLE_LEVEL } from "./friend-battle.js";
import { trainerAiFlags } from "./trainer-ai.js";
import { recordItemUse } from "./item-usage.js";
import { STACK_MAX } from "./stack.js";
import { movesFor } from "./battle.js";
import { applyBuild, effectiveItem, pickBuilds } from "./builds.js";

export const TOWER_TEAM_SIZE = 3;
export const BATTLES_PER_ROUND = 7;
export const TOWER_TICKETS = 1; // a run after the free one of the day
export const BP_PER_WIN = 1;
export const BP_PER_ROUND = 4; // bonus for finishing a round of 7
export const BP_PER_BRAIN = 10; // bonus for beating the Frontier Brain
export const BP_DAILY_CAP = 60;
// Once the daily limit stops Battle Points, wins pay Pokédollars instead: from the first win the limit cuts short,
// even mid-streak, with a bonus on every 7th win.
export const CAPPED_MONEY_PER_WIN = 375;
export const CAPPED_MONEY_PER_ROUND = 750;
export const BRAIN_BATTLES = { 35: "silver", 70: "gold" }; // Emerald: Anabel is the 35th and 70th opponent

// Battle Point purchases are limited by available points and Bag capacity.
export const TOWER_SHOP = {
  // Hyper training and Natures.
  bottlecap: { bp: 40, group: "Hyper training" },
  goldbottlecap: { bp: 120, group: "Hyper training" },
  naturemint: { bp: 60, group: "Hyper training" },
  abilitypill: { bp: 60, group: "Hyper training" },
  machobrace: { bp: 16, group: "Held items" },
  ...Object.fromEntries(["cheri", "liechi", "ganlon", "salac", "petaya", "apicot", "lansat", "starf", "enigma"].map(id => [`${id}berry`, { bp: 3, group: "Berries" }])),
  // EV training: the resets (vitamins and EV berries stay in the Poké Mart).
  evresetband: { bp: 10, group: "EV training" },
  punchingbag: { bp: 30, group: "EV training" },
};
// Items that leave the Poké Mart for good once the Tower is open to everyone (they are Battle Point prizes then). While the Tower is
// locked the Mart keeps selling them, so nobody is left unable to train EVs.
export const TOWER_ONLY_ITEMS = Object.keys(TOWER_SHOP).filter((id) => TOWER_SHOP[id].group === "EV training");

const day = gameDay;

export function towerOf(p) {
  p.tower ??= { bp: 0, best: 0, symbols: {}, run: null };
  // Teams are fully restored before every battle. Streaks saved by older versions still carry the HP, PP and fainted state of
  // their last battle: drop it, so such a streak starts its next battle healthy instead of sending out a fainted Pokémon.
  for (const m of p.tower.run?.team || []) if (m.state) delete m.state;
  return p.tower;
}
// The Tower is open to every Kanto Champion. To lock it again for everyone except the simulator, set TOWER_LIVE to false
// (the server also reads RIVALS_TOWER_LIVE: "0" forces the lock, which the lock tests use, and "1" forces it open).
export const TOWER_LIVE = true;
const towerEnv = () => (typeof process !== "undefined" ? process.env?.RIVALS_TOWER_LIVE : undefined);
export const towerLive = () => towerEnv() !== "0" && (TOWER_LIVE || towerEnv() === "1");
export const towerOpen = (p) => !!p?.simulated || (towerLive() && regionChampion(p, "kanto"));
// Older saves kept wins but not the floor on which a run ended. Preserve that
// history as a minimum until a newly recorded attempt exceeds it.
export function towerFloorProgress(t) {
  const legacy = Math.max(0, t?.floorLegacyBest ?? (t?.highestFloor == null ? (t?.best || 0) : 0));
  const recorded = Math.max(0, t?.highestFloor || 0, t?.run?.wins || 0, t?.run?.phase === "battle" ? (t.run.wins || 0) + 1 : 0);
  return { floor: Math.max(legacy, recorded), minimum: legacy > 0 && legacy >= recorded };
}
export const towerRound = (wins) => Math.floor(wins / BATTLES_PER_ROUND) + 1;
export const towerFreeToday = (p, now = Date.now()) => !p?.simulated && towerOf(p).free?.day !== day(now);
export const bpLeftToday = (p, now = Date.now()) => {
  const t = towerOf(p);
  return Math.max(0, BP_DAILY_CAP - (t.daily?.day === day(now) ? t.daily.bp : 0));
};
export const shopLeft = () => Infinity;

// --- the opposing teams -------------------------------------------------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) % 4294967296) % n;
  };
}
export const NO_TOWER = new Set([
  "articuno", "zapdos", "moltres", "mewtwo", "mew", "raikou", "entei", "suicune", "lugia", "hooh", "celebi",
  "regirock", "regice", "registeel", "latias", "latios", "kyogre", "groudon", "rayquaza", "jirachi", "deoxys",
  "uxie", "mesprit", "azelf", "dialga", "palkia", "heatran", "regigigas", "giratina", "cresselia",
  "phione", "manaphy", "darkrai", "shaymin", "arceus",
  "shedinja", "ditto", "unown", "wobbuffet", "smeargle", "castform",
]);
const bst = (s) => Object.values(s.baseStats).reduce((a, b) => a + b, 0);
let pool;
function speciesPool() {
  pool ??= Object.values(catalog.pokemon)
    .filter((s) => s.baseStats && (s.levelUp || []).length >= 4 && !NO_TOWER.has(s.id) && !(s.evolutions || []).length)
    .map((s) => ({ name: s.name, id: s.id, total: bst(s) }));
  return pool;
}
// Opponents get stronger with the round: better stats, then more EVs and higher IVs.
const tierOf = (battle) => Math.min(10, Math.ceil(battle / BATTLES_PER_ROUND));
const IV_BY_TIER = [8, 11, 14, 17, 20, 23, 26, 28, 30, 31];
const MIN_BST_BY_TIER = [400, 420, 440, 460, 480, 490, 500, 510, 520, 530];
const ITEM_POOL = ["Leftovers", "Sitrus Berry", "Lum Berry", "Choice Band", "Focus Band", "Quick Claw", "Scope Lens", "Shell Bell"];
const SKIP_MOVES = new Set(["explosion", "selfdestruct", "perishsong", "memento", "destinybond", "counter", "mirrorcoat", "spitup", "snore", "dreameater", "focuspunch", "endeavor"]);

// Four good moves from what it learns by Lv. 50: the strongest attacks (own type first, not all one type), then fill up.
function bestMoves(species, rand) {
  const data = speciesData(species);
  // What it learns by Lv. 50 plus the TMs, HMs and tutor moves it can use.
  const taught = (data.gen3Learnable || []).filter((m) => (m.methods || []).some((x) => x === "machine" || x === "tutor")).map((m) => m.move);
  const ids = [...new Set([...(data.levelUp || []).filter((m) => m.level <= FRIEND_BATTLE_LEVEL).map((m) => m.move), ...taught])].filter((id) => catalog.moves[id] && !SKIP_MOVES.has(id));
  const score = (id) => {
    const m = catalog.moves[id];
    if (m.category === "Status" || !m.power || m.power < 2) return 0;
    const stab = data.types.includes(m.type);
    // A plain Normal move is a poor pick for anything that is not Normal itself, and recoil and charging moves cost something.
    const worth = (m.type === "Normal" && !stab ? 0.6 : 1) * (/RECOIL|TWO_TURNS|RECHARGE|SELF_DESTRUCT/.test(m.effect || "") ? 0.8 : 1);
    return m.power * (m.accuracy || 100) / 100 * (stab ? 1.5 : 1) * worth + rand(8) / 8;
  };
  const picked = [];
  const types = new Set();
  for (const id of [...ids].sort((a, b) => score(b) - score(a))) {
    if (picked.length >= 3 || score(id) === 0) break;
    if (types.has(catalog.moves[id].type) && picked.length < 2) continue;
    picked.push(id);
    types.add(catalog.moves[id].type);
  }
  const rest = ids.filter((id) => !picked.includes(id));
  // A fourth move: a status or setup move it learns if it has one, otherwise the next best attack.
  const utility = rest.filter((id) => catalog.moves[id].category === "Status");
  const fill = utility.length ? utility[rand(utility.length)] : [...rest].sort((a, b) => score(b) - score(a))[0];
  if (fill) picked.push(fill);
  return picked.length ? picked : movesFor(species, FRIEND_BATTLE_LEVEL);
}

const TRAINERS = [
  ["cooltrainer_m", "Ace Trainer"], ["cooltrainer_f", "Ace Trainer"], ["gentleman", "Gentleman"], ["black_belt", "Black Belt"],
  ["psychic_m", "Psychic"], ["bird_keeper", "Bird Keeper"], ["hiker", "Hiker"], ["sailor", "Sailor"], ["medium", "Medium"],
  ["juggler", "Juggler"], ["pokemaniac", "Pokémaniac"], ["tamer", "Tamer"], ["lass", "Lass"], ["beauty", "Beauty"],
];
// The Frontier Brain, Salon Maiden Anabel: Emerald's own teams (pokeemerald src/frontier_util.c, sFrontierBrainsMons, Tower).
// Each is [species, held item, nature, IVs, EVs (hp, atk, def, spe, spa, spd), moves]. The Brain is the one place the Tower's
// legendary ban does not apply, because Emerald's Silver team has Entei and its Gold team has Raikou and Latios.
const BRAIN = {
  silver: [
    ["Alakazam", "Bright Powder", "Modest", 24, [106, 0, 152, 152, 100, 0], ["thunderpunch", "firepunch", "icepunch", "disable"]],
    ["Entei", "Lum Berry", "Lonely", 24, [100, 152, 152, 0, 100, 6], ["fireblast", "calmmind", "return", "roar"]],
    ["Snorlax", "Quick Claw", "Adamant", 24, [152, 152, 0, 0, 106, 100], ["bodyslam", "bellydrum", "yawn", "shadowball"]],
  ],
  gold: [
    ["Raikou", "Lum Berry", "Modest", 31, [158, 0, 252, 100, 0, 0], ["thunderbolt", "calmmind", "reflect", "rest"]],
    ["Latios", "Bright Powder", "Modest", 31, [252, 0, 252, 6, 0, 0], ["psychic", "calmmind", "recover", "dragonclaw"]],
    ["Snorlax", "Chesto Berry", "Adamant", 31, [252, 252, 0, 0, 6, 0], ["curse", "return", "rest", "shadowball"]],
  ],
};
// Emerald lists EVs in the order HP, Attack, Defense, Speed, Sp. Atk, Sp. Def.
const BRAIN_EV_ORDER = ["hp", "atk", "def", "spe", "spa", "spd"];

export function towerOpponent(run, battle) {
  const brain = BRAIN_BATTLES[battle];
  const rand = rng((run.seed ^ Math.imul(battle, 2654435761)) >>> 0);
  const tier = brain ? 10 : tierOf(battle);
  const names = brain ? BRAIN[brain].map(([n]) => n) : [];
  if (!brain) {
    const candidates = speciesPool().filter((s) => s.total >= MIN_BST_BY_TIER[tier - 1] && s.total <= 600);
    while (names.length < TOWER_TEAM_SIZE) {
      const s = candidates[rand(candidates.length)];
      if (!names.includes(s.name)) names.push(s.name);
    }
  }
  const evs = Object.fromEntries(STAT_KEYS.map((k) => [k, Math.min(252, 8 * tier * tier / 2)]));
  const team = names.map((species, i) => {
    const traits = randomTraits(species, rand);
    if (brain) {
      const [, item, nature, iv, brainEvs, moves] = BRAIN[brain][i];
      return {
        name: species, species, level: FRIEND_BATTLE_LEVEL, gender: traits.gender, ability: traits.ability, moves: [...moves], item, nature,
        ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, iv])), evs: Object.fromEntries(BRAIN_EV_ORDER.map((k, n) => [k, brainEvs[n]])), happiness: 255,
      };
    }
    const itemPool = ITEM_POOL;
    return {
      name: species,
      species,
      level: FRIEND_BATTLE_LEVEL,
      gender: traits.gender,
      ability: traits.ability,
      moves: bestMoves(species, rand),
      item: itemPool[(rand(itemPool.length) + i) % itemPool.length],
      nature: traits.nature,
      ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, IV_BY_TIER[tier - 1]])),
      evs,
      happiness: 255,
    };
  });
  const [pic, label] = brain ? ["hoenn_psychic_f", "Salon Maiden Anabel"] : TRAINERS[rand(TRAINERS.length)];
  return { team, trainer: { id: brain ? `tower-brain-${brain}` : `tower-${battle}`, name: label, pic } };
}

// --- who can enter and running a streak -----------------------------------------------------------------------------
export function towerEntryProblem(p, ids, now = Date.now(), builds = null) {
  if (!towerOpen(p)) return towerLive() ? "The Battle Tower opens when you become Kanto Champion." : "The Battle Tower is not open yet.";
  const t = towerOf(p);
  if (t.run || t.factory?.run || t.hall?.run) return "You already have a streak going.";
  if (p.encounter) return "Finish your current encounter first.";
  if (!Array.isArray(ids) || ids.length !== TOWER_TEAM_SIZE || new Set(ids).size !== TOWER_TEAM_SIZE) return `Choose ${TOWER_TEAM_SIZE} different Pokémon.`;
  const team = ids.map((id) => p.party.find((c) => c.id === id));
  if (team.some((c) => !c)) return "Choose Pokémon from your collection.";
  if (new Set(team.map((c) => c.species)).size < team.length) return "No two Pokémon may be the same species.";
  const held = team.map((c) => effectiveItem(p, c, builds?.[c.id])).filter(Boolean);
  if (new Set(held).size < held.length) return "No two Pokémon may hold the same item.";
  if (p.idleExpedition && team.some((c) => (p.idleExpedition.ids || []).includes?.(c.id))) return "A chosen Pokémon is out on an idle expedition.";
  if (!p.simulated && !towerFreeToday(p, now) && !(p.tickets >= TOWER_TICKETS)) return `You need ${TOWER_TICKETS} expedition ticket for another run today.`;
  return null;
}
export function startTowerRun(p, ids, seed, now = Date.now(), builds = null) {
  const problem = towerEntryProblem(p, ids, now, builds);
  if (problem) throw Error(problem);
  const chosen = pickBuilds(p, ids, builds); // the builds worn for this streak (a Pokémon without one goes as it is)
  const t = towerOf(p);
  if (!p.simulated) {
    if (towerFreeToday(p, now)) t.free = { day: day(now) };
    else {
      p.tickets -= TOWER_TICKETS;
      recordItemUse(p, "ticket", TOWER_TICKETS);
    }
  }
  t.run = { id: `${now}`, seed: seed >>> 0, wins: 0, startedAt: now, team: ids.map((id) => ({ id, ...(chosen[id] ? { build: chosen[id] } : {}) })), phase: "ready" };
  return t.run;
}

// The next opponent for the streak (shown on the card and used to start the battle).
export const towerNext = (run) => ({ battle: run.wins + 1, round: towerRound(run.wins), inRound: (run.wins % BATTLES_PER_ROUND) + 1, ...towerOpponent(run, run.wins + 1) });

// Your side: your own Pokémon, scaled to Lv. 50, carrying what they had left from the last battle.
export function towerPlayerTeam(p, run, toSet) {
  return run.team.map((m) => friendBattleSet(toSet(applyBuild(p, p.party.find((c) => c.id === m.id), m.build))));
}
export function applyTowerState(b, run) {
  for (const mon of b.p1.pokemon) {
    const st = run.team.find((m) => m.id === mon.set.rivalsId)?.state;
    if (!st) continue;
    mon.hp = Math.max(0, Math.min(mon.maxhp, st.hp));
    if (st.hp <= 0) {
      mon.fainted = true;
      mon.status = "fnt";
    } else if (st.status) {
      mon.status = st.status;
      mon.statusState = { id: st.status, target: mon, ...(st.status === "slp" ? { time: 2, startTime: 2 } : {}), ...(st.status === "tox" ? { stage: 1 } : {}) };
    }
    for (const slot of new Set([...mon.moveSlots, ...mon.baseMoveSlots])) if (st.pp?.[slot.id] != null) slot.pp = Math.max(0, Math.min(slot.maxpp, st.pp[slot.id]));
  }
  b.p1.pokemonLeft = b.p1.pokemon.filter((m) => !m.fainted).length;
  if (b.requestState && !b.ended) b.makeRequest(b.requestState);
}
// Creates the battle entry's opposing side; both engines call this with their own Battle class and set builder.
export function towerBattleSetup(p, run, toSet) {
  const next = towerNext(run);
  return {
    next,
    playerTeam: towerPlayerTeam(p, run, toSet),
    opponentName: next.trainer.name,
    ai: trainerAiFlags({ kind: BRAIN_BATTLES[next.battle] ? "champion" : "elite" }),
  };
}
// `live` says whether this engine still has the streak's battle open (a restarted server has none, so the battle restarts).
export function beginTowerBattle(p, live = false) {
  const tower = towerOf(p), run = tower.run;
  if (!run) throw Error("Start a streak first.");
  if (run.phase === "battle" && live) throw Error("Finish your current battle first.");
  tower.floorLegacyBest ??= tower.highestFloor == null ? (tower.best || 0) : 0;
  tower.highestFloor = Math.max(tower.highestFloor || 0, run.wins + 1);
  run.phase = "battle";
  return run;
}
export const TOWER_ENVIRONMENT = { background: "building", location: "Battle Tower", method: "land", methodName: "Battle Tower", label: "Indoors" };
// What the screen needs about the battle in progress.
export const towerBattleView = (e) => ({ kind: "trainer", trainer: e.trainer, tower: { battle: e.towerBattle, ...(e.result?.tower ? { result: e.result.tower } : {}) } });

export const grantBattlePoints = (p, bp, now = Date.now()) => {
  const t = towerOf(p);
  const room = p.simulated ? bp : Math.min(bp, bpLeftToday(p, now));
  if (room <= 0) return 0;
  t.bp = (t.bp || 0) + room;
  if (!p.simulated) t.daily = { day: day(now), bp: (t.daily?.day === day(now) ? t.daily.bp : 0) + room };
  return room;
};
// Call after each turn: records the result once the battle is over. Returns true when it just settled.
export function settleTowerResult(p, e, now = Date.now()) {
  if (!e || e.kind !== "tower" || !e.battle.ended || e.settled) return false;
  e.settled = true;
  const t = towerOf(p);
  const run = t.run;
  if (!run) return true;
  const won = e.battle.p2.pokemon.every((m) => m.fainted);
  const battleNo = run.wins + 1;
  if (!won) {
    t.best = Math.max(t.best || 0, run.wins);
    e.result = { tower: { lost: true, wins: run.wins, best: t.best, bp: 0 } };
    t.lastRun = { wins: run.wins, at: now };
    t.run = null;
    return true;
  }
  // The whole team is fully restored (HP, PP, status, fainted Pokémon) before every battle (balance test, Nov 24, 2026).
  for (const m of run.team) delete m.state;
  run.wins = battleNo;
  let bp = BP_PER_WIN;
  const result = { won: true, wins: run.wins, battle: battleNo };
  if (BRAIN_BATTLES[battleNo]) {
    bp += BP_PER_BRAIN;
    t.symbols = { ...t.symbols, [BRAIN_BATTLES[battleNo]]: true };
    result.symbol = BRAIN_BATTLES[battleNo];
  }
  if (run.wins % BATTLES_PER_ROUND === 0) {
    bp += BP_PER_ROUND;
    result.roundDone = true;
  }
  result.bp = grantBattlePoints(p, bp, now);
  bump(p, "towerWins", 1, now);
  if (result.bp > 0) bump(p, "bpEarned", result.bp, now);
  if (result.bp < bp) result.money = addMoney(p, CAPPED_MONEY_PER_WIN + (result.roundDone ? CAPPED_MONEY_PER_ROUND : 0));
  t.best = Math.max(t.best || 0, run.wins);
  result.best = t.best;
  run.phase = "ready";
  e.result = { tower: result };
  return true;
}
// Leaving a streak (or a battle in it) ends it; what you won so far still counts.
export function leaveTower(p) {
  const t = towerOf(p);
  if (!t.run) return;
  t.best = Math.max(t.best || 0, t.run.wins);
  t.lastRun = { wins: t.run.wins, at: Date.now() };
  t.run = null;
}

export function buyTowerItem(p, id, quantity = 1, now = Date.now()) {
  const e = TOWER_SHOP[id];
  if (!e) throw Error("That is not for sale.");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > STACK_MAX) throw Error(`Choose a quantity between 1 and ${STACK_MAX}.`);
  const t = towerOf(p);
  if (!towerOpen(p)) throw Error("The Battle Tower is not open yet.");
  if ((t.bp || 0) < e.bp * quantity) throw Error(`You need ${e.bp * quantity} Battle Points.`);
  p.items ??= {};
  if ((p.items[id] || 0) + quantity > STACK_MAX) throw Error("Your Bag is full of that item.");
  t.bp -= e.bp * quantity;
  p.items[id] = (p.items[id] || 0) + quantity;
  return p;
}
