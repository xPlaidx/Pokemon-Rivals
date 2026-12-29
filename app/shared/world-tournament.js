import { formatOf,validateFrontierFormat,formatTeamSize } from "./frontier-formats.js";
import { authoredTournamentDoubles,doublesWorldLineups } from "./frontier-doubles-rosters.js";
import { recordRibbonBattle } from "./ribbon-progress.js";
import { grantBattlePoints, towerPlayerTeam } from "./battle-tower.js";
import { effectiveItem, pickBuilds } from "./builds.js";
import { checkFriendTeam, friendBattleSet, friendPool, assertCompetitiveAvailable } from "./friend-battle.js";
import { regionChampion } from "./region-content.js";
import { displayName, partyFor, trainerDef } from "./trainers.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";
import { tournamentCompetitiveRoster, tournamentCompetitiveLineups } from "./tournament-competitive-rosters.js";
import { recordTournamentLegacy } from "./trainer-legacy.js";

export const TOURNAMENT_COMPETITIVE_RULES = "competitive-v1";
export const isCompetitiveWorld = run => run?.cup === "world" && run.rules === TOURNAMENT_COMPETITIVE_RULES;

export const REGIONAL_CUPS = ["kanto", "johto", "hoenn", "sinnoh"];
const LEADERS = {
  kanto: ["cinnabar-gym", "viridian-gym", "champion"],
  johto: ["blackthorn-gym", "rival-johto-7", "champion-johto"],
  hoenn: ["sootopolis-gym", "rival-hoenn-5", "champion-hoenn"],
  sinnoh: ["sunyshore-gym", "rival-sinnoh-7", "champion-sinnoh"],
  world: ["champion", "champion-johto", "champion-hoenn", "champion-sinnoh"],
};
export const CUP_ROUNDS = ["Quarterfinal", "Semifinal", "Final"];
export function cupLabel(id) {
  return id === "world" ? "World Championship" : `${id[0].toUpperCase()}${id.slice(1)} Cup`;
}
export const tournamentOf = (p) => p.tournament ??= { clears: {}, run: null };
export const tournamentOpen = (p) => !!p?.simulated || regionChampion(p, "kanto");
export const cupClears=(p,format="singles")=>format==="doubles"?p?.tournament?.doublesClears||{}:p?.tournament?.clears||{};
export function cupOpen(p, id,format="singles") {
  if (id === "world") return p?.simulated || REGIONAL_CUPS.every((cup) => cupClears(p,format)[cup]?.wins > 0);
  return REGIONAL_CUPS.includes(id) && (p?.simulated || regionChampion(p, id));
}
export const TOURNAMENT_ENVIRONMENT = { background: "building", location: "World Tournament", method: "land", methodName: "Tournament", label: "Arena" };

export function tournamentTeam(p, ids, builds, size = 3) {
  const picked = size === 6 ? worldRegistration(p, ids) : checkFriendTeam(p,ids,size===4?"doubles":"singles","collection");
  const worn = pickBuilds(p, picked, builds);
  const mons = picked.map(id => p.party.find(mon => mon.id === id));
  if (new Set(mons.map(mon => mon.species)).size !== size) throw Error(size === 6 ? "Choose six different species." : `Choose Pokémon of ${size} different species.`);
  const items = mons.map(mon => effectiveItem(p, mon, worn[mon.id])).filter(Boolean);
  if (new Set(items).size !== items.length) throw Error("No two Pokémon may hold the same item.");
  return picked.map((id) => ({ id, ...(worn[id] ? { build: worn[id] } : {}) }));
}
function worldRegistration(p, ids) {
  if (!Array.isArray(ids) || ids.length !== 6 || new Set(ids.map(String)).size !== 6) {
    throw Error("Register six different Pokémon for Worlds.");
  }
  const picked = ids.map(String);
  assertCompetitiveAvailable(p,picked);
  const pool = new Set(friendPool(p,"collection").map(mon => mon.id));
  if (!picked.every(id => pool.has(id))) throw Error("Choose available Pokémon from your collection.");
  return picked;
}
export function startTournament(p, id, args, now = Date.now(), randomInt) {
  const format=validateFrontierFormat(args.format);
  const size=formatTeamSize(format);
  if (!cupOpen(p, id,format)) throw Error("This cup is locked.");
  const t = tournamentOf(p);
  if (t.run || p.tower?.pyramid?.run) throw Error("Finish or leave your current tournament or Pyramid first.");
  if (args.rules != null && args.rules !== TOURNAMENT_COMPETITIVE_RULES) throw Error("These tournament rules aren’t supported.");
  const rules = format==="doubles"?TOURNAMENT_COMPETITIVE_RULES:args.rules;
  const competitiveWorld = id === "world" && rules === TOURNAMENT_COMPETITIVE_RULES;
  const team = tournamentTeam(p,args.ids,args.builds,competitiveWorld ? 6 : size);
  const run = { id: `solo:${now}:${id}`, cup:id, wins:0, phase:"ready", team, ...(rules ? { rules } : {}), ...(format==="doubles"?{format}: {}) };
  if (competitiveWorld) {
    if (typeof randomInt !== "function") throw Error("Couldn’t prepare the World Championship.");
    const patterns = LEADERS.world.map(trainerId => {
      const lineups = format==="doubles"?doublesWorldLineups():tournamentCompetitiveLineups("world",trainerId);
      const pattern = lineups?.length ? randomInt(lineups.length) : -1;
      if (!Number.isInteger(pattern) || !lineups?.[pattern]) throw Error("Couldn’t prepare the World Championship.");
      return pattern;
    });
    // Generated once, before the first player decision, and never serialized to the client.
    p.tournamentPrivate = { runId:run.id, patterns };
  } else delete p.tournamentPrivate;
  return t.run = run;
}
export function tournamentOpponents(p, cup) {
  return (LEADERS[cup] || []).map(id => {
    const def = trainerDef(id);
    if (!def) throw Error(`Missing tournament opponent: ${id}`);
    return { id, name: displayName(def, p), pic: def.pic };
  });
}
export function worldMatchPreview(p, run = p.tournament?.run) {
  if (!isCompetitiveWorld(run) || run.phase !== "ready") return null;
  const trainer = tournamentOpponents(p,"world")[run.wins];
  if (!trainer) return null;
  const roster = formatOf(run)==="doubles"?authoredTournamentDoubles("world",trainer.id):tournamentCompetitiveRoster("world",trainer.id);
  if (roster?.length !== 6) return null;
  return { match:run.wins, trainer, roster:roster.map(set => ({ species:set.species })) };
}
export function cupBattleSetup(p, run, toSet, selection) {
  assertCompetitiveAvailable(p,run.team.map(m=>m.id));
  const trainer = tournamentOpponents(p, run.cup)[run.wins];
  if (!trainer) throw Error("This bracket is over.");
  if (run.rules !== TOURNAMENT_COMPETITIVE_RULES) {
    return { ...tournamentBattleSetup(p, run, trainer, toSet), lineup:run.team };
  }
  const format=formatOf(run),size=formatTeamSize(format);
  const roster = format==="doubles"?authoredTournamentDoubles(run.cup,trainer.id):tournamentCompetitiveRoster(run.cup,trainer.id);
  const world = isCompetitiveWorld(run);
  if (roster?.length !== (world ? 6 : size)) throw Error("Couldn’t prepare this trainer’s competitive roster.");
  let lineup = run.team, opponentTeam = roster;
  if (world) {
    const privateState = p.tournamentPrivate;
    const pattern = privateState?.runId === run.id && (format==="doubles"?doublesWorldLineups():tournamentCompetitiveLineups("world",trainer.id))?.[privateState.patterns?.[run.wins]];
    if (!pattern) throw Error("This World Championship roster couldn’t be recovered. Withdraw and register again.");
    if (selection?.match !== run.wins || selection?.runId !== run.id) throw Error("Open the current team preview and choose your lineup.");
    const ids = selection.ids;
    if (!Array.isArray(ids) || ids.length !== size || new Set(ids).size !== size || !ids.every(id => run.team.some(mon => mon.id === id))) {
      throw Error(`Choose ${size===3?"three":"four"} different Pokémon from your registered six.`);
    }
    lineup = ids.map(id => run.team.find(mon => mon.id === id));
    opponentTeam = pattern.map(index => roster[index]);
  }
  tournamentTeam(p,lineup.map(mon => mon.id),Object.fromEntries(lineup.filter(mon => mon.build).map(mon => [mon.id,mon.build])),size);
  const ai = trainerAiFlags({ kind:run.wins === 0 && !world ? "elite" : "champion" }) |
    (world || run.wins > 0 ? AI.TOWER_MATCHUP : 0);
  return { trainer, lineup, format, playerTeam:towerPlayerTeam(p,{ team:lineup },toSet), opponentTeam, ai };
}
export function tournamentBattleSetup(p, run, trainer, toSet) {
  const format=formatOf(run),size=formatTeamSize(format);
  tournamentTeam(p, run.team.map(mon => mon.id), Object.fromEntries(run.team.filter(mon => mon.build).map(mon => [mon.id, mon.build])),size);
  if(format==="doubles")return {trainer,format,playerTeam:towerPlayerTeam(p,run,toSet),opponentTeam:authoredTournamentDoubles(run.cup||"friends",trainer.id),ai:trainerAiFlags({kind:"champion"})|AI.TOWER_MATCHUP};
  const def = trainerDef(trainer.id);
  const marks = partyFor(p, def, true);
  const distinct = [...new Map(marks.map(mon => [mon.species, mon])).values()];
  const reserve = partyFor(p, trainerDef(LEADERS[def.region || "kanto"].at(-1)), false);
  // Preserve the canonical ace even when the source trainer has a six-member roster.
  const roster = [distinct.at(-1), ...distinct.slice(0,-1), ...reserve].filter(Boolean);
  const matchup = [...new Map(roster.map(mon => [mon.species, mon])).values()].slice(0,3);
  if (matchup.length !== 3) throw Error("Couldn’t prepare this trainer’s roster.");
  return { trainer, playerTeam: towerPlayerTeam(p, run, toSet), opponentTeam: matchup.map(mon => friendBattleSet(toSet(mon, true))), ai: trainerAiFlags({ kind: "champion" }) };
}

export function settleSoloTournament(p, entry, now = Date.now()) {
  const run = p.tournament?.run;
  if (!entry.tournament || entry.tournament.friend || entry.settled || !entry.battle.ended) return;
  entry.settled = true;
  if (!run || run.id !== entry.tournament.id || run.phase !== "battle" || run.wins !== entry.tournament.match) return;
  const t = tournamentOf(p);
  const won = entry.battle.winner === p.name;
  const cup = run.cup;
  let clear = false, first = false, bp = 0;
  if (won) {
    recordRibbonBattle(p, entry, { major: true, region: REGIONAL_CUPS.includes(cup) ? cup : undefined }, now);
    run.wins++;
    if (run.wins >= tournamentOpponents(p, cup).length) {
      clear = true;
      const clears=formatOf(run)==="doubles"?(t.doublesClears??={}):t.clears;
      const past = clears[cup];
      first = !past;
      clears[cup] = { wins: (past?.wins || 0) + 1, firstAt: past?.firstAt ?? now, lastAt: now };
      if (first) recordTournamentLegacy(p, cup, entry.tournament.lineup, now,formatOf(run));
      else if (!p.simulated) bp = grantBattlePoints(p, cup === "world" ? 12 : 5, now);
    }
  }
  if (!won || clear) leaveSoloTournament(p);
  else run.phase = "ready";
  entry.tournament.result = { won, clear, first, bp, cup };
}
export function leaveSoloTournament(p) {
  if (p.tournament?.run) p.tournament.run = null;
  delete p.tournamentPrivate;
}
export function tournamentBattleView(e) {
  const { lineup, id, ...tournament } = e.tournament;
  return { kind: "trainer", trainer: e.trainer, tower: { battle: e.towerBattle, facility: "world-tournament" }, tournament };
}
