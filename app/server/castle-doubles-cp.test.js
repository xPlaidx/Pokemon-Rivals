import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {rng} from "../shared/battle-tower.js";
import {authoredDoublesTeam} from "../shared/frontier-doubles-rosters.js";
import {startExpansionRun,openExpansionBattle,castleService,CASTLE_PRICES} from "../shared/frontier-expansion.js";
import {settleFrontierResult} from "../shared/frontier-facilities.js";
import {useBasePP} from "../shared/battle.js";
const now=Date.UTC(2026,11,31,18);
const pFixture=()=>({name:"CastleQA",simulated:true,party:authoredDoublesTeam(rng(123),10).map((m,i)=>({...m,id:"m"+i,rivalsId:"m"+i})),items:{},tickets:10,money:0});
const toSet=m=>m;
function finish(p,run,{won=true}={}){
 const setup=openExpansionBattle(p,"castle",{toSet});
 const b=new Battle({formatid:"gen4doublescustomgame"});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:setup.opponentName,team:setup.next.team});
 useBasePP(b);setup.init(b);
 try{
  const [a,c]=b.p1.pokemon;
  a.hp=Math.max(1,a.hp-20);
  a.deductPP(a.baseMoveSlots[0].id,1);
  c.hp=0;c.fainted=true;c.status="fnt";
  b.ended=true;
  for(const m of (won?b.p2:b.p1).pokemon)m.fainted=true;
  const e={kind:"tower",facility:"castle",battle:b};
  assert.equal(settleFrontierResult(p,e,now),true);
  assert.equal(settleFrontierResult(p,e,now),false);
  return e.result.tower;
 }finally{b.destroy();}
}
test("Doubles 12 CP buys two heals, including revival, while PP is still depleted",()=>{
 const p=pFixture(),run=startExpansionRun(p,"castle",p.party.map(m=>m.id),123,toSet,now,{},"doubles");
 assert.equal(finish(p,run).cp,12);assert.equal(run.cp,12);
 assert.deepEqual(CASTLE_PRICES,{heal:6,pp:4,scout:3,borrow:4});
 castleService(p,"heal","m0",2,run.id,toSet);assert.equal(run.cp,6);
 castleService(p,"heal","m1",2,run.id,toSet);assert.equal(run.cp,0);
 assert.equal(run.team[1].state.hp,run.team[1].state.maxhp);
 assert.equal(run.team[1].state.status,"");
 assert.ok(Object.keys(run.team[0].state.pp).length>0);
 assert.throws(()=>castleService(p,"pp","m0",2,run.id,toSet),/Not enough Castle Points/);
});
for(const wins of [6,20,48])test(`Doubles keeps the accrued balance and gives 12 CP at victory ${wins+1}, including rounds and prints`,()=>{
 const p=pFixture(),run=startExpansionRun(p,"castle",p.party.map(m=>m.id),123,toSet,now,{},"doubles");
 run.cp=117;run.wins=wins;
 // An old stored run is not backfilled; only new wins add the new award.
 assert.equal(run.cp,117);
 const out=finish(p,run);
 assert.equal(out.cp,12);assert.equal(run.cp,129);
 assert.equal(out.roundDone,true);
 if(wins===20)assert.equal(out.symbol,"silver");
 if(wins===48)assert.equal(out.symbol,"gold");
});
test("Doubles loss earns no CP and ends run",()=>{
 const p=pFixture(),run=startExpansionRun(p,"castle",p.party.map(m=>m.id),123,toSet,now,{},"doubles");
 run.cp=8;const out=finish(p,run,{won:false});
 assert.equal(out.lost,true);assert.equal(out.cp,undefined);assert.equal(p.tower.castle.run,null);
});
