import test from "node:test";
import assert from "node:assert/strict";
import {Battle,Dex} from "@pkmn/sim";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {chooseIdleBall,validateIdleSpecialBalls,idleSpecialBallIds} from "../shared/idle-balls.js";
import {ballMultiplier,SPECIAL_BALLS} from "../shared/balls.js";
import {startIdle,idleEncounterTimes,idleView,settleIdle,acknowledgeIdle} from "../shared/idle.js";
import {martPurchaseRoom} from "../shared/mart.js";
import {grantRewards} from "../shared/rewards.js";
import {idleBallReservation} from "../shared/idle-sessions.js";
import {normalizeIdleDefaults,prepareIdleDefaults} from "../src/idle-defaults.js";
const T=Date.parse("2026-12-20T18:00:00Z"),engine={Battle,dex:Dex.mod("gen4")};
function player(){
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"],balls:30,great:20,ultra:10,tickets:10,items:{quickball:50,levelball:40,duskball:30,friendball:30,luxuryball:30,escaperope:3},oak:{projects:{parallelidle:10000,ultra:1000}},idleSpecialBallsVersion:1});
 p.party[0].species="Mewtwo";p.party[0].level=50;p.party[0].moveIds=["falseswipe"];
 return p;
}
const req=(id,specialBalls,extra={})=>({region:"forest",method:"land",team:[id],parallel:true,balls:0,great:0,ultra:0,specialBalls,...extra});
test("all seventeen specialty types are valid; forged type, Master Ball, negative and overstock reject atomically",()=>{
 assert.equal(idleSpecialBallIds.length,17);
 const p=player();
 for(const id of idleSpecialBallIds)p.items[id]=5;
 assert.deepEqual(Object.keys(validateIdleSpecialBalls(p,Object.fromEntries(idleSpecialBallIds.map(id=>[id,1])))),Object.keys(SPECIAL_BALLS));
 const snapshot=structuredClone(p);
 assert.throws(()=>startIdle(p,req("qa-0",{quickball:1,levelball:1,duskball:1},{balls:1}),T,"four-types",1,engine.dex),/at most three/);assert.deepEqual(p,snapshot);
 for(const input of [{master:1},{bogus:1},{quickball:-1},{quickball:6},{quickball:1.5},["quickball"],null]){
  const before=structuredClone(p);
  assert.throws(()=>startIdle(p,req("qa-0",input),T,"bad",1,engine.dex),/specialty ball/);
  assert.deepEqual(p,before);
 }
});
test("deterministic choice applies regular specialty context, reserves Quick Ball for opening only",()=>{
 const enemy={hp:50,maxhp:100,status:""}, base={species:"Dratini",level:30,leadLevel:100,turns:2};
 assert.equal(chooseIdleBall({quickball:3,levelball:3},base,enemy,false,{opening:true}),"quickball");
 assert.equal(chooseIdleBall({quickball:3},base,enemy,false),null);
 for(const [id,context] of [
  ["levelball",{...base,leadLevel:100}],
  ["repeatball",{...base,caughtBefore:true}],
  ["duskball",{...base,dark:true}],
  ["timerball",{...base,turns:30}],
  ["diveball",{...base,method:"surf"}],
  ["lureball",{...base,method:"good-rod"}],
  ["netball",{...base,species:"Feebas"}],
  ["nestball",{...base,level:5}],
  ["fastball",{...base,species:"Scyther"}],
  ["loveball",{...base,leadSpecies:"Dratini",leadGender:"M",wildGender:"F"}],
  ["moonball",{...base,species:"Clefairy"}],
  ["heavyball",{...base,species:"Lugia"}],
 ]){
  assert.equal(chooseIdleBall({basic:2,[id]:2},context,enemy,false),id,id);
 }
 assert.equal(chooseIdleBall({basic:2,duskball:2},{...base,dark:false},enemy,false),"basic");
 assert.equal(ballMultiplier("quickball",{turns:0}),40);
});
test("Quick Ball thrown once in first encounter even against a team that could one-shot the wild Pokémon; leftovers return",()=>{
 const p=player();p.party[0].moveIds=["psychic"];
 const s=startIdle(p,req("qa-0",{quickball:5}),T,"quick-session",42,engine.dex);
 assert.equal(p.items.quickball,45);
 const at=idleEncounterTimes(s)[0];
 const view=idleView(p,engine,at);
 assert.equal(view.specialBallsRemaining.quickball,4);
 assert.equal(view.ballsRemaining,4);
 assert.equal(p.items.quickball,45);assert.equal(p.idleSummary,undefined);
 settleIdle(p,engine,at,"Recalled",s.id);
 assert.equal(p.idleSummary.specialBallsSpent.quickball,1);
 assert.equal(p.items.quickball,49);assert.equal(p.idleSummary.specialBallsRemaining.quickball,4);
 assert.equal(p.itemUsage.quickball,1);
});
test("Friend Ball and Luxury Ball catches record their real ball; Friend Ball starts at 200 friendship",()=>{
 for(const id of ["friendball","luxuryball","healball"]){
  let caught;
  for(let seed=1;seed<40&&!caught;seed++){
   const p=player();p.items[id]=15;p.party[0].moveIds=["falseswipe"];
   const s=startIdle(p,req("qa-0",{[id]:15}),T,"catch-"+id+"-"+seed,seed,engine.dex);
   const at=idleEncounterTimes(s)[0];
   settleIdle(p,engine,at,"Recalled",s.id);
   assert.ok((p.idleSummary.specialBallsSpent[id]||0)<=3);
   if(p.idleSummary.catches.length)caught=p.party.find(c=>c.id===p.idleSummary.catches[0].id);
  }
  assert.ok(caught,id);assert.equal(caught.ball,id);
  if(id==="friendball") assert.equal(caught.friendship,200);
  if(id==="healball") assert.equal(caught.cond,undefined);
 }
});
test("two trips reserve stock independently; return untouched balls, and purchases/rewards respect all packed amounts",()=>{
 const p=player();p.items.quickball=999;
 const a=startIdle(p,req("qa-0",{quickball:100}),T,"a",1,engine.dex);
 const b=startIdle(p,req("qa-1",{quickball:200}),T,"b",2,engine.dex);
 assert.equal(p.items.quickball,699);assert.equal(idleBallReservation(p,"quickball"),300);assert.equal(martPurchaseRoom(p,"quickball"),0);
 grantRewards(p,{items:{quickball:50}});assert.equal(p.items.quickball,699);
 settleIdle(p,engine,T,"Recalled",b.id);assert.equal(p.items.quickball,899);
 assert.equal(idleBallReservation(p,"quickball"),100);
 acknowledgeIdle(p,b.id);settleIdle(p,engine,T,"Recalled",a.id);
 assert.equal(p.items.quickball,999);assert.equal(idleBallReservation(p,"quickball"),0);
});
test("saved specialty preferences are stock-limited on each trip, not overwritten, and can't silently use Master Balls",()=>{
 const p=player(),prefs=normalizeIdleDefaults({preferredBalls:true,balls:0,specialBalls:{quickball:100,levelball:12,master:5,madeup:100}});
 assert.deepEqual(prefs.specialBalls,{quickball:100,levelball:12});
 assert.deepEqual(prepareIdleDefaults(p,prefs).specialBalls,{quickball:50,levelball:12});
 p.items.quickball=0;
 assert.deepEqual(prepareIdleDefaults(p,prefs).specialBalls,{levelball:12});
 assert.equal(prefs.specialBalls.quickball,100);
 assert.equal(prepareIdleDefaults({...p,idleSpecialBallsVersion:undefined},prefs).specialBalls,undefined);
});
