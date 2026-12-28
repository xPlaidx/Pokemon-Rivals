import test from "node:test";
import assert from "node:assert/strict";
import { frontierGoals, claimFrontierGoals } from "../shared/frontier-goals.js";
import { grantBattlePoints, bpLeftToday, BP_DAILY_CAP } from "../shared/battle-tower.js";
import { settleFrontierResult, leaveFrontier } from "../shared/frontier-facilities.js";
import { frontierCareerWins } from "../shared/frontier-records.js";
import { gameDay } from "../shared/reset-clock.js";
const now = Date.UTC(2026, 11, 13, 19);
const trainer = () => ({trainerBattles:{rival:{done:["champion"]}}, tower:{
  bp:30, best:7,
  factory:{best:7}, hall:{best:10},
  daily:{day:gameDay(now),bp:BP_DAILY_CAP},
}});
const roundIds = ["tower-round","factory-round","hall-round","frontier-round"];

test("old Frontier records qualify in all facilities; current streaks and symbols are recognized", () => {
  const p = trainer();
  const goals = frontierGoals(p);
  assert.equal(goals.length, 62);
  assert.equal(new Set(goals.map(g => g.id)).size, 62);
  assert.deepEqual(Object.fromEntries(["quick","progress","long"].map(stage => [stage, goals.filter(g => g.stage === stage).length])), {quick:16, progress:24, long:22});
  assert.ok(roundIds.every(id => goals.find(g => g.id === id).ready));
  assert.ok(goals.find(g => g.id === "frontier-first").ready);
  assert.ok(!goals.find(g => g.id === "frontier-career-750").ready);
  p.tower.hall = { best:9, run:{wins:10} };
  assert.equal(frontierGoals(p).find(g => g.id === "hall-round").ready,true);
  p.tower.factory.symbols = {gold:true};
  assert.equal(frontierGoals(p).find(g => g.id === "factory-silver").ready,true);
  assert.equal(frontierGoals(p).find(g => g.id === "frontier-gold").progress,1);
});
test("claims are one-time wallet credits and are never counted toward the battle BP cap", () => {
  const p = trainer();
  const before = structuredClone(p.tower.daily);
  assert.equal(bpLeftToday(p,now),0);
  assert.equal(claimFrontierGoals(p,roundIds),25);
  assert.deepEqual(p.tower.daily,before);
  assert.equal(p.tower.bp,55);
  assert.equal(grantBattlePoints(p,5,now),0);
  assert.equal(bpLeftToday(p,now),0);
  assert.equal(claimFrontierGoals(p,roundIds),0);
  assert.equal(p.tower.bp,55);
  assert.equal(bpLeftToday(p,now + 86_400_000),BP_DAILY_CAP);
  assert.equal(frontierGoals(p).filter(g => g.claimed).length,4);
  // A claim made below the cap must also leave the full remaining allowance.
  const other = trainer();
  other.tower.daily.bp = BP_DAILY_CAP - 4;
  assert.equal(claimFrontierGoals(other,["tower-round"]),5);
  assert.equal(bpLeftToday(other,now),4);
  assert.equal(grantBattlePoints(other,10,now),4);
});
test("claim checks ownership, IDs and readiness before changing any BP", () => {
  const p = trainer();
  const before = structuredClone(p);
  assert.throws(() => claimFrontierGoals(p,["tower-round","hall-gold"]), /not ready/);
  assert.throws(() => claimFrontierGoals(p,["tower-round","tower-round"]), /Choose/);
  assert.throws(() => claimFrontierGoals(p,["__proto__"]), /not ready/);
  assert.throws(() => claimFrontierGoals({tower:p.tower},["tower-round"]), /Kanto Champion/);
  assert.deepEqual(p,before);
});

test("lifetime wins and Hall type goals advance while capped and survive retiring a run", () => {
  const p = trainer();
  p.quests = {extra:{life:{towerWins:30}}};
  const beat = facility => {
    const e = {kind:"tower",facility,battle:{ended:true,p2:{pokemon:[{fainted:true}]}}};
    assert.ok(settleFrontierResult(p,e,now));
    assert.equal(settleFrontierResult(p,e,now),false);
  };
  p.tower.run = {wins:0,team:[]};
  beat("tower");
  leaveFrontier(p,"tower",now);
  assert.equal(frontierCareerWins(p,"tower"),31);
  p.tower.factory.run = {wins:0,opp:{trainer:0,mons:[]}};
  beat("factory");
  leaveFrontier(p,"factory",now);
  assert.equal(frontierCareerWins(p,"factory"),8);
  for (const [type, rank] of [["Water",4],["Fire",0],["Grass",0]]) {
    p.tower.hall.run = {wins:0,ranks:{[type]:rank},cur:{type,mon:{set:1}}};
    beat("hall");
    leaveFrontier(p,"hall",now);
  }
  assert.equal(frontierCareerWins(p,"hall"),13);
  assert.ok(frontierGoals(p).find(g => g.id === "hall-types-3").ready);
  assert.ok(frontierGoals(p).find(g => g.id === "hall-rank-5").ready);
  assert.equal(frontierGoals(p).find(g => g.id === "frontier-career-75").progress,52);
  assert.equal(bpLeftToday(p,now),0);
  assert.equal(p.tower.bp,30);
});
