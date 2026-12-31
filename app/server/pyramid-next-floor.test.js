import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,pyramidAscendToRoom,pyramidNextFloorNodes,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,31,19);
const safe=n=>["supply","event","daycare","recovery"].includes(n.kind);
function fresh(p,seed=18,at=now){
 Object.assign(p,{regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0},tickets:4,items:p.items||{},money:p.money||0,party:p.party||[],builds:p.builds||[]});
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},seed,at);
 act(p,r,"boon",{boonId:r.boonOffers[0].id},at);r.supplies.ball=0;
 return r;
}
const body=(r,action,extra={})=>({id:r.id,revision:r.revision,expeditionVersion:1,action,...extra});
const act=(p,r,action,extra={},at=now)=>pyramidAction(p,body(r,action,extra),at);
function win(p,r,at=now){
 const node=r.nodes.find(n=>n.kind==="trainer")||r.nodes.find(n=>n.kind==="wild");
 assert.ok(node);
 const setup=pyramidBattleSetup(p,r,node.id,undefined,at),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");assert.equal(settlePyramidBattle(p,{battle:b},at),true);b.destroy();
}
function findFixture(base={name:"QA ascent"},at=now){
 for(let seed=1;seed<=120;seed++){
  const p=structuredClone(base),r=fresh(p,seed,at);win(p,r,at);
  const choices=pyramidNextFloorNodes(r);
  if(choices.some(safe)&&choices.some(n=>!safe(n)))return {p,r,choices};
 }
 throw new Error("No safe and combat destinations");
}
test("one-step ascent is exactly the same state and encounter seed as two-step path entry",()=>{
 for(const wanted of [true,false]){
  const {p,r,choices}=findFixture();
  act(p,r,"skipDraft");
  const n=choices.find(n=>safe(n)===wanted),copy=structuredClone(p),old=copy.tower.pyramid.run;
  const first=body(r,"ascend",{nodeId:n.id,lead:r.team[0].id});
  const setup=pyramidAscendToRoom(p,r,first,now);
  act(copy,old,"descend");const legacy=pyramidBattleSetup(copy,old,n.id,first.lead,now);
  assert.deepEqual(setup,legacy);assert.deepEqual(p,copy);assert.equal(r.floor,2);
  assert.equal(r.selected.id,n.id);assert.equal(r.map.visited.length,2);
  assert.equal(p.tickets,3);
 }
});
test("next floor validation never mutates on invalid destination, reward, evolution or lineup and does not cross Act/summit",()=>{
 const {p,r,choices}=findFixture(),n=choices[0];
 function rejected(extra,pattern){const before=JSON.stringify(p);assert.throws(()=>pyramidAscendToRoom(p,r,body(r,"ascend",{nodeId:n.id,...extra}),now),pattern);assert.equal(JSON.stringify(p),before);}
 rejected({},/Resolve the encounter reward/);
 act(p,r,"skipDraft");
 rejected({nodeId:r.map.visited[0]},/connected room/);
 rejected({nodeId:r.map.nodes.find(x=>x.floor===5).id},/connected room/);
 const target=r.team[0];r.reward.evolutionMoveOffers=[{moves:["tackle"],targetId:target.id,to:target.species}];rejected({},/evolution move/);delete r.reward.evolutionMoveOffers;
 r.team[0].hp=0;rejected({},/healthy reserves/);r.team[0].hp=1;
 if(choices.some(n=>!safe(n)))rejected({nodeId:choices.find(n=>!safe(n)).id,lead:"invalid"},/healthy active Pokémon/);
 const old=r.floor;r.floor=r.cleared=10;assert.deepEqual(pyramidNextFloorNodes(r),[]);rejected({},/connected room/);r.floor=r.cleared=30;assert.deepEqual(pyramidNextFloorNodes(r),[]);rejected({},/connected room/);r.floor=r.cleared=old;
});
test("authenticated direct combat ascent advertises capability, persists exact node, rejects duplicate mutation",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){if(i!==0)return;const result=findFixture(p,Date.now());act(result.p,result.r,"skipDraft",{},Date.now());Object.assign(p,result.p);}});
 assert.equal((await f.ok("health",undefined,0)).pyramidNextFloorVersion,1);
 const before=await f.ok("me",undefined,0),r=before.tower.pyramid.run;
 assert.equal(before.pyramidNextFloorVersion,1);
 const node=pyramidNextFloorNodes(r).find(n=>!safe(n));
 const input=body(r,"ascend",{nodeId:node.id,lead:r.team[0].id});
 const invalid=await f.call("pyramid/action",{...input,nodeId:"invalid"},0);assert.equal(invalid.status,400);assert.equal((await f.ok("me",undefined,0)).tower.pyramid.run.revision,r.revision);
 const opened=await f.ok("pyramid/action",input,0),after=opened.player.tower.pyramid.run;
 assert.equal(after.floor,2);assert.equal(after.phase,"battle");assert.equal(after.selected.id,node.id);assert.equal(after.map.visited.at(-1),node.id);assert.equal(opened.battle.tower.runId,r.id);
 assert.equal(opened.player.tickets,before.tickets);assert.equal(opened.player.tower.bp,before.tower.bp);
 assert.equal((await f.call("pyramid/action",input,0)).status,409);
 assert.equal((await f.ok("me",undefined,0)).tower.pyramid.run.revision,after.revision);
});
