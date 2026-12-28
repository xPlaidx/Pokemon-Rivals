import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {AI,planDoublesTurn,trainerAiFlags} from "../shared/trainer-ai.js";
import {authoredDoublesTeam} from "../shared/frontier-doubles-rosters.js";
import {towerBattleSetup, rng, towerOpponent} from "../shared/battle-tower.js";
import {startExpansionRun,openExpansionBattle,stopArcadeBoard,ARCADE_TILES} from "../shared/frontier-expansion.js";
import {startFactoryRun,pickFactoryTeam,beginFactoryBattle,factoryBattleSetup,frontierBattleSet,settleFrontierResult,swapFactoryMon} from "../shared/frontier-facilities.js";
const now=Date.UTC(2026,11,28,18);
const fixture=()=>({name:"QA",simulated:true,party:authoredDoublesTeam(rng(123),10).map((m,i)=>({...m,id:"m"+i,rivalsId:"m"+i})),items:{},tickets:10,money:0});
const toSet=m=>m;
const full=trainerAiFlags({kind:"champion"})|AI.TOWER_MATCHUP|AI.DOUBLES_PARTNER;
const protectedItems=/^(Life Orb|Focus Sash|Choice Band|Choice Specs|Choice Scarf|Expert Belt)$/;
const sum=x=>Object.values(x).reduce((a,b)=>a+b,0);
test("Castle and Arcade balance generated Doubles at their actual floors, with Gold and mechanics preserved",()=>{
 for(const facility of ["castle","arcade"])for(const floor of [1,8,15,21,22,28,29,35,49,70]){
  const p=fixture(),ids=p.party.map(m=>m.id);
  const run=startExpansionRun(p,facility,ids,123,toSet,now,{},"doubles");
  run.wins=floor-1;run.phase=facility==="castle"?"ready":"board";
  if(facility==="arcade")stopArcadeBoard(p,1,floor,run.id);
  const before=structuredClone(run.sets);
  const s=openExpansionBattle(p,facility,{toSet});
  assert.equal(s.next.battle,floor);assert.deepEqual(s.playerTeam,before);
  assert.deepEqual(run.sets,before);
  if(floor<=28)assert.ok(s.next.team.every(m=>!protectedItems.test(m.item)));
  if(floor===21){assert.ok(s.ai&AI.DOUBLES_LEARNING);assert.ok(s.next.team.every(m=>sum(m.evs)<=178&&Math.max(...Object.values(m.ivs))<=15));}
  if(floor===49){assert.equal(s.ai,full);assert.ok(s.next.team.every(m=>sum(m.evs)>=500));}
  if(facility==="arcade")assert.equal(s.condition,ARCADE_TILES[1]);
 }
});
test("Factory keeps actual rental and swap copies intact and phases enemy AI only",()=>{
 const p=fixture(),run=startFactoryRun(p,123,now,"doubles");
 pickFactoryTeam(p,[0,1,2,3]);
 for(let floor=1;floor<=49;floor++){
  beginFactoryBattle(p);const before=structuredClone(run),s=factoryBattleSetup(run);
  assert.deepEqual(run,before);
  assert.deepEqual(s.playerTeam,run.team.map((m,i)=>frontierBattleSet("factory",m,50,"rental"+i)));
  assert.deepEqual(s.next.team,run.opp.mons.map((m,i)=>frontierBattleSet("factory",m,50,"foe"+i)));
  assert.equal(!!(s.ai&AI.DOUBLES_LEARNING),floor<=28);
  assert.equal(!!(s.ai&AI.CHECK_VIABILITY),floor>=29);
  settleFrontierResult(p,{kind:"tower",facility:"factory",battle:{ended:true,p2:{pokemon:run.opp.mons.map(()=>({fainted:true}))}}},now);
  if(floor===1){
   const old=structuredClone(run.prev);
   const take=run.prev.findIndex(m=>run.team.slice(1).every(x=>x.authored.item!==m.authored.item));
   assert.ok(take>=0);swapFactoryMon(p,0,take);assert.deepEqual(run.team[0],old[take]);
  }
 }
});
test("the same competition AI is unchanged outside the explicitly rebalanced Doubles flags",()=>{
 const p=fixture(),run={id:"qa",seed:123,wins:0,team:p.party.slice(0,3).map(m=>({id:m.id}))};
 assert.deepEqual(towerBattleSetup(p,run,toSet).next.team,towerOpponent(run,1).team);
 assert.equal(towerBattleSetup(p,run,toSet).ai,trainerAiFlags({kind:"elite"})|AI.TOWER_MATCHUP);
 const b=new Battle({formatid:"gen4doublescustomgame"});
 try{
  b.setPlayer("p1",{name:"Player",team:authoredDoublesTeam(rng(10),10)});
  b.setPlayer("p2",{name:"Opponent",team:authoredDoublesTeam(rng(20),1)});
  for(const flag of [AI.DOUBLES_PARTNER,AI.DOUBLES_PARTNER|AI.DOUBLES_LEARNING]){
   const s=planDoublesTurn(b,flag,()=>0);
   assert.equal(s.choice.split(",").length,2);
   assert.equal(b.choose("p2",s.choice),true);b.p2.clearChoice();
  }
 }finally{b.destroy();}
});
