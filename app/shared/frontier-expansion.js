import { campPokemonId, idleReservationIds, frontierRosterProblem } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { formatOf, validateFrontierFormat, formatTeamSize, formatRecord } from "./frontier-formats.js";
import { authoredDoublesTeam } from "./frontier-doubles-rosters.js";
import { recordRibbonBattle } from "./ribbon-progress.js";
import {
  BATTLES_PER_ROUND, BP_PER_ROUND, BP_PER_WIN, TOWER_ENVIRONMENT, TOWER_TEAM_SIZE, TOWER_TICKETS,
  applyTowerState, grantBattlePoints, rng, towerOf, towerOpponent, towerOpen, towerPlayerTeam, balanceFrontierDoublesTeam, frontierDoublesAi,
} from "./battle-tower.js";
import { pickBuilds } from "./builds.js";
import { recordItemUse } from "./item-usage.js";
import { recordFrontierWin } from "./frontier-records.js";
import { gameDay } from "./reset-clock.js";
import { eggWin } from "./eggs.js";
import { bump } from "./research-extra.js";
import { addMoney } from "./money.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";

export const EXPANSION_FACILITIES = ["castle", "arcade"];
export const EXPANSION_NAMES = { castle: "Battle Castle", arcade: "Battle Arcade" };
export const CASTLE_POINTS_PER_WIN = 8;
export const CASTLE_DOUBLES_POINTS_PER_WIN = 12;
// Ranked and ordinary Castle use the same standard format-based payout.
export const castlePointsPerWin = run => formatOf(run) === "doubles" ? CASTLE_DOUBLES_POINTS_PER_WIN : CASTLE_POINTS_PER_WIN;
export const CASTLE_PRICES = { heal: 6, pp: 4, scout: 3, borrow: 4 };
const CASTLE_BERRY = "sitrusberry";
const unavailable = (p, id) => idleReservationIds(p).has(id) || daycareIds(p).includes(id);
export const ARCADE_TILES = [
  { label: "Neutral", weather: "", hint: "No change to the battle." },
  { label: "Rain", weather: "raindance", hint: "Both teams start in rain." },
  { label: "Sun", weather: "sunnyday", hint: "Both teams start in harsh sunlight." },
  { label: "Neutral", weather: "", hint: "No change to the battle." },
  { label: "Sand", weather: "sandstorm", hint: "Both teams start in a sandstorm." },
  { label: "Hail", weather: "hail", hint: "Both teams start in hail." },
];
export const WINS_FOR_PRINT = { 21: "silver", 49: "gold" };
const MASTERS = {
  castle: { name: "Castle Valet Darach", pic: "sinnoh_gentleman" },
  arcade: { name: "Arcade Star Dahlia", pic: "sinnoh_beauty" },
};
export const expansionFacility = facility => EXPANSION_FACILITIES.includes(facility);
export function expansionOf(p, facility) {
  if (!expansionFacility(facility)) throw Error("That is not an expansion facility.");
  return (towerOf(p)[facility] ??= { best: 0, symbols: {}, run: null });
}
export const expansionFreeToday = (p, facility, now = Date.now()) =>
  !!p.simulated || p.tower?.[facility]?.free?.day !== gameDay(now);

export function expansionEntryProblem(p, facility, ids, now = Date.now(), format="singles", ranked = false) {
  validateFrontierFormat(format);
  const size=formatTeamSize(format);
  if (!expansionFacility(facility) || !towerOpen(p)) return "This facility opens when you become Kanto Champion.";
  const t = p.tower;
  if (t?.[facility]?.run) return "You already have a streak going in this facility.";
  if (p.encounter) return "Finish your current encounter first.";
  if (!Array.isArray(ids) || ids.length !== size || new Set(ids).size !== ids.length) return `Choose ${size} different Pokémon.`;
  const mons = ids.map(id => p.party.find(c => c.id === id));
  if (mons.some(c => !c)) return "Choose Pokémon from your collection.";
  const reserved = frontierRosterProblem(p, ids, facility); if (reserved) return reserved;
  if (ids.some(id => daycareIds(p).includes(id))) return "A chosen Pokémon is at the Day Care.";
  if (new Set(mons.map(m => m.species)).size !== mons.length) return "No two Pokémon may be the same species.";
  if (mons.some(m => campPokemonId(p) === m.id)) return "A chosen Pokémon is at the training camp.";
  if (mons.some(m => unavailable(p, m.id))) return "A chosen Pokémon is away on an idle expedition.";
  if (!ranked && !expansionFreeToday(p, facility, now) && !(p.tickets >= TOWER_TICKETS)) return "You need 1 expedition ticket for another run today.";
  return null;
}
function holdItems(team) {
  const items = team.map(m => m.item?.toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean);
  if (new Set(items).size !== items.length) throw Error("No two Pokémon may hold the same item.");
}
const opponent = (run, facility) => {
  const battle = run.wins + 1;
  const symbol = WINS_FOR_PRINT[battle];
  // Existing tiered Frontier sets; the Brain challenge uses a high-tier set
  // drawn from the pool, not Tower Brain Anabel's authored roster.
  const salt = facility === "castle" ? 0x93a8c9f7 : 0x10ac30b9;
  let generatedBattle = symbol ? battle + (symbol === "gold" ? 22 : 19) : battle;
  if (generatedBattle === 35 || generatedBattle === 70) generatedBattle++;
  const next = towerOpponent({ id:run.id, seed: (run.seed ^ salt) >>> 0, format:formatOf(run), doublesRosterVersion:run.doublesRosterVersion, doublesDeckBattle:battle }, generatedBattle, facility);
  if(symbol && formatOf(run)==="doubles") next.team=authoredDoublesTeam(rng((run.seed^salt)>>>0),10,symbol,facility);
  if (formatOf(run)==="doubles") next.team=balanceFrontierDoublesTeam(next.team,battle,symbol,facility);
  const trainer = symbol ? { id: `${facility}-brain-${symbol}`, ...MASTERS[facility] } : { ...next.trainer, id: `${facility}-${battle}` };
  return { battle, team: next.team, trainer };
};

export function startExpansionRun(p, facility, ids, seed, toSet, now = Date.now(), builds, format="singles", ranked = false) {
  const problem = expansionEntryProblem(p, facility, ids, now, format, ranked);
  if (problem) throw Error(problem);
  const chosen = pickBuilds(p, ids, builds);
  const run = {
    id: `${now}-${seed >>> 0}`, seed: seed >>> 0, startedAt: now, wins: 0,
    phase: facility === "arcade" ? "board" : "ready",
    ...(format==="doubles"?{format,doublesRosterVersion:2}:{}),
    team: ids.map(id => ({ id, ...(chosen[id] ? { build: chosen[id] } : {}) })),
    ...(facility === "castle" ? { cp: 0, scouted: null, loan: null } : { tile: null }),
  };
  run.sets = towerPlayerTeam(p, run, toSet);
  holdItems(run.sets);
  const record = expansionOf(p, facility);
  if (!ranked && !p.simulated) {
    if (expansionFreeToday(p, facility, now)) record.free = { day: gameDay(now) };
    else {
      p.tickets -= TOWER_TICKETS;
      recordItemUse(p, "ticket", TOWER_TICKETS);
    }
  }
  record.run = run;
  return run;
}
export function stopArcadeBoard(p, tile, battle, runId) {
  const run = expansionOf(p, "arcade").run;
  if (!run || run.id !== runId || battle !== run.wins + 1) throw Error("That board has already changed.");
  // A retried stop on a slow reconnect cannot overwrite the committed tile.
  if (run.phase === "ready" && run.tile != null) return run;
  if (tile === null) tile = rng((run.seed ^ Math.imul(battle, 0x5f793b7d)) >>> 0)(ARCADE_TILES.length);
  if (run.phase !== "board" || !Number.isInteger(tile) || !ARCADE_TILES[tile]) throw Error("Stop a tile before continuing.");
  run.tile = tile;
  run.phase = "ready";
  return run;
}
export function castleService(p, action, id, battle, runId, toSet) {
  const run = expansionOf(p, "castle").run;
  if (!run || run.id !== runId || battle !== run.wins + 1 || run.phase !== "ready") throw Error("Castle services are available between battles.");
  if (!Object.hasOwn(CASTLE_PRICES, action) || run.cp < CASTLE_PRICES[action]) throw Error("Not enough Castle Points for that service.");
  if (run.team.some(m=>unavailable(p,m.id)))throw Error("A registered Pokémon is away. Bring it home before using Castle services.");
  const mon = run.team.find(m => m.id === id);
  if (action === "scout") {
    if (run.scouted) throw Error("You have already scouted this battle.");
    run.scouted = opponent(run, "castle").team.map(m => m.species);
  } else if (!mon || !p.party.some(c => c.id === id)) throw Error("Choose one of your Castle Pokémon.");
  else if (action === "heal") {
    if (!mon.state || (mon.state.hp === mon.state.maxhp && !mon.state.status)) throw Error("This Pokémon is already healthy.");
    mon.state = { ...mon.state, hp: mon.state.maxhp, status: "" };
  } else if (action === "pp") {
    if (!Object.hasOwn(mon.state || {}, "pp") || !Object.keys(mon.state.pp).length) throw Error("This Pokémon is already at full PP.");
    mon.state.pp = {};
  } else {
    if (run.loan) throw Error("Only one item may be borrowed per battle.");
    if (!run.team.every(m => p.party.some(c => c.id === m.id))) throw Error("Your original team is no longer available.");
    if (battleSets(p, run, toSet).some(m => m.item?.toLowerCase().replace(/[^a-z0-9]/g, "") === CASTLE_BERRY))
      throw Error("A Pokémon in this team already holds a Sitrus Berry.");
    run.loan = { id, item: CASTLE_BERRY };
  }
  run.cp -= CASTLE_PRICES[action];
  return run;
}
const battleSets = (p, run, toSet) => structuredClone(run.sets || towerPlayerTeam(p, run, toSet));
export function openExpansionBattle(p, facility, { live = false, arg = {}, toSet } = {}) {
  const run = expansionOf(p, facility).run;
  if (!run) throw Error("Start a run first.");
  if (live) throw Error("Finish your current battle first.");
  if (run.phase === "board") throw Error("Stop the Arcade board first.");
  if (!["ready", "battle"].includes(run.phase)) throw Error("This run is not ready.");
  if (!run.team.every(m => p.party.some(c => c.id === m.id && !unavailable(p, c.id)))) throw Error("Your original team is no longer available. Bring expedition Pokémon home before continuing.");
  const eligible = run.team.filter(m => !m.state || m.state.hp > 0);
  if (!eligible.length) throw Error("Restore a Pokémon before continuing.");
  // A reopened battle after a restart keeps the same lead and board.
  const lead = run.phase === "battle" ? run.lead : arg.lead;
  const doubles=formatOf(run)==="doubles";
  if(doubles && eligible.length<2) throw Error("Restore a second Pokémon before continuing.");
  const leads=doubles ? (run.phase==="battle" && run.leads ? run.leads : (arg.leads ?? [lead||eligible[0].id,...eligible.map(m=>m.id).filter(id=>id!==(lead||eligible[0].id)).slice(0,1)])) : null;
  if(doubles && (!Array.isArray(leads)||leads.length!==2||new Set(leads).size!==2||!leads.every(id=>eligible.some(m=>m.id===id))))throw Error("Choose two distinct healthy Pokémon to lead.");
  if (lead != null && !eligible.some(m => m.id === lead)) throw Error("Choose a healthy Pokémon to lead.");
  const chosen = doubles ? leads[0] : lead || eligible[0].id;
  const team = battleSets(p, run, toSet);
  const playerTeam = doubles ? [...leads.map(id=>team.find(m=>m.rivalsId===id)),...team.filter(m=>!leads.includes(m.rivalsId))] : [...team.filter(m => m.rivalsId === chosen), ...team.filter(m => m.rivalsId !== chosen)];
  if (run.loan) playerTeam.find(m => m.rivalsId === run.loan.id).item = "Sitrus Berry";
  holdItems(playerTeam);
  const next = opponent(run, facility);
  run.phase = "battle";
  run.lead = chosen;
  if(doubles)run.leads=leads;
  return {
    next, playerTeam, opponentName: next.trainer.name, format:formatOf(run),
    ai: doubles ? frontierDoublesAi(next.battle,WINS_FOR_PRINT[next.battle]) : trainerAiFlags({ kind: WINS_FOR_PRINT[next.battle] ? "champion" : "elite" }) | AI.TOWER_MATCHUP,
    environment: { ...TOWER_ENVIRONMENT, location: EXPANSION_NAMES[facility], methodName: EXPANSION_NAMES[facility] },
    condition: facility === "arcade" ? ARCADE_TILES[run.tile] : null,
    init: b => {
      if (facility === "castle") applyTowerState(b, run);
      if (facility === "arcade" && ARCADE_TILES[run.tile]?.weather) {
        const weather = ARCADE_TILES[run.tile].weather;
        b.field.setWeather(weather, b.p1.active[0] || b.p1.pokemon[0]);
        if (b.field.weather === weather) b.field.weatherState.duration = 5;
      }
    },
  };
}

export function settleExpansionBattle(p, e, now = Date.now()) {
  const { facility, battle } = e;
  const base = expansionOf(p, facility);
  const run = base.run;
  const record = formatRecord(base,formatOf(run));
  if (!run || run.phase !== "battle") return;
  eggWin(p);
  const won = battle.p2.pokemon.every(m => m.fainted) && battle.p1.pokemon.some(m => !m.fainted);
  if (!won) {
    record.best = Math.max(record.best || 0, run.wins);
    record.lastRun = { wins: run.wins, at: now };
    base.run = null;
    e.result = { tower: { facility, lost: true, wins: run.wins, best: record.best, bp: 0 } };
    return;
  }
  recordRibbonBattle(p, e, { major: true, facility, gold: WINS_FOR_PRINT[run.wins + 1] === "gold" }, now);
  recordFrontierWin(p, facility, now,formatOf(run));
  run.wins++;
  record.best = Math.max(record.best || 0, run.wins);
  const roundDone = run.wins % BATTLES_PER_ROUND === 0;
  const symbol = WINS_FOR_PRINT[run.wins];
  const requested = BP_PER_WIN + (roundDone ? BP_PER_ROUND : 0);
  const bp = grantBattlePoints(p, requested, now);
  const result = { facility, won: true, wins: run.wins, battle: run.wins, best: record.best, bp, roundDone };
  if (bp) bump(p, "bpEarned", bp, now);
  if (requested > bp) result.money = addMoney(p, (requested - bp) * 100);
  if (symbol) {
    record.symbols = { ...record.symbols, [symbol]: true };
    result.symbol = symbol;
  }
  if (facility === "castle") {
    for (const m of run.team) {
      const mon = battle.p1.pokemon.find(x => x.set.rivalsId === m.id);
      if (!mon) continue;
      m.state = { hp: mon.hp, maxhp: mon.maxhp, status: mon.status || "", pp: Object.fromEntries(mon.baseMoveSlots.filter(s => s.pp < s.maxpp).map(s => [s.id, s.pp])) };
    }
    result.cp = castlePointsPerWin(run);
    run.cp += result.cp;
    run.scouted = null;
    run.loan = null;
    run.phase = "ready";
  } else {
    result.condition = ARCADE_TILES[run.tile]?.label;
    run.tile = null;
    run.phase = "board";
  }
  run.lead = null;
  delete run.leads;
  e.result = { tower: result };
}
