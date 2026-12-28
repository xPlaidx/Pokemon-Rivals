import { catalog,speciesData,tutorMoveIds } from "./game-data.js";
import { buildMovePool } from "./builds.js";
import { ownedMoves } from "./pokemon-growth.js";
import { machineMoves } from "./mart.js";
import { idleReserved } from "./items.js";
import { inDaycare } from "./daycare.js";

// Only moves that the game already allows this individual to learn now.
// A build-only learning action records availability without replacing any of
// the four equipped moves, consuming a teaching item, or triggering evolution.
export function canLearnBuildMove(p, c, id) {
  if (!c || typeof id!=="string" || !Object.hasOwn(catalog.moves,id)) return false;
  if (buildMovePool(c,p).includes(id)) return true;
  if (c.pendingMoves?.includes(id) || tutorMoveIds(c.species,c.form).includes(id)
    || speciesData(c.species,c.form)?.levelUp?.some(row=>row.move===id && row.level<=c.level)) return true;
  return machineMoves(p,c,new Set(buildMovePool(c,p))).some(row=>row.id===id&&row.hm);
}
export function learnBuildMove(p, id, move) {
  const c=p.party?.find(mon=>mon.id===id);
  if (!c || idleReserved(p,id) || inDaycare(p,id)) throw Error("Choose an owned Pokémon that is available.");
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active) throw Error("Finish your current battle or adventure first.");
  if (!canLearnBuildMove(p,c,move)) throw Error("This Pokémon can’t learn that move yet.");
  if (!buildMovePool(c,p).includes(move)) c.learnedMoveIds=[...new Set([...(c.learnedMoveIds||ownedMoves(c)),move])];
  return c;
}
