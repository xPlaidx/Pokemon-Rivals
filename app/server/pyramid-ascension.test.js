import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,pyramidAccess} from "../shared/battle-pyramid.js";
import {pyramidTrioKey,pyramidTrioAscension,pyramidFloorBP,pyramidAscensionPotential,pyramidAscensionEV,pyramidAscensionLevelBonus,MAX_PYRAMID_ASCENSION} from "../shared/pyramid-ascension.js";
import {grantBattlePoints,bpLeftToday} from "../shared/battle-tower.js";
import {gameDay} from "../shared/reset-clock.js";
import {recordPyramidSeasonProgress} from "../shared/pyramid-seasons.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const now=Date.UTC(2027,0,4,18);
const names=["Charmander","Squirtle","Bulbasaur"];
const key=pyramidTrioKey(names);
const profile=()=>({name:"AscensionQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},pyramid:{best:0,bestAct:0,champions:[],symbols:{},run:null,collection:{Machop:{}}}},tickets:10,party:[],teamIds:[],items:{},builds:[]});
const body=(rank,team=names)=>({collectionSpecies:team,rewardDraft:1,expeditionVersion:1,ascensionVersion:1,ascension:rank});
const act=(p,r,action,extra={},at=now)=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra},at);
function start(p,rank,at=now,team=names,seed=31){
 const r=startPyramid(p,body(rank,team),seed,at);
 act(p,r,"boon",{boonId:r.boonOffers[0].id},at);
 return r;
}
function win(p,r,node,at=now){
 const setup=pyramidBattleSetup(p,r,node.id,undefined,at);
 if(!setup)return null;
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.fainted=true;m.hp=0;}b.win("p1");
 const e={battle:b};assert.equal(settlePyramidBattle(p,e,at),true);assert.equal(settlePyramidBattle(p,e,at),false);b.destroy();
 return setup;
}
function clear(p,r,count=30,at=now){
 for(let floor=r.floor;floor<=count;floor++){
  if(r.phase==="boon")act(p,r,"boon",{boonId:r.boonOffers[0].id},at);
  const path=r.nodes.find(n=>["trainer","elite","champion","wild"].includes(n.kind))||r.nodes[0];
  win(p,r,path,at);
  if(r.reward.catch)act(p,r,"skipCatch",{},at);
  if(r.reward.draftOffers?.length)act(p,r,"skipDraft",{},at);
  for(const offer of [...(r.reward.evolutionMoveOffers||[])])act(p,r,"skipEvolutionMove",{offerId:offer.id,targetId:offer.targetId},at);
  if(floor<count)act(p,r,"descend",{},at);
 }
}
test("per-trio unlock from real 30-floor settlement, order independent, never skips a tier, repeat summit unlocks without BP",()=>{
 const p=profile();
 for(const rank of [-1,1,11,1.5,"1",null]){const before=structuredClone(p);assert.throws(()=>startPyramid(p,body(rank),31,now),/ascension/i);assert.deepEqual(p,before,"invalid rank cannot spend ticket or mutate save");}
 let r=start(p,0);clear(p,r);assert.equal(r.cleared,30);
 const last=act(p,r,"descend");assert.deepEqual(last.ascensionUnlock,{cleared:0,next:1});
 assert.equal(p.tower.bp,120);assert.equal(p.tower.pyramid.ascensions[key],0);assert.equal(pyramidTrioAscension(p.tower.pyramid.ascensions,[...names].reverse()).unlocked,1);
 assert.equal(pyramidTrioAscension(p.tower.pyramid.ascensions,["Charmander","Squirtle","Machop"]).unlocked,0);
 assert.throws(()=>act(p,r,"descend"),/no longer active/);assert.equal(p.tower.bp,120);
 assert.throws(()=>startPyramid(p,body(2),31,now),/previous ascension/);
 // Same-day repeat progresses difficulty, never pays BP.
 r=start(p,1,now,[...names].reverse());assert.equal(r.rewardEligible,false);clear(p,r);
 const next=act(p,r,"descend");assert.deepEqual(next.ascensionUnlock,{cleared:1,next:2});
 assert.equal(next.bankedBP,0);assert.equal(next.summitBonusBP,undefined);assert.equal(p.tower.bp,120);
 const copy=JSON.parse(JSON.stringify(p));assert.equal(pyramidTrioAscension(copy.tower.pyramid.ascensions,names).unlocked,2);
 r=start(copy,0,now);act(copy,r,"abandon");assert.equal(copy.tower.pyramid.ascensions[key],1);
});
test("exact ranked potential per floor, shared daily cap and later extraction; rank does not reuse A0 leaderboard",()=>{
 for(let rank=0;rank<=MAX_PYRAMID_ASCENSION;rank++)assert.equal(Array.from({length:30},(_,i)=>pyramidFloorBP(i+1,rank)).reduce((a,b)=>a+b,0),120+12*rank);
 const p=profile();p.tower.pyramid.ascensions={[key]:9};p.tower.bp=20;
 assert.equal(grantBattlePoints(p,110,now),110);
 const r=start(p,10);clear(p,r,3);
 assert.equal(r.reward.floorAward.bpEarned,4);assert.equal(r.bankedBP,10);assert.equal(r.pendingSecuredBP,10);assert.equal(r.cappedBP,2);
 assert.equal(p.tower.bp,130);assert.equal(bpLeftToday(p,now),0);assert.equal(grantBattlePoints(p,10,now),0);
 assert.equal(recordPyramidSeasonProgress(p,r,{combat:true},now),false);assert.equal(p.frontierSeasons,undefined);
 const last=act(p,r,"extract");assert.equal(last.bankedBP,10);assert.equal(p.tower.bp,140);
 assert.equal(last.ascensionUnlock,undefined);assert.equal(last.summitBonusBP,undefined);assert.equal(p.tower.pyramid.ascensions[key],9);
});
test("higher ascensions preserve deterministic species/route and strengthen only trainers; legacy active runs remain A0",()=>{
 const a=profile(),b=profile();b.tower.pyramid.ascensions={[key]:9};
 const ar=start(a,0),br=start(b,10);
 const summarize=r=>r.map.nodes.map(({floor,kind,column,nextIds})=>({floor,kind,column,nextIds}));
 assert.deepEqual(summarize(ar),summarize(br));
 function node(r,kind){const n=r.nodes.find(n=>n.kind===kind);assert.ok(n);return n;}
 // The map above is compared unchanged. Commit a controlled trainer room
 // with the same saved seed and position for both variants.
 const trainer={id:"1-1-lane-1",floor:1,room:1,column:1,kind:"trainer",nextIds:[]};
 for(const run of [ar,br]){run.nodes=[trainer];run.map.current=[trainer.id];run.map.visited=[];}
 const other=trainer;
 const x=pyramidBattleSetup(a,ar,trainer.id,undefined,now),y=pyramidBattleSetup(b,br,other.id,undefined,now);
 assert.deepEqual(x.foes.map(m=>m.species),y.foes.map(m=>m.species));
 for(let i=0;i<x.foes.length;i++){
  assert.equal(y.foes[i].level,x.foes[i].level+pyramidAscensionLevelBonus(10,1));
  assert.equal(Object.values(y.opponentTeam[i].evs).reduce((a,b)=>a+b,0),480);
  assert.equal(y.opponentTeam[i].evs.hp,pyramidAscensionEV(10));
  assert.deepEqual(y.playerTeam[i].evs,x.playerTeam[i].evs);
 }
 const wildA=profile(),wildB=profile();wildB.tower.pyramid.ascensions={[key]:9};
 const war=start(wildA,0),wbr=start(wildB,10);
 const wild={id:"1-1-lane-2",floor:1,room:1,column:2,kind:"wild",nextIds:[]};
 for(const run of [war,wbr]){run.nodes=[wild];run.map.current=[wild.id];run.map.visited=[];}
 const wa=pyramidBattleSetup(wildA,war,wild.id,undefined,now),wb=pyramidBattleSetup(wildB,wbr,wild.id,undefined,now);
 assert.deepEqual(wa.opponentTeam.map(({rivalsId,...s})=>s),wb.opponentTeam.map(({rivalsId,...s})=>s));
 const old=profile(),r=start(old,0);delete r.ascensionVersion;delete r.ascension;delete r.startingFamilies;
 const saved=JSON.parse(JSON.stringify(old)),restored=saved.tower.pyramid.run;
 clear(saved,restored);const last=act(saved,restored,"descend");
 assert.equal(last.ascension,0);assert.equal(last.ascensionUnlock.next,1);assert.equal(saved.tower.bp,120);
 const p=profile();const legacy=startPyramid(p,{collectionSpecies:names,rewardDraft:1,expeditionVersion:1},31,now);
 assert.equal(legacy.ascension,0);
});

test("eligible A10 summit grants separate 50 BP exactly once, including midnight and a concurrent capped wallet",()=>{
 const p=profile();p.tower.pyramid.ascensions={[key]:9};p.tower.bp=40;
 assert.equal(grantBattlePoints(p,25,now),25);
 const r=start(p,10);clear(p,r);
 assert.equal(r.bankedBP,95);assert.equal(r.pendingSecuredBP,95);assert.equal(r.cappedBP,145);assert.equal(p.tower.bp,65);assert.equal(bpLeftToday(p,now),0);
 const saved=JSON.parse(JSON.stringify(p)),run=saved.tower.pyramid.run,tomorrow=now+86400000;
 assert.equal(grantBattlePoints(saved,120,tomorrow),120);const before=saved.tower.bp;
 const last=act(saved,run,"descend",{},tomorrow);
 assert.equal(last.summitBonusBP,50);assert.equal(last.bankedBP,95);
 assert.deepEqual(last.bpTransfer,{amount:145,before,after:before+145});assert.equal(saved.tower.bp,before+145);
 assert.equal(bpLeftToday(saved,tomorrow),0);assert.equal(saved.tower.pyramid.ascensions[key],10);assert.deepEqual(last.ascensionUnlock,{cleared:10,next:null});
 assert.throws(()=>act(saved,run,"descend",{},tomorrow),/no longer active/);assert.equal(saved.tower.bp,before+145);
 // A successful A10 repeat summit on the already consumed entry date
 // cannot pay a bonus or increase the ascension limit.
 const repeat=start(saved,10,now);assert.equal(repeat.rewardEligible,false);clear(saved,repeat,30,now);
 const repeatLast=act(saved,repeat,"descend",{},now);assert.equal(repeatLast.summitBonusBP,undefined);assert.equal(saved.tower.bp,before+145);assert.equal(repeatLast.ascensionUnlock,undefined);
});
test("claiming the summit bonus requires finishing the eligible summit, never abandoning or losing",()=>{
 for(const reason of ["abandon","defeat"]){
  const p=profile();p.tower.pyramid.ascensions={[key]:2};
  const r=start(p,3);clear(p,r,3);const secure=r.bankedBP;
  if(reason==="abandon")act(p,r,"abandon");
  else {
   act(p,r,"descend");
   const node=r.nodes.find(n=>["trainer","elite","wild"].includes(n.kind))||r.nodes[0];
   // If this seed reaches only safe rooms, test the defeat of a committed trainer.
   const trainer={id:"4-1-lane-9",floor:4,room:1,column:9,kind:"trainer",nextIds:[]};
   r.nodes=[trainer];r.map.current=[trainer.id];const setup=pyramidBattleSetup(p,r,trainer.id,undefined,now);
   const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
   b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
   for(const m of b.p1.pokemon){m.fainted=true;m.hp=0;}b.win("p2");assert.equal(settlePyramidBattle(p,{battle:b},now),true);b.destroy();
  }
  assert.equal(p.tower.pyramid.lastRun.summitBonusBP,undefined);assert.equal(p.tower.bp,secure);
 }
});

test("authenticated start rejects forged ascensions, old client retains A0, no ticket charge on invalid requests", {timeout:60000},async t=>{
 const {ok,call}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{},pyramid:{ascensions:i?{}:{[key]:1}}};p.tickets=3;}});
 const initial=await ok("me",undefined,0);assert.equal(initial.tower.pyramid.ascensionVersion,1);
 const invalid=await call("pyramid/start",body(3),0);assert.equal(invalid.status,400);assert.match(invalid.data.error,/previous ascension/);
 assert.equal((await ok("me",undefined,0)).tickets,initial.tickets);
 const begun=await ok("pyramid/start",body(2,[...names].reverse()),0);
 const r=begun.player.tower.pyramid.run;assert.equal(r.ascension,2);assert.equal(r.rewardEligible,true);
 assert.equal(begun.player.tickets,initial.tickets-1);assert.equal(r.startingFamilies.join("|"),key);
 const retry=await call("pyramid/start",body(2),0);assert.equal(retry.status,400);
 assert.equal((await ok("me",undefined,0)).tickets,initial.tickets-1);
 const stale=await call("pyramid/action",{id:r.id,revision:r.revision-1,expeditionVersion:1,action:"abandon"},0);assert.equal(stale.status,400);
 await ok("pyramid/action",{id:r.id,revision:r.revision,expeditionVersion:1,action:"abandon"},0);
 const oldClient=await ok("pyramid/start",{collectionSpecies:names,rewardDraft:1,expeditionVersion:1},0);assert.equal(oldClient.player.tower.pyramid.run.ascension,0);assert.equal(oldClient.player.tower.pyramid.run.rewardEligible,false);
});
