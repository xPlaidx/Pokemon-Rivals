import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {pyramidRoster,pyramidLineupReady,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,requirePyramidRun} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,31,18);
function fresh(){
 const p={name:"Roster QA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0},tickets:4,money:1,items:{},party:[],builds:[]};
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,now);
 act(p,r,"boon",{boonId:r.boonOffers[0].id});return {p,r};
}
function act(p,r,action,extra={}){return pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra},now);}
function add(r,species="Pidgey"){const m={...structuredClone(r.team[0]),id:"reserve-"+species,species,name:species,masterySpecies:species};r.reserve.push(m);return m;}
test("opt-in lineup actions enforce exact healthy count, unique IDs and legacy write guard",()=>{
 const {p,r}=fresh(),m=add(r);const ids=r.team.map(m=>m.id);
 assert.equal(pyramidRoster(r).length,4);assert.throws(()=>requirePyramidRun(p,r.id,r.revision),/Update/);
 assert.throws(()=>act(p,r,"roster",{activeIds:[ids[0],ids[0],m.id]}),/different living/);
 r.team[0].hp=0;assert.equal(pyramidLineupReady(r),false);
 assert.throws(()=>pyramidBattleSetup(p,r,r.nodes[0].id),/healthy active/);
 act(p,r,"roster",{activeIds:[m.id,...ids.slice(1)]});
 assert.equal(r.team[0].id,m.id);assert.equal(r.reserve[0].hp,0);assert.equal(pyramidLineupReady(r),true);
});
test("reserve gains half EXP, only three active in engine; no automatic reserve swap on loss",()=>{
 const {p,r}=fresh(),m=add(r);m.species=r.team[0].species;m.name="QA bench";m.masterySpecies="Pidgey";
 const setup=pyramidBattleSetup(p,r,r.nodes.find(n=>n.kind==="trainer").id);
 assert.equal(setup.playerTeam.length,3);assert.ok(!setup.playerTeam.some(x=>x.rivalsId===m.id));
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const mon of b.p2.pokemon){mon.hp=0;mon.fainted=true;}b.win("p1");
 settlePyramidBattle(p,{battle:b},now);b.destroy();
 const summary=r.reward.summary.team;const active=summary.find(x=>x.id===r.team[0].id),reserve=summary.find(x=>x.id===m.id);
 assert.equal(reserve.reserve,true);assert.equal(reserve.xpGained,Math.floor(active.xpGained/2));assert.equal(r.team.length,3);
 assert.ok(!r.mastery.some(x=>x.species==="Pidgey"));
});
test("recruit to reserve, full roster replacement, reserve item target",()=>{
 const {p,r}=fresh();
 r.phase="reward";r.reward={draftPending:true,recruit:{...structuredClone(r.team[0]),id:"new",species:"Rattata",name:"Rattata"},moves:[],memoryOffers:[]};
 act(p,r,"recruit");assert.equal(r.reserve[0].species,"Rattata");assert.equal(r.team.length,3);
 const m=r.reserve[0];m.hp=1;r.reward.draftOffers=[];r.supplies.potion=1;
 act(p,r,"item",{targetId:m.id,item:"potion"});assert.ok(m.hp>1);
 add(r,"Pidgey");add(r,"Caterpie");r.reward={draftPending:true,recruit:{...structuredClone(r.team[0]),id:"new2",species:"Weedle",name:"Weedle"},moves:[],memoryOffers:[]};
 assert.throws(()=>act(p,r,"recruit"),/full expedition/);
 act(p,r,"recruit",{targetId:m.id});assert.equal(r.reserve[0].species,"Weedle");assert.equal(pyramidRoster(r).length,6);
});

import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
test("authenticated clients negotiate expedition edition; old resume, mutation and battle turn rejected",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tickets=4;p.tower={bp:0};}});
 const health=await f.ok("health",undefined,0);assert.equal(health.pyramidExpeditionVersion,1);
 const start=await f.ok("pyramid/start",{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},0);
 let r=start.player.tower.pyramid.run;assert.equal(r.expeditionVersion,1);
 assert.equal((await f.call("pyramid",undefined,0)).status,409);
 assert.equal((await f.call("pyramid/action",{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id},0)).status,409);
 const action=(action,extra={})=>f.ok("pyramid/action",{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra},0);
 r=(await action("boon",{boonId:r.boonOffers[0].id})).player.tower.pyramid.run;
 const opened=await action("choose",{nodeId:r.nodes.find(n=>["trainer","wild"].includes(n.kind)).id});
 r=opened.player.tower.pyramid.run;
 const {frontierToken}=opened.battle;
 assert.equal((await f.call("move",{choice:"move 1",pyramidRevision:r.revision,frontierToken},0)).status,409);
 assert.equal((await f.call("flee",{frontierToken},0)).status,409);
 await f.ok("frontier/pause",{facility:"pyramid",frontierToken,expeditionVersion:1},0);
 assert.equal((await f.call("pyramid",undefined,0)).status,409);
 assert.equal((await f.ok("battle",undefined,0)),null);
 const resumed=await f.ok("pyramid?expeditionVersion=1",undefined,0);assert.equal(resumed.battle.tower.runId,r.id);
 assert.equal(resumed.player.tower.pyramid.run.revision,r.revision);
 await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"abandon",expeditionVersion:1},0);
 assert.equal((await f.ok("me",undefined,0)).tower.pyramid.run,null);
 const legacy=await f.ok("pyramid/start",{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},1);
 assert.equal(legacy.player.tower.pyramid.run.expeditionVersion,undefined);
 assert.equal((await f.ok("pyramid",undefined,1)).player.tower.pyramid.run.id,legacy.player.tower.pyramid.run.id);
});

function battleFor(p,r,kind="trainer"){
 const node=r.nodes.find(n=>n.kind===kind)||r.nodes.find(n=>["trainer","wild","elite"].includes(n.kind));
 const setup=pyramidBattleSetup(p,r,node.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 return b;
}
function knockOut(b,id){const mon=b.p1.pokemon.find(x=>x.set.rivalsId===id);mon.hp=0;mon.fainted=true;}
function winAndSettle(p,r,b){for(const mon of b.p2.pokemon){mon.hp=0;mon.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b},now);b.destroy();}
test("winning automatically benches each fainted active; player chooses healthy reserves, battle growth roles are historical",()=>{
 const {p,r}=fresh(),active=[...r.team],a=add(r,"Pidgey"),dead=add(r,"Caterpie"),next=add(r,"Rattata");dead.hp=0;
 const originalPP=a.moves[0].pp,originalHP=next.hp;
 const b=battleFor(p,r);
 knockOut(b,active[0].id);knockOut(b,active[2].id);
 assert.deepEqual(r.team.map(x=>x.id),active.map(x=>x.id),"no lineup change during combat");
 winAndSettle(p,r,b);
 assert.deepEqual(r.team.map(x=>x.id),[active[1].id]);
 assert.deepEqual(r.reserve.map(x=>x.id),[a.id,dead.id,next.id,active[0].id,active[2].id]);
 assert.equal(pyramidLineupReady(r),false);
 assert.equal(r.reserve[3].hp,0);assert.equal(r.reserve[4].hp,0);
 assert.equal(a.moves[0].pp,originalPP);assert.ok(next.hp>=originalHP);
 assert.equal(pyramidRoster(r).length,6);assert.equal(new Set(pyramidRoster(r).map(x=>x.id)).size,6);
 const summary=r.reward.summary.team;
 assert.equal(summary.find(x=>x.id===a.id).reserve,true);
 assert.equal(summary.find(x=>x.id===next.id).reserve,true);
 assert.equal(summary.find(x=>x.id===active[0].id).reserve,undefined);
 assert.equal(summary.find(x=>x.id===active[2].id).xpGained,0);
 assert.equal(summary.find(x=>x.id===a.id).xpGained, Math.floor(summary.find(x=>x.id===active[1].id).xpGained/2));
 assert.ok(!r.history.some(x=>x.text.includes("Pidgey joined active battlers")));
 assert.ok(r.history.some(x=>x.text.includes("Charmander moved to reserves")));
 if(r.reward.draftOffers.length)act(p,r,"skipDraft");
 const before=JSON.stringify(r);
 assert.throws(()=>act(p,r,"descend"),/Choose healthy reserves/);assert.equal(JSON.stringify(r),before);
 assert.throws(()=>act(p,r,"roster",{activeIds:[active[1].id,a.id,dead.id]}),/living/);
 act(p,r,"roster",{activeIds:[active[1].id,next.id,a.id]});
 assert.equal(pyramidLineupReady(r),true);
 act(p,r,"descend");
 const node=r.nodes.find(n=>["trainer","wild","elite"].includes(n.kind));
 if(node){const setup=pyramidBattleSetup(p,r,node.id);assert.deepEqual(setup.playerTeam.map(m=>m.rivalsId),[active[1].id,next.id,a.id]);}
});
test("winning without living replacements allows a smaller team; revived reserves must be selected",()=>{
 const {p,r}=fresh(),[a,b,c]=r.team,bench=add(r,"Pidgey");bench.hp=0;
 const battle=battleFor(p,r);knockOut(battle,b.id);knockOut(battle,c.id);winAndSettle(p,r,battle);
 assert.deepEqual(r.team.map(x=>x.id),[a.id]);assert.equal(r.reserve.length,3);assert.equal(pyramidLineupReady(r),true);
 if(r.reward.draftOffers.length)act(p,r,"skipDraft");
 r.supplies.revive=2;
 act(p,r,"item",{item:"revive",targetId:bench.id});
 assert.deepEqual(r.team.map(x=>x.id),[a.id]);assert.ok(bench.hp>0);assert.equal(pyramidLineupReady(r),false);
 act(p,r,"item",{item:"revive",targetId:b.id});
 assert.deepEqual(r.team.map(x=>x.id),[a.id]);assert.ok(r.reserve.some(x=>x.id===b.id));
 act(p,r,"roster",{activeIds:[a.id,bench.id,b.id]});assert.equal(pyramidLineupReady(r),true);
});
test("losing all registered battlers ends the climb even with healthy reserves",()=>{
 const {p,r}=fresh(),bench=add(r),battle=battleFor(p,r);
 for(const m of r.team)knockOut(battle,m.id);
 battle.win("p2");settlePyramidBattle(p,{battle},now);battle.destroy();
 assert.equal(p.tower.pyramid.run,null);assert.equal(p.tower.pyramid.lastRun.reason,"defeat");assert.ok(bench.hp>0);
});
test("recruiting into a full roster replaces the chosen reserve; player selects the newly healthy member",()=>{
 const {p,r}=fresh(),[a,b,c]=r.team,dead=[add(r,"Pidgey"),add(r,"Caterpie"),add(r,"Rattata")];
 for(const m of [b,c,...dead])m.hp=0;
 r.team=[a];r.reserve=[b,c,...dead];r.phase="reward";
 const recruit={...structuredClone(a),id:"fresh-recruit",species:"Weedle",name:"Weedle"};
 r.reward={draftPending:true,recruit,moves:[],memoryOffers:[]};
 act(p,r,"recruit",{targetId:dead[1].id});
 assert.deepEqual(r.team.map(x=>x.id),[a.id]);assert.equal(pyramidRoster(r).length,6);assert.equal(pyramidLineupReady(r),false);
 if(r.reward.draftOffers.length)act(p,r,"skipDraft");act(p,r,"roster",{activeIds:[a.id,recruit.id]});assert.equal(pyramidLineupReady(r),true);
});
test("authenticated reload repairs a saved route exactly once and never rewrites legacy lineups",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tickets=4;p.tower={bp:0};
   const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,...(!i?{expeditionVersion:1}:{})},18,Date.now());
   pyramidAction(p,{id:r.id,revision:r.revision,...(!i?{expeditionVersion:1}:{}),action:"boon",boonId:r.boonOffers[0].id});
   if(!i)add(r);r.team[0].hp=0;
 }});
 let r=(await f.ok("me",undefined,0)).tower.pyramid.run;
 assert.deepEqual(r.team.map(m=>m.species),["Squirtle","Bulbasaur"]);assert.equal(r.reserve[1].species,"Charmander");assert.equal(r.reserve[1].hp,0);assert.equal(pyramidLineupReady(r),false);
 const saved=(await f.ok("pyramid?expeditionVersion=1",undefined,0)).player.tower.pyramid.run;
 assert.equal(saved.revision,r.revision);assert.deepEqual(saved.team,r.team);assert.deepEqual(saved.history,r.history);
 const legacy=(await f.ok("me",undefined,1)).tower.pyramid.run;assert.equal(legacy.team[0].species,"Charmander");assert.equal(legacy.team[0].hp,0);
});

test("a caught recruit with an active vacancy waits in reserve for explicit selection",()=>{
 const {p,r}=fresh(),[a,b,c]=r.team;
 b.hp=c.hp=0;r.team=[a];r.reserve=[b,c];r.phase="reward";
 const recruit={...structuredClone(a),id:"new-recruit",species:"Pidgey",name:"Pidgey"};
 r.reward={draftPending:true,recruit,moves:[],memoryOffers:[]};
 act(p,r,"recruit");
 assert.deepEqual(r.team.map(x=>x.id),[a.id]);
 assert.equal(r.reserve.at(-1).id,recruit.id);
 assert.equal(pyramidLineupReady(r),false);
 if(r.reward.draftOffers.length)act(p,r,"skipDraft");
 assert.throws(()=>act(p,r,"descend"),/Choose healthy reserves/);
 act(p,r,"roster",{activeIds:[a.id,recruit.id]});
 assert.equal(pyramidLineupReady(r),true);
});
