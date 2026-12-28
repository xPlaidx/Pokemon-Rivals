import { BATTLES_PER_ROUND, BRAIN_BATTLES, towerOf, towerOpen } from "./battle-tower.js";
import {
  FACTORY_BATTLES_PER_ROUND, FACTORY_BRAIN_BATTLES,
  HALL_BATTLES_PER_ROUND, HALL_BRAIN_BATTLES, HALL_TYPES, HALL_MAX_RANK,
} from "./frontier-facilities.js";

import { frontierBestWins, frontierCareerWins, frontierFacilityRecord as state } from "./frontier-records.js";

const VENUES = [
  ["tower", "Battle Tower", "Anabel", BATTLES_PER_ROUND, BRAIN_BATTLES, [14, 21, 49, 100]],
  ["factory", "Battle Factory", "Thorton", FACTORY_BATTLES_PER_ROUND, FACTORY_BRAIN_BATTLES, [14, 28, 35, 70]],
  ["hall", "Battle Hall", "Argenta", HALL_BATTLES_PER_ROUND, HALL_BRAIN_BATTLES, [20, 30, 80, 120]],
];
const at = (brainBattles, kind) => Number(Object.keys(brainBattles).find(win => brainBattles[win] === kind));
const metric = (p, venue, kind, target) => {
  const symbol = state(p, venue)?.symbols;
  if (kind !== "streak" && (symbol?.[kind] || (kind === "silver" && symbol?.gold))) return target;
  return frontierBestWins(state(p, venue));
};
const goal = (id, section, stage, title, detail, target, bp, count) =>
  ({ id, section, stage, title, detail, target, bp, count });
const across = "Across the Frontier";
const totalWins = p => VENUES.reduce((sum, [venue]) => sum + frontierCareerWins(p, venue), 0);
const hallTypeRanks = p => {
  const hall = state(p, "hall");
  return HALL_TYPES.map(type => Math.max(hall?.bestTypeRanks?.[type] || 0, hall?.run?.ranks?.[type] || 0));
};
const defs = [
  ...VENUES.flatMap(([venue, section, brain, round, brainBattles, checkpoints]) => [
    ...[
      ["first", "quick", "First victory", "Win your first battle.", 1, 2],
      ["three", "quick", "Three in a row", "Win three battles in one streak.", 3, 3],
      ["round", "quick", "First round", `Win ${round} battles in one streak.`, round, 5],
      ["silver", "progress", "Silver Symbol", `Beat ${brain} at ${at(brainBattles,"silver")} wins.`, at(brainBattles,"silver"), 15],
      ["gold", "long", "Gold Symbol", `Beat ${brain} at ${at(brainBattles,"gold")} wins.`, at(brainBattles,"gold"), 25],
    ].map(([kind, stage, title, detail, target, bp]) => goal(`${venue}-${kind}`,section,stage,title,detail,target,bp,
      p => metric(p, venue, kind === "silver" || kind === "gold" ? kind : "streak", target))),
    ...checkpoints.map((n,i) => goal(`${venue}-streak-${n}`,section,i < 2 ? "progress" : "long",`${n}-win streak`,
      `Win ${n} battles in a row.`,n,[6,9,14,22][i],p => frontierBestWins(state(p,venue)))),
    ...[[10,4],[25,7],[60,10],[150,16],[300,25]].map(([n,bp],i) =>
      goal(`${venue}-career-${n}`,section,i === 0 ? "quick" : i < 3 ? "progress" : "long",`${n} career wins`,
        `Win ${n} battles across any number of runs here.`,n,bp,p => frontierCareerWins(p,venue))),
  ]),
  ...[[1,2],[5,5],[15,9],[40,15]].map(([n,bp],i) =>
    goal(`factory-swaps-${n}`,"Battle Factory",i === 0 ? "quick" : i < 3 ? "progress" : "long",
      n === 1 ? "First rental swap" : `${n} rental swaps`, n === 1 ? "Swap a rental after a win." : `Swap rentals ${n} times across Factory runs.`, n,bp,
      p => Math.max(state(p,"factory")?.trades || 0, state(p,"factory")?.run?.format==="doubles"?0:state(p,"factory")?.run?.trades || 0))),
  ...[[3,3],[8,7],[12,10],[HALL_TYPES.length,20]].map(([n,bp],i) =>
    goal(`hall-types-${n}`,"Battle Hall",i === 0 ? "quick" : i < 3 ? "progress" : "long",`${n} types defeated`,
      `Beat ${n} different selected types across Hall runs.`,n,bp,p => hallTypeRanks(p).filter(rank => rank > 0).length)),
  ...[[5,7],[HALL_MAX_RANK,18]].map(([n,bp],i) =>
    goal(`hall-rank-${n}`,"Battle Hall",i ? "long" : "progress",`Type rank ${n}`,`Reach rank ${n} in any Hall type.`,n,bp,
      p => Math.max(...hallTypeRanks(p)))),
  ...[
    ["first", "quick", "A Little of Everything", "Win once in all three facilities.", 4],
    ["round", "progress", "Frontier Tour", "Clear a round in all three facilities.", 10],
    ["two-rounds", "progress", "Second Time Around", "Clear two rounds in one streak at each facility.", 12],
    ["silver", "long", "Silver Sweep", "Earn all three Silver Symbols.", 25],
    ["gold", "long", "Frontier Master", "Earn all three Gold Symbols.", 50],
  ].map(([kind,stage,title,detail,bp]) => goal(`frontier-${kind}`,across,stage,title,detail,VENUES.length,bp,
    p => VENUES.filter(([venue, , , round, brainBattles]) => {
      if (kind === "silver" || kind === "gold") {
        const target = at(brainBattles,kind);
        return metric(p,venue,kind,target) >= target;
      }
      return frontierBestWins(state(p,venue)) >= (kind === "first" ? 1 : kind === "round" ? round : round * 2);
    }).length)),
  ...[[30,7],[75,12],[150,18],[350,28],[750,40]].map(([n,bp],i) =>
    goal(`frontier-career-${n}`,across,i === 0 ? "quick" : i < 3 ? "progress" : "long",`${n} Frontier wins`,
      `Win ${n} battles across any Frontier facilities and runs.`,n,bp,totalWins)),
];

const doublesDefs = [
 ...[["tower","Tower","Anabel",BRAIN_BATTLES],["factory","Factory","Thorton",FACTORY_BRAIN_BATTLES],
 ["castle","Castle","Darach",{21:"silver",49:"gold"}],["arcade","Arcade","Dahlia",{21:"silver",49:"gold"}]].flatMap(([venue,label,brain,thresholds])=>[
  goal(`doubles-${venue}-first`,`Battle ${label} · Doubles`,"quick","First Doubles victory","Win one Doubles battle.",1,2,p=>state(p,venue,"doubles")?.best||0),
  goal(`doubles-${venue}-round`,`Battle ${label} · Doubles`,"progress","Doubles round","Win seven Doubles battles in a row.",7,5,p=>state(p,venue,"doubles")?.best||0),
  ...["silver","gold"].map((metal,i)=>goal(`doubles-${venue}-${metal}`,`Battle ${label} · Doubles`,i?"long":"progress",metal==="silver"?"Silver Doubles mark":"Gold Doubles mark",`Defeat ${brain} at ${at(thresholds,metal)} wins.`,at(thresholds,metal),i?25:15,p=>state(p,venue,"doubles")?.symbols?.[metal]?at(thresholds,metal):state(p,venue,"doubles")?.best||0))
 ])
];
const goalDefs = p=>p.frontierDoubles===1||["tower","factory","castle","arcade"].some(f=>state(p,f,"doubles"))?[...defs,...doublesDefs]:defs;
export function frontierGoals(p) {
  const claimed = p.tower?.goalClaims;
  return goalDefs(p).map(({ count, ...goal }) => {
    const progress = Math.min(goal.target, count(p));
    const done = claimed?.[goal.id] === true;
    return { ...goal, progress, claimed: done, ready: !done && progress >= goal.target };
  });
}

export function claimFrontierGoals(p, ids) {
  if (!towerOpen(p)) throw Error("Become Kanto Champion to unlock the Battle Frontier.");
  if (!Array.isArray(ids) || !ids.length || ids.length > goalDefs(p).length || new Set(ids).size !== ids.length)
    throw Error("Choose achievements to claim.");
  const available = new Map(frontierGoals(p).map(goal => [goal.id, goal]));
  const chosen = ids.map(id => available.get(id));
  if (chosen.some(goal => !goal || !(goal.claimed || goal.ready)))
    throw Error("An achievement is not ready to claim.");
  const ready = chosen.filter(goal => !goal.claimed);
  const bp = ready.reduce((total, goal) => total + goal.bp, 0);
  if (bp > 0) {
    const t = towerOf(p);
    t.goalClaims = { ...t.goalClaims, ...Object.fromEntries(ready.map(goal => [goal.id, true])) };
    // Achievement BP is a one-time wallet credit. Never touch daily battle BP.
    t.bp = (t.bp || 0) + bp;
  }
  return bp;
}
