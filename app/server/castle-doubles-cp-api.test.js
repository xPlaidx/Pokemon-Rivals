import test from "node:test";
import assert from "node:assert/strict";
import {pyramidSeasonFixture} from "./test-support/pyramid-season-fixture.js";
import {setup,battleChoice} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {gameDay} from "../shared/reset-clock.js";
import {seasonSeed} from "../shared/frontier-seasons.js";
import {BP_DAILY_CAP} from "../shared/battle-tower.js";

test("authoritative Castle awards 8 singles / 12 doubles, including May featured ranked and BP cap", {timeout:90000},async t=>{
 const now=Date.UTC(2027,4,10,18);
 const f=await pyramidSeasonFixture(fn=>t.after(fn),{now});
 const fixture=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
 for(const [i,format,ranked,cp] of [[0,"singles",false,8],[1,"doubles",false,12],[2,"doubles",true,12]]){
   const p=f.raw(i);
   p.party=fixture.party.map((m,j)=>({...m,id:f.names[i]+"-"+j,heldItem:null}));
   const ids=p.party.slice(0,format==="doubles"?4:3).map(m=>m.id);
   p.teamIds=ids;
   p.tower={bp:22,best:0,symbols:{},run:null,...(i===1?{daily:{day:gameDay(now),bp:BP_DAILY_CAP}}:{})};
   f.write(i,p);
   const init=await f.ok("castle/start",{ids,format,...(ranked?{ranked:true,seasonId:"2027-05"}:{})},i);
   let run=init.player.tower.castle.run;
   assert.equal(run.cp,0);
   assert.equal(Boolean(run.season?.ranked),ranked);
   // Fix ordinary fixture opponent seed to the same successful May seed;
   // never change ranked seed or any authoritative settlement.
   if(!ranked){const saved=f.raw(i);saved.tower.castle.run.seed=seasonSeed({id:"2027-05",day:gameDay(now),ranked:true});f.write(i,saved);}
   let state=await f.ok("castle/next",format==="doubles"?{leads:ids.slice(0,2)}:{lead:ids[0]},i);
   for(let turn=0;turn<100&&!state.battle.ended;turn++){
     state=await f.ok("move",{choice:battleChoice(state.battle)},i);
   }
   assert.equal(state.battle.tower.result.won,true,format+(ranked?" ranked":""));
   assert.equal(state.battle.tower.result.cp,cp);
   assert.equal(state.player.tower.castle.run.cp,cp);
   assert.equal(state.battle.tower.result.bp,i===1?0:1);
   assert.equal(state.player.tower.bp,i===1?22:23);
   if(ranked)assert.equal(state.player.frontierSeasons.records["2027-05"].boards.featured,1);
   const reloaded=await f.ok("me",undefined,i);
   assert.equal(reloaded.tower.castle.run.cp,cp);
   run=reloaded.tower.castle.run;
   const scouted=await f.ok("castle/service",{action:"scout",battle:2,runId:run.id},i);
   assert.equal(scouted.player.tower.castle.run.cp,cp-3);
   assert.equal(scouted.player.tower.castle.run.scouted.length,ids.length);
 }
});
