import { campPokemonId, idleReservationIds, frontierRosterProblem } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { formatOf, validateFrontierFormat, formatTeamSize, formatRecord } from "./frontier-formats.js";
import { authoredFactoryRentals, authoredFactoryOpponent, doublesTeamSignature, doublesLeadSignature } from "./frontier-doubles-rosters.js";
import { recordRibbonBattle } from "./ribbon-progress.js";
import { EXPANSION_FACILITIES, EXPANSION_NAMES, expansionFacility, expansionOf, openExpansionBattle, settleExpansionBattle } from "./frontier-expansion.js";
// The Battle Factory and the Battle Hall, the other two Battle Frontier facilities, after Pokémon Platinum
// (pret/pokeplatinum: src/overlay104/battle_factory*.c, battle_hall*.c and the sets in shared/data/frontier-sets.json,
// built by scripts/build-frontier-sets.mjs). Like the Battle Tower they share Battle Points, the daily limit and the BP
// shop with it; everything here is shared by the server and the Local engine, which only create the battle.
//
// Battle Factory: you do not bring your own Pokémon. Choose 3 of 6 rentals (Lv. 50) and win 7 battles in a round. After
// every win you may swap one of your Pokémon for one the beaten trainer used. Silver Print at the 21st battle and Gold Print at the
// 49th, both against Factory Head Thorton.
// Battle Hall: bring one Pokémon at its own level. Before each battle pick a type; a Pokémon of that type challenges you,
// at a level that grows each time you beat that type. A round is 10 battles; Hall Matron Argenta is the 50th and 170th.
import data from "./data/frontier-sets.json" with { type: "json" };
import { recordFrontierWin } from "./frontier-records.js";
import { eggWin } from "./eggs.js";
import { bump } from "./research-extra.js";
import { addMoney } from "./money.js";
import { gameDay } from "./reset-clock.js";
import { catalog, speciesData } from "./game-data.js";
import { randomTraits } from "./individuals.js";
import { recordItemUse } from "./item-usage.js";
import { applyBuild, pickBuilds } from "./builds.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";
import {
  towerOf, towerOpen, towerLive, rng, NO_TOWER, grantBattlePoints, towerBattleView, settleTowerResult, leaveTower, TOWER_ENVIRONMENT, TOWER_TICKETS,
} from "./battle-tower.js";

export const FACILITIES = ["tower", "factory", "hall", ...EXPANSION_FACILITIES];
export const FACILITY_NAMES = { tower: "Battle Tower", factory: "Battle Factory", hall: "Battle Hall", ...EXPANSION_NAMES };
export const FRONTIER_TICKETS = TOWER_TICKETS; // a run after the free one of the day, for each facility
// Past the daily Battle Point limit a round pays Pokédollars instead (the Tower's rate works out to about this per point).
export const CAPPED_MONEY_PER_BP = 100;

export const FACTORY_TEAM_SIZE = 3;
export const FACTORY_RENTALS = 6;
export const FACTORY_BATTLES_PER_ROUND = 7;
export const FACTORY_BRAIN_BATTLES = { 21: "silver", 49: "gold" }; // Thorton
// Battle Points for finishing round 1, 2, ... of a streak; round 8 and beyond keep paying the last. A Brain win pays 20.
export const FACTORY_BP = [0, 5, 5, 5, 5, 7, 7, 8, 9];
export const HALL_BATTLES_PER_ROUND = 10;
export const HALL_BRAIN_BATTLES = { 50: "silver", 170: "gold" }; // Argenta
export const HALL_MAX_RANK = 10;
export const HALL_BP = [0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 6, 6, 8, 8, 10, 10, 12];
export const BRAIN_BP = 20;
const factoryBoost = bp => Math.round(bp * 110 / 100);
export const FACTORY_BRAIN_BP = factoryBoost(BRAIN_BP);
export const HALL_BP_BONUS_PERCENT = 10;
export const HALL_BRAIN_BP = Math.round(BRAIN_BP * (100 + HALL_BP_BONUS_PERCENT) / 100);
export const HALL_TYPES = ["Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground", "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel"];

const day = gameDay;
const SMART = AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY;
const BASIC = AI.CHECK_BAD_MOVE;

// --- saved state ---------------------------------------------------------------------------------------------------
export function factoryOf(p) {
  const t = towerOf(p);
  t.factory ??= { best: 0, trades: 0, symbols: {}, run: null };
  return t.factory;
}
export function hallOf(p) {
  const t = towerOf(p);
  t.hall ??= { best: 0, symbols: {}, run: null };
  return t.hall;
}
const stateOf = (p, facility) => (facility === "factory" ? factoryOf(p) : facility === "hall" ? hallOf(p) : expansionOf(p, facility));
export const frontierRun = (p, facility) => (facility === "tower" ? towerOf(p).run : stateOf(p, facility).run);
export const anyFrontierRun = (p) => FACILITIES.find((f) => frontierRun(p, f)) || (p.tower?.pyramid?.run?"pyramid":undefined);
export const frontierFreeToday = (p, facility, now = Date.now()) => !p?.simulated && stateOf(p, facility).free?.day !== day(now);

// --- sets, trainers ------------------------------------------------------------------------------------------------
const EV_ORDER = ["hp", "atk", "def", "spe", "spa", "spd"]; // Platinum's stat order, which the set's EV flags follow
function evsOf(flags) {
  const picked = EV_ORDER.filter((_, i) => flags & (1 << i));
  const each = picked.length ? Math.min(252, Math.floor(510 / picked.length)) : 0;
  return Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, picked.includes(k) ? each : 0]));
}
const rowOf = (facility, id) => data[facility][id - 1] || null;
// `mon` is what a run saves: the set's number, the IV every stat gets and the gender and ability it was dealt.
function newMon(facility, rand, set, iv) {
  const row = rowOf(facility, set);
  const traits = randomTraits(row[0], rand);
  return { set, iv, gender: traits.gender, ability: traits.ability };
}
export function frontierBattleSet(facility, mon, level, rivalsId) {
  if(facility==="factory" && mon.authored) return {...structuredClone(mon.authored),level,rivalsId};
  const [, moves, item, nature, flags] = rowOf(facility, mon.set);
  const name = speciesData(rowOf(facility, mon.set)[0]).name;
  return {
    rivalsId, name, species: name, level, gender: mon.gender, ability: mon.ability, moves: [...moves], item: item || "", nature,
    ivs: Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, mon.iv])),
    evs: evsOf(flags), happiness: moves.includes("frustration") ? 0 : 255,
  };
}
// What the screen shows for a rental or a Pokémon you could swap for.
export function frontierMonView(facility, mon) {
 if(facility==="factory" && mon.authored){
   const {species,item,nature,ability,gender,moves,evs}=mon.authored;
   return {species,item,nature,ability,gender,moves:moves.map(id=>{const k=id.toLowerCase().replace(/[^a-z0-9]/g,"");return {id:k,name:catalog.moves[k]?.name||id,type:catalog.moves[k]?.type}}),trains:Object.entries(evs).filter(([,v])=>v).map(([k])=>k)};
 }
  const [species, moves, item, nature, flags] = rowOf(facility, mon.set);
  const evs = evsOf(flags);
  return {
    species: speciesData(species).name, item, nature, ability: mon.ability, gender: mon.gender,
    moves: moves.map((id) => ({ id, name: catalog.moves[id]?.name || id, type: catalog.moves[id]?.type })),
    trains: Object.entries(evs).filter(([, v]) => v).map(([k]) => k),
  };
}

const CLASSES = {
  YOUNGSTER: ["Youngster", "sinnoh_youngster"], LASS: ["Lass", "sinnoh_lass"], SCHOOL_KID: ["School Kid", "sinnoh_school_kid_male", "sinnoh_school_kid_female"],
  RICH_BOY: ["Rich Boy", "sinnoh_rich_boy"], LADY: ["Lady", "sinnoh_lady"], CAMPER: ["Camper", "sinnoh_camper"], PICNICKER: ["Picnicker", "sinnoh_picnicker"],
  TUBER: ["Tuber", "sinnoh_tuber_male", "sinnoh_tuber_female"], GUITARIST: ["Guitarist", "sinnoh_guitarist"], IDOL: ["Idol", "sinnoh_beauty"],
  POKEFAN: ["Pokéfan", "sinnoh_pokefan_male", "sinnoh_pokefan_female"], WAITER: ["Waiter", "sinnoh_gentleman"], WAITRESS: ["Waitress", "sinnoh_lady"],
  BUG_CATCHER: ["Bug Catcher", "sinnoh_bug_catcher"], NINJA_BOY: ["Ninja Boy", "sinnoh_ninja_boy"], POKE_KID: ["Poké Kid", "sinnoh_poke_kid"],
  FISHERMAN: ["Fisherman", "sinnoh_fisherman"], RUIN_MANIAC: ["Ruin Maniac", "sinnoh_ruin_maniac"], COLLECTOR: ["Collector", "sinnoh_collector"],
  PARASOL_LADY: ["Parasol Lady", "sinnoh_parasol_lady"], BEAUTY: ["Beauty", "sinnoh_beauty"], AROMA_LADY: ["Aroma Lady", "sinnoh_aroma_lady"],
  BIRD_KEEPER: ["Bird Keeper", "sinnoh_bird_keeper"], SAILOR: ["Sailor", "sinnoh_sailor"], HIKER: ["Hiker", "sinnoh_hiker"], JOGGER: ["Jogger", "sinnoh_jogger"],
  WORKER: ["Worker", "sinnoh_worker"], RANCHER: ["Rancher", "sinnoh_rancher"], COWGIRL: ["Cowgirl", "sinnoh_cowgirl"], CAMERAMAN: ["Cameraman", "sinnoh_worker"],
  REPORTER: ["Reporter", "sinnoh_artist"], CYCLIST: ["Cyclist", "sinnoh_cyclist_male", "sinnoh_cyclist_female"], BLACK_BELT: ["Black Belt", "sinnoh_black_belt"],
  BATTLE_GIRL: ["Battle Girl", "sinnoh_battle_girl"], VETERAN: ["Veteran", "sinnoh_veteran"], SOCIALITE: ["Socialite", "sinnoh_socialite"],
  PSYCHIC: ["Psychic", "sinnoh_psychic_male", "sinnoh_psychic_female"], BREEDER: ["Pokémon Breeder", "sinnoh_breeder_male", "sinnoh_breeder_female"],
  GENTLEMAN: ["Gentleman", "sinnoh_gentleman"], ROUGHNECK: ["Roughneck", "sinnoh_roughneck"], SCIENTIST: ["Scientist", "sinnoh_scientist"],
  CLOWN: ["Clown", "sinnoh_artist"], ACE_TRAINER: ["Ace Trainer", "sinnoh_ace_trainer_male", "sinnoh_ace_trainer_female"],
  RANGER: ["Pokémon Ranger", "sinnoh_ranger_male", "sinnoh_ranger_female"], DRAGON_TAMER: ["Dragon Tamer", "sinnoh_dragon_tamer"],
  POLICEMAN: ["Policeman", "sinnoh_policeman"], PI: ["PI", "sinnoh_pi"], FACTORY_HEAD: ["Factory Head", "sinnoh_scientist"], HALL_MATRON: ["Hall Matron", "sinnoh_lady"],
};
const FEMALE_CLASSES = new Set(["LASS", "LADY", "PICNICKER", "WAITRESS", "PARASOL_LADY", "AROMA_LADY", "COWGIRL", "BATTLE_GIRL", "IDOL", "BEAUTY"]);
const titleCase = (s) => s.charAt(0) + s.slice(1).toLowerCase();
// A trainer from the Frontier list: "Ace Trainer Yardley". Names and classes come from Platinum's trainer list.
export function frontierTrainer(index) {
  const key = data.trainers[index] || data.trainers[0];
  const parts = key.replace(/_(SILVER|GOLD)$/, "").split("_");
  const name = titleCase(parts.pop());
  const cls = parts.join("_");
  const [label, male, female] = CLASSES[cls] || ["Trainer", "sinnoh_ace_trainer_male", "sinnoh_ace_trainer_female"];
  const woman = FEMALE_CLASSES.has(cls) || (female && [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 2 === 1);
  return { id: `frontier-${index}`, name: CLASSES[cls] ? `${label} ${name}` : name, pic: woman && female ? female : male };
}
const trainerIndex = (key) => data.trainers.indexOf(key);

// --- one streak per facility, tickets ----------------------------------------------------------------------------------
export function facilityEntryProblem(p, facility, ids, now = Date.now(), ranked = false) {
  if (!towerOpen(p)) return towerLive() ? `The ${FACILITY_NAMES[facility]} opens when you become Kanto Champion.` : `The ${FACILITY_NAMES[facility]} is not open yet.`;
  if (frontierRun(p, facility)) return "You already have a streak going in this facility.";
  if (p.encounter) return "Finish your current encounter first.";
  if (facility === "hall") {
    if (!Array.isArray(ids) || ids.length !== 1) return "Choose 1 Pokémon.";
    const c = p.party.find((x) => x.id === ids[0]);
    if (!c) return "Choose a Pokémon from your collection.";
    const reserved = frontierRosterProblem(p, ids, facility); if (reserved) return reserved;
    if (daycareIds(p).includes(c.id)) return "That Pokémon is at the Day Care.";
    if (NO_TOWER.has(c.species.toLowerCase().replace(/[^a-z0-9]/g, ""))) return `${c.species} may not enter the Battle Hall.`;
    if (campPokemonId(p) === c.id) return "That Pokémon is at the training camp.";
    if (idleReservationIds(p).has(c.id)) return "That Pokémon is away on an idle expedition.";
  }
  if (!ranked && !p.simulated && !frontierFreeToday(p, facility, now) && !(p.tickets >= FRONTIER_TICKETS)) return `You need ${FRONTIER_TICKETS} expedition ticket for another run today.`;
  return null;
}
function charge(p, facility, now, ranked = false) {
  if (ranked || p.simulated) return;
  const s = stateOf(p, facility);
  if (frontierFreeToday(p, facility, now)) s.free = { day: day(now) };
  else {
    p.tickets -= FRONTIER_TICKETS;
    recordItemUse(p, "ticket", FRONTIER_TICKETS);
  }
}
function payRound(p, bp, now) {
  const granted = grantBattlePoints(p, bp, now);
  const out = { bp: granted };
  if (granted < bp) out.money = addMoney(p, (bp - granted) * CAPPED_MONEY_PER_BP);
  if (granted > 0) bump(p, "bpEarned", granted, now);
  return out;
}
const pick = (arr, i) => arr[Math.min(i, arr.length - 1)];

// --- Battle Factory ---------------------------------------------------------------------------------------------------
// Which of the 950 sets each trainer's Pokémon come from, how good their IVs are: by the trainer's place in the list.
const FACTORY_POOLS = [
  ["CYCLIST_GASPAR", 1, 150, 0, true], ["PSYCHIC_ALPHA", 151, 250, 4, true], ["ACE_TRAINER_YARDLEY", 251, 350, 8, true], ["YOUNGSTER_KADEN", 351, 486, 12, true],
  ["JOGGER_COLT", 487, 622, 16, true], ["CAMPER_FREDDY", 623, 758, 20, true], ["ACE_TRAINER_SAWYER", 759, 894, 24, true], ["TRAINER_CHERYL_CHERYL", 351, 950, 31, false],
  ["FACTORY_HEAD_THORTON_GOLD", 351, 486, 12, false], ["ARCADE_STAR_DAHLIA_SILVER", 351, 486, 31, false],
].map(([until, min, max, iv]) => ({ until: trainerIndex(until), min, max, iv }));
// The trainers of each round (normal battles, then the 7th): [first, last) of the Frontier trainer list.
const FACTORY_ROUNDS = [
  ["YOUNGSTER_JIM", "REPORTER_GINGHAM", "CYCLIST_GASPAR", "SOCIALITE_CARMEN"], ["HIKER_RAIDEN", "SOCIALITE_CARMEN", "PSYCHIC_ALPHA", "CLOWN_PRESCOT"],
  ["CYCLIST_GASPAR", "CLOWN_PRESCOT", "ACE_TRAINER_YARDLEY", "ACE_TRAINER_DANIELA"], ["PSYCHIC_ALPHA", "ACE_TRAINER_DANIELA", "YOUNGSTER_KADEN", "IDOL_UTAH"],
  ["ACE_TRAINER_YARDLEY", "IDOL_UTAH", "JOGGER_COLT", "PI_SERGEI"], ["YOUNGSTER_KADEN", "PI_SERGEI", "CAMPER_FREDDY", "BREEDER_ANTONIA"],
  ["JOGGER_COLT", "BREEDER_ANTONIA", "ACE_TRAINER_SAWYER", "VETERAN_ALFRED"], ["CAMPER_FREDDY", "IDOL_NISSA", "CAMPER_FREDDY", "IDOL_NISSA"],
].map((names) => names.map(trainerIndex));
const factoryPool = (trainer) => FACTORY_POOLS.find((x) => trainer < x.until) || FACTORY_POOLS.at(-1);
export const factoryRound = (wins) => Math.floor(wins / FACTORY_BATTLES_PER_ROUND);
export const factoryBrain = (wins) => FACTORY_BRAIN_BATTLES[wins + 1];

// `n` different sets from a pool: no two with the same species or the same held item, and none like the excluded Pokémon.
function drawSets(rand, pool, n, excluded = [], iv = pool.iv) {
  const drawn = [];
  const clash = (a, b) => rowOf("factory", a)[0] === rowOf("factory", b.set)[0] || rowOf("factory", a)[2] === rowOf("factory", b.set)[2];
  for (let tries = 0; drawn.length < n && tries < 4000; tries++) {
    const set = pool.max - rand(pool.max - pool.min + 1);
    if (!rowOf("factory", set) || drawn.some((m) => clash(set, m)) || excluded.some((m) => clash(set, m))) continue;
    drawn.push(newMon("factory", rand, set, iv));
  }
  if (drawn.length < n) throw Error("Could not find enough Pokémon.");
  return drawn;
}
function factoryOpponent(run, rand) {
  const wins = run.wins, round = Math.min(factoryRound(wins), FACTORY_ROUNDS.length - 1);
  const brain = factoryBrain(wins);
  let trainer;
  if (brain) trainer = trainerIndex(brain === "silver" ? "FACTORY_HEAD_THORTON_SILVER" : "FACTORY_HEAD_THORTON_GOLD");
  else {
    const [nMin, nMax, fMin, fMax] = FACTORY_ROUNDS[round];
    const [min, max] = wins % FACTORY_BATTLES_PER_ROUND === FACTORY_BATTLES_PER_ROUND - 1 ? [fMin, fMax] : [nMin, nMax];
    const recent = run.trainers || [];
    do trainer = min + rand(Math.max(1, max - min)); while (recent.includes(trainer) && recent.length < max - min);
  }
  const pool = factoryPool(trainer);
  const excluded = wins === 0 ? run.rentals : [...run.team, ...(run.prev || [])];
  if(formatOf(run)==="doubles") {
   const mons=authoredFactoryOpponent(rand,Math.min(10,round+1),brain,excluded.map(m=>m.authored),run.doublesRosterVersion===2?(run.doublesRecent||[]):[],run.doublesRosterVersion!==2).map(authored=>({authored}));
   return {trainer,mons};
 }
 return { trainer, mons: drawSets(rand, pool, FACTORY_TEAM_SIZE, excluded) };
}
export function startFactoryRun(p, seed, now = Date.now(),format="singles", ranked = false) {
  validateFrontierFormat(format);
  const problem = facilityEntryProblem(p, "factory", null, now, ranked);
  if (problem) throw Error(problem);
  charge(p, "factory", now, ranked);
  const rand = rng(seed >>> 0);
  const f = factoryOf(p);
  f.run = { id: `${now}`, seed: seed >>> 0, wins: 0, startedAt: now, phase: "pick", rentals: format==="doubles"?authoredFactoryRentals(rand).map(authored=>({authored})):drawSets(rand, FACTORY_POOLS[0], FACTORY_RENTALS), ...(format==="doubles"?{format,doublesRosterVersion:2}:{}), team: [], opp: null, prev: null, trades: 0, trainers: [] };
  return f.run;
}
// Choose 3 of the 6 rentals (by position).
export function pickFactoryTeam(p, indexes) {
  const run = factoryOf(p).run;
  if (!run || run.phase !== "pick") throw Error("Start a run first.");
  const size=formatTeamSize(formatOf(run));
  if (!Array.isArray(indexes) || indexes.length !== size || new Set(indexes).size !== size || indexes.some((i) => !Number.isInteger(i) || i < 0 || i >= FACTORY_RENTALS)) throw Error(`Choose ${size} different rentals.`);
  run.team = indexes.map((i) => run.rentals[i]);
  run.phase = "ready";
  return run;
}
// After a win, one of your Pokémon (by position) may change places with one the beaten trainer used.
export function swapFactoryMon(p, give, take) {
  const run = factoryOf(p).run;
  if (!run || run.phase !== "swap" || !run.prev) throw Error("There is nothing to swap.");
  if (!Number.isInteger(give) || give < 0 || give >= run.team.length || !Number.isInteger(take) || take < 0 || take >= run.prev.length) throw Error("Choose a Pokémon to give and one to take.");
  if(formatOf(run)==="doubles") {
   const received=run.prev[take].authored;
   if(run.team.some((m,i)=>i!==give && (m.authored.species===received.species || (received.item && m.authored.item===received.item)))) throw Error("The swap would duplicate a species or held item.");
 }
 [run.team[give], run.prev[take]] = [run.prev[take], run.team[give]];
  run.trades = (run.trades || 0) + 1;
  const record=formatRecord(factoryOf(p),formatOf(run));
  record.trades = (record.trades || 0) + 1;
  return run;
}
export function beginFactoryBattle(p, live = false, swap = null) {
  const f = factoryOf(p), run = f.run;
  if (!run || run.phase === "pick") throw Error("Choose your rentals first.");
  if (run.phase === "battle" && live) throw Error("Finish your current battle first.");
  if (run.phase === "swap" && swap) swapFactoryMon(p, swap.give, swap.take);
  if (!run.opp) {
    const rand = rng((run.seed ^ Math.imul(run.wins + 1, 2654435761)) >>> 0);
    run.opp = factoryOpponent(run, rand);
  }
  run.phase = "battle";
  return run;
}
function factoryAi(run) {
  const brain=factoryBrain(run.wins);
  const round = factoryRound(run.wins);
  if (formatOf(run)==="doubles") {
    if (brain==="gold") return SMART;
    if (brain==="silver") return BASIC | AI.TRY_TO_FAINT | AI.DOUBLES_LEARNING;
    if (round<2) return AI.DOUBLES_LEARNING;
    if (round<4) return BASIC | AI.DOUBLES_LEARNING;
  }
  if (brain) return SMART;
  return round < 2 ? 0 : round < 4 ? BASIC : SMART;
}
export function factoryBattleSetup(run) {
  const trainer = frontierTrainer(run.opp.trainer);
  return {
    next: { battle: run.wins + 1, team: run.opp.mons.map((m, i) => frontierBattleSet("factory", m, 50, `foe${i}`)), trainer },
    playerTeam: run.team.map((m, i) => frontierBattleSet("factory", m, 50, `rental${i}`)),
    opponentName: trainer.name,
    format:formatOf(run),
    ai: trainerAiFlags({ ai: factoryAi(run) }),
  };
}
function settleFactory(p, e, now) {
  const f = factoryOf(p), run = f.run;
  if (!run) return;
  const record=formatRecord(f,formatOf(run));
  eggWin(p); // One hatch credit for the completed battle, win or loss.
  const won = e.battle.p2.pokemon.every((m) => m.fainted);
  if (!won) {
    record.best = Math.max(record.best || 0, run.wins);
    record.lastRun = { wins: run.wins, at: now };
    e.result = { tower: { facility: "factory", lost: true, wins: run.wins, best: record.best, bp: 0 } };
    f.run = null;
    return;
  }
  const battle = run.wins + 1, brain = FACTORY_BRAIN_BATTLES[battle];
  run.trainers = [...(run.trainers || []), run.opp.trainer].slice(-FACTORY_BATTLES_PER_ROUND);
  run.prev = run.opp.mons;
  if(formatOf(run)==="doubles"&&run.doublesRosterVersion===2){
    const team=run.prev.map(m=>m.authored);
    run.doublesRecent=battle%FACTORY_BATTLES_PER_ROUND===0?[]:[...(run.doublesRecent||[]),doublesTeamSignature(team),doublesLeadSignature(team)].slice(-2*(FACTORY_BATTLES_PER_ROUND-1));
  }
  run.opp = null;
  recordFrontierWin(p, "factory", now,formatOf(run));
  run.wins = battle;
  run.phase = "swap";
  const result = { facility: "factory", won: true, wins: run.wins, battle, trades: run.trades || 0, bp: 0 };
  if (brain) {
    record.symbols = { ...record.symbols, [brain]: true };
    result.symbol = brain;
  }
  if (run.wins % FACTORY_BATTLES_PER_ROUND === 0) {
    result.roundDone = true;
    const bp = brain ? FACTORY_BRAIN_BP : factoryBoost(pick(FACTORY_BP, run.wins / FACTORY_BATTLES_PER_ROUND));
    Object.assign(result, payRound(p, bp, now));
  }
  record.best = Math.max(record.best || 0, run.wins);
  result.best = record.best;
  e.result = { tower: result };
}

// --- Battle Hall --------------------------------------------------------------------------------------------------------
// Which part of the Hall's 477 sets can challenge you at each type rank (rank 0 to 9; rank 10 plays like 9).
const HALL_GROUPS = [[1, 154], [155, 270], [271, 375], [376, 477]];
const HALL_RANGES = [[1, 154], [1, 154], [1, 270], [1, 270], [1, 270], [155, 375], [155, 375], [155, 375], [271, 477], [271, 477]];
const hallTypesOf = (id) => speciesData(rowOf("hall", id)[0])?.types || [];
const hallSpecies = (id) => speciesData(rowOf("hall", id)[0]).name;
const speciesGroup = (species) => {
  const at = data.hall.findIndex((row) => row && speciesData(row[0]).name === species) + 1;
  return at ? HALL_GROUPS.find(([lo, hi]) => at >= lo && at <= hi) : HALL_GROUPS.at(-1);
};
export const hallRound = (wins) => Math.floor(wins / HALL_BATTLES_PER_ROUND);
export const hallBrain = (wins) => HALL_BRAIN_BATTLES[wins + 1];
export const hallRankOf = (run, type) => run.ranks?.[type] || 0;
export const hallRanks = () => Object.fromEntries(HALL_TYPES.map((t) => [t, 0]));
// The level of the Pokémon you meet: below yours, rising with that type's rank and with how many types you have beaten.
export function hallOpponentLevel(level, rank, ranks, type) {
  const root = Math.sqrt(level);
  const rankPart = level / (root * 5) < 1 ? rank : (rank * level) / (root * 5);
  let battled = HALL_TYPES.filter((t) => t === type || (ranks[t] || 0) > 0).length;
  if (battled) battled -= 1;
  return Math.max(1, Math.min(level, 100, Math.ceil(level - root * 3 + rankPart + battled * 0.5)));
}
// A challenger of the chosen type from the part of the Hall's sets for that rank: not your own species, not one you already
// met this round (unless nothing else is left).
function hallChallenger(rand, run, { type, rank, species, brain }) {
  const range = brain === "gold" ? HALL_GROUPS.at(-1) : brain === "silver" ? speciesGroup(species) : HALL_RANGES[Math.min(rank, HALL_RANGES.length - 1)];
  for (const [lo, hi] of [range, [1, data.hall.length]]) {
    const size = hi - lo + 1, start = rand(size);
    for (const avoidFaced of [true, false]) {
      for (let k = 0; k < size; k++) {
        const id = lo + ((start + k) % size);
        if (!rowOf("hall", id) || hallSpecies(id) === species) continue;
        if (!brain && !hallTypesOf(id).includes(type)) continue;
        if (avoidFaced && (run.faced || []).includes(id)) continue;
        return id;
      }
    }
  }
  throw Error("No Pokémon of that type can challenge you.");
}
export function startHallRun(p, ids, seed, now = Date.now(), builds = null, ranked = false) {
  const problem = facilityEntryProblem(p, "hall", ids, now, ranked);
  if (problem) throw Error(problem);
  const chosen = pickBuilds(p, ids, builds);
  charge(p, "hall", now, ranked);
  const h = hallOf(p);
  h.run = { id: `${now}`, seed: seed >>> 0, wins: 0, startedAt: now, team: [{ id: ids[0], ...(chosen[ids[0]] ? { build: chosen[ids[0]] } : {}) }], phase: "ready", ranks: hallRanks(), faced: [], cur: null };
  return h.run;
}
const hallPlayer = (p, run) => {
  if(idleReservationIds(p).has(run.team[0].id))throw Error("Your Battle Hall Pokémon is away. Bring it home before continuing.");
  if(run.season?.ranked && run.seasonMon) return structuredClone(run.seasonMon);
  const c = p.party.find((x) => x.id === run.team[0].id);
  if (!c) throw Error("Your Battle Hall Pokémon is no longer in your collection.");
  return applyBuild(p, c, run.team[0].build);
};
export const hallTypeProblem = (run, type) => (hallBrain(run.wins) || HALL_TYPES.includes(type) ? null : "Choose a type.");
export function beginHallBattle(p, type, live = false) {
  const h = hallOf(p), run = h.run;
  if (!run) throw Error("Start a run first.");
  if (run.phase === "battle" && live) throw Error("Finish your current battle first.");
  const c = hallPlayer(p, run);
  if (run.phase === "battle" && run.cur) return run; // the server restarted mid-battle: the same challenger comes back
  const brain = hallBrain(run.wins);
  const problem = hallTypeProblem(run, type);
  if (problem) throw Error(problem);
  const level = Math.min(100, c.level);
  const rand = rng((run.seed ^ Math.imul(run.wins + 1, 2654435761) ^ 0x51ed270b) >>> 0);
  const rank = brain ? Math.floor(level / 10) : hallRankOf(run, type);
  const id = hallChallenger(rand, run, { type, rank, species: c.species, brain });
  const iv = brain ? 31 : 8 + 2 * Math.min(rank, 9);
  const mon = newMon("hall", rand, id, iv);
  const oppLevel = brain ? level : hallOpponentLevel(level, rank, run.ranks, type);
  const lo = brain ? 300 : Math.min(200, rank * 20), tr = lo + rand(100);
  const trainer = brain ? frontierTrainer(trainerIndex(brain === "silver" ? "HALL_MATRON_ARGENTA_SILVER" : "HALL_MATRON_ARGENTA_GOLD")) : frontierTrainer(tr);
  run.cur = { type: brain ? null : type, rank, mon, level: oppLevel, trainer };
  run.phase = "battle";
  return run;
}
function hallAi(run) {
  if (hallBrain(run.wins)) return SMART;
  const r = run.cur.rank + 1;
  return r >= 8 ? SMART : r >= 4 ? BASIC : 0;
}
// `toSet` builds the battle set of your own Pokémon; its own level counts here, not Lv. 50.
export function hallBattleSetup(p, run, toSet) {
  const c = hallPlayer(p, run);
  return {
    next: { battle: run.wins + 1, team: [frontierBattleSet("hall", run.cur.mon, run.cur.level, "hall0")], trainer: run.cur.trainer },
    playerTeam: [toSet(c)], // the Hall keeps your Pokémon at their own level
    opponentName: run.cur.trainer.name,
    ai: trainerAiFlags({ ai: hallAi(run) }),
  };
}
function saveHallRanks(h, run) {
  if (!run?.ranks || run.season?.ranked) return;
  h.bestTypeRanks ??= {};
  for (const type of HALL_TYPES) {
    const rank = hallRankOf(run, type);
    if (rank > (h.bestTypeRanks[type] || 0)) h.bestTypeRanks[type] = rank;
  }
}
function settleHall(p, e, now) {
  const h = hallOf(p), run = h.run;
  if (!run) return;
  eggWin(p); // One hatch credit for the completed battle, win or loss.
  const won = e.battle.p2.pokemon.every((m) => m.fainted);
  if (!won) {
    h.best = Math.max(h.best || 0, run.wins);
    h.lastRun = { wins: run.wins, at: now };
    saveHallRanks(h, run);
    e.result = { tower: { facility: "hall", lost: true, wins: run.wins, best: h.best, bp: 0 } };
    h.run = null;
    return;
  }
  const battle = run.wins + 1, brain = HALL_BRAIN_BATTLES[battle], cur = run.cur;
  recordRibbonBattle(p, e, { major: true, facility: "hall", gold: brain === "gold" }, now);
  const result = { facility: "hall", won: true, wins: battle, battle, bp: 0 };
  if (cur.type) {
    run.ranks[cur.type] = Math.min(HALL_MAX_RANK, hallRankOf(run, cur.type) + 1);
    result.type = cur.type;
    result.rank = run.ranks[cur.type];
  }
  run.faced = [...(run.faced || []), cur.mon.set];
  recordFrontierWin(p, "hall", now);
  saveHallRanks(h, run);
  run.wins = battle;
  run.cur = null;
  run.phase = "ready";
  if (brain) {
    h.symbols = { ...h.symbols, [brain]: true };
    result.symbol = brain;
  }
  if (run.wins % HALL_BATTLES_PER_ROUND === 0) {
    result.roundDone = true;
    run.faced = [];
    // When every type is at the top rank, they all drop back one so there is something left to climb.
    if (HALL_TYPES.every((t) => hallRankOf(run, t) >= HALL_MAX_RANK)) for (const t of HALL_TYPES) run.ranks[t] = HALL_MAX_RANK - 1;
    const baseBP = pick(HALL_BP, run.wins / HALL_BATTLES_PER_ROUND);
    const hallBP = Math.round(baseBP * (100 + HALL_BP_BONUS_PERCENT) / 100);
    Object.assign(result, payRound(p, brain ? HALL_BRAIN_BP : hallBP, now));
  }
  h.best = Math.max(h.best || 0, run.wins);
  result.best = h.best;
  e.result = { tower: result };
}

// --- what the engines call --------------------------------------------------------------------------------------------
export const FRONTIER_ENVIRONMENTS = {
  tower: TOWER_ENVIRONMENT,
  factory: { ...TOWER_ENVIRONMENT, location: "Battle Factory", methodName: "Battle Factory" },
  hall: { ...TOWER_ENVIRONMENT, location: "Battle Hall", methodName: "Battle Hall" },
};
// Opens the next battle of a Factory or Hall run and returns what the engine needs to create it.
// arg: Factory {swap: {give, take}}; Hall {type}.
export function openFrontierBattle(p, facility, { live = false, arg = {}, toSet } = {}) {
  if (facility === "factory") {
    const run = beginFactoryBattle(p, live, arg.swap || null);
    return { ...factoryBattleSetup(run), environment: FRONTIER_ENVIRONMENTS.factory };
  }
  if (facility === "hall") {
    const run = beginHallBattle(p, arg.type, live);
    return { ...hallBattleSetup(p, run, toSet), environment: FRONTIER_ENVIRONMENTS.hall };
  }
  if (expansionFacility(facility)) return openExpansionBattle(p, facility, { live, arg, toSet });
  throw Error("That is not a Battle Frontier facility.");
}
export function settleFrontierResult(p, e, now = Date.now()) {
  if (!e || e.kind !== "tower") return false;
  if (!e.facility || e.facility === "tower") return settleTowerResult(p, e, now);
  if (!e.battle.ended || e.settled) return false;
  e.settled = true;
  if (e.facility === "factory") settleFactory(p, e, now);
  else if (e.facility === "hall") settleHall(p, e, now);
  else if (expansionFacility(e.facility)) settleExpansionBattle(p, e, now);
  else return false;
  return true;
}
// Leaving a streak (or a battle in it) ends it; what you won so far still counts.
export function leaveFrontier(p, facility = "tower", now = Date.now()) {
  if (!facility || facility === "tower") return leaveTower(p);
  const s = stateOf(p, facility);
  if (!s.run) return;
  const record=formatRecord(s,formatOf(s.run));
  record.best=Math.max(record.best||0,s.run.wins);
  record.lastRun = { wins: s.run.wins, at: now };
  if (facility === "hall") saveHallRanks(s, s.run);
  s.run = null;
}
export const frontierBattleView = (e) => {
  const view = towerBattleView(e);
  return { ...view, tower: { ...view.tower, facility: e.facility || "tower" } };
};
