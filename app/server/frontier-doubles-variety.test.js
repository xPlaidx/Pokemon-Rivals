import test from "node:test";
import assert from "node:assert/strict";
import {TeamValidator,Dex} from "@pkmn/sim";
import {towerOpponent, startTowerRun, rng} from "../shared/battle-tower.js";
import {authoredDoublesTeam, authoredFactoryOpponent, DOUBLES_ROSTER_COUNT, doublesTeamSignature as signature, doublesLeadSignature as lead} from "../shared/frontier-doubles-rosters.js";
import {startExpansionRun,openExpansionBattle,stopArcadeBoard,castleService} from "../shared/frontier-expansion.js";
import {startFactoryRun,pickFactoryTeam,beginFactoryBattle,factoryBattleSetup,settleFrontierResult} from "../shared/frontier-facilities.js";
const now=Date.UTC(2026,11,24,18);
const validator=new TeamValidator("gen4ubers");
const ids=["a","b","c","d"];
const fixture=()=>({name:"QA",party:ids.map((id,i)=>({id,species:["Pikachu","Bulbasaur","Squirtle","Charmander"][i],level:78,moves:["tackle"]})),tickets:10,items:{},money:0,trainerBattles:{rival:{done:["champion"]}}});
const toSet=p=>({rivalsId:p.id,name:p.species,species:p.species,level:p.level,moves:p.moves,item:p.heldItem});
const legal=team=>{
 assert.equal(team.length,4);
 assert.equal(new Set(team.map(m=>m.species)).size,4);
 assert.equal(new Set(team.map(m=>m.item).filter(Boolean)).size,team.filter(m=>m.item).length);
 assert.equal(validator.validateTeam(team.map(m=>({...m,level:100}))),null);
 for(const m of team)assert.ok(Object.values(m.evs).reduce((a,b)=>a+b,0)<=510&&m.level===50);
};
test("42 curated distinct team sets and opening lead pairs; every set passes Gen IV validation",()=>{
 const teams=Array.from({length:DOUBLES_ROSTER_COUNT},(_,i)=>authoredDoublesTeam(()=>i,10));
 assert.equal(teams.length,42); assert.equal(new Set(teams.map(signature)).size,42); assert.equal(new Set(teams.map(lead)).size,42);
 teams.forEach(legal);
 const dex=Dex.mod("gen4");
 const bst=t=>t.reduce((n,m)=>n+Object.values(dex.species.get(m.species).baseStats).reduce((a,b)=>a+b,0),0)/t.length;
 const old=Array.from({length:10},(_,i)=>authoredDoublesTeam(()=>i,10,null,"tower",null,true));
 const mean=a=>a.reduce((n,t)=>n+bst(t),0)/a.length;
 assert.ok(Math.abs(mean(old)-mean(teams))/mean(old)<.08);
 console.log({species:new Set(teams.flat().map(m=>m.species)).size,oldMeanBST:mean(old),newMeanBST:mean(teams)});
});
test("Tower deck covers 42 slots per cycle, no repeated ordinary team or lead per round, fixed brains and legacy save preserved",()=>{
 const opening=new Set();
 for(let seed=0;seed<100;seed++){
  const p=fixture(),run=startTowerRun(p,ids,seed,now,{},"doubles");
  assert.equal(run.doublesRosterVersion,2);
  const restored=JSON.parse(JSON.stringify(run));opening.add(signature(towerOpponent(run,1).team));
  for(let cycle=0;cycle<3;cycle++){
   const seen=new Set(), leads=new Set();
   for(let i=1;i<=42;i++){
    const floor=cycle*42+i;
    const a=towerOpponent(run,floor); assert.deepEqual(a,towerOpponent(restored,floor));
    if(floor===35||floor===70)continue;
    assert.ok(!seen.has(signature(a.team))); seen.add(signature(a.team));
    assert.ok(!leads.has(lead(a.team))); leads.add(lead(a.team));
   }
  }
  for(const boss of [35,70]){
   const fixed=towerOpponent(run,boss),old=towerOpponent({...run,doublesRosterVersion:undefined},boss);
   assert.deepEqual(fixed,old);
  }
 }
 assert.ok(opening.size>=35);
 const legacy={id:"existing",seed:3,format:"doubles"};
 const oldTeams=Array.from({length:10},(_,i)=>signature(authoredDoublesTeam(()=>i,1,null,"tower",null,true)));
 for(let floor=1;floor<35;floor++)assert.ok(oldTeams.includes(signature(towerOpponent(legacy,floor).team)));
});
test("Castle and Arcade new runs have no exact roster repetition within any seven-battle round; scout matches encounter",()=>{
 for(const facility of ["castle","arcade"])for(let seed=0;seed<10;seed++){
  const p=fixture(),run=startExpansionRun(p,facility,ids,seed,toSet,now,{},"doubles");
  assert.equal(run.doublesRosterVersion,2);
  let seen=new Set();
  for(let floor=1;floor<=84;floor++){
   run.wins=floor-1;run.phase=facility==="arcade"?"board":"ready";run.scouted=null;
   if(facility==="arcade")stopArcadeBoard(p,0,floor,run.id);
   else {run.cp=99;castleService(p,"scout",null,floor,run.id,toSet);}
   const next=openExpansionBattle(p,facility,{toSet}).next;
   if(facility==="castle")assert.deepEqual(run.scouted,next.team.map(m=>m.species));
   assert.ok(!seen.has(signature(next.team)),facility+" "+floor);
   seen.add(signature(next.team));
   if(floor%7===0)seen=new Set();
  }
 }
});
test("Factory uses fresh legal teams, respects rental exclusions, and saves recent choices across reconnects",()=>{
 for(let seed=0;seed<30;seed++){
  const p=fixture();let run=startFactoryRun(p,seed,now,"doubles");
  pickFactoryTeam(p,[0,1,2,3]);
  let seen=new Set();
  for(let floor=1;floor<=56;floor++){
   run=beginFactoryBattle(p);
   const next=factoryBattleSetup(run).next.team;
   assert.ok(!seen.has(signature(next)),seed+" "+floor);seen.add(signature(next));
   legal(next);
   const excluded=(floor===1?run.rentals:[...run.team,...(run.prev||[])]).map(m=>m.authored.species);
   assert.ok(next.every(m=>!excluded.includes(m.species)));
   const saved=JSON.stringify(run.opp);
   assert.equal(JSON.stringify(beginFactoryBattle(p).opp),saved);
   const e={kind:"tower",facility:"factory",battle:{ended:true,p2:{pokemon:next.map(()=>({fainted:true}))}}};
   assert.equal(settleFrontierResult(p,e,now),true);
   if(floor%7===0){assert.deepEqual(run.doublesRecent,[]);seen=new Set();}
   else assert.ok(run.doublesRecent.includes(signature(next)));
   p.tower.factory.run=JSON.parse(JSON.stringify(run));
  }
 }
});
