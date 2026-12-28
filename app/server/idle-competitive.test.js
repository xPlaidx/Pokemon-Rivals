import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { PROJECTS, donateResearch, idleReserved } from "../shared/items.js";
import { startIdle } from "../shared/idle.js";
import { battleTeam } from "../shared/condition.js";
import { checkFriendTeam, friendPool } from "../shared/friend-battle.js";
import { checkRoomPreview } from "../shared/battle-rooms.js";
import { startTowerRun, towerPlayerTeam } from "../shared/battle-tower.js";
import { startExpansionRun } from "../shared/frontier-expansion.js";
import { startHallRun, openFrontierBattle } from "../shared/frontier-facilities.js";
import { tournamentTeam } from "../shared/world-tournament.js";
const now=Date.parse("2026-12-08T15:00:00Z"),dex=Dex.mod("gen4");
const ids=["qa-0","qa-1","qa-2"],worn={"qa-0":"mind","qa-1":"wing"};
const toSet=c=>({rivalsId:c.id,species:c.species,name:c.species,level:c.level,moves:c.moveIds,item:c.heldItem});
function fixture(){
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{currentRegion:"kanto",research:10000,balls:100,great:100,ultra:100,tickets:7,regionChampions:["kanto"],oak:{projects:{ultra:1000}},items:{escaperope:2}});
 p.trainerBattles={rival:{done:["champion"]}};for(const m of p.party)m.heldItem=null;p.party[0].species="Alakazam";p.party[1].species="Dragonite";p.builds=[{id:"mind",pokemonId:ids[0],name:"Mind",moves:["psychic"],item:"leftovers"},{id:"wing",pokemonId:ids[1],name:"Wing",moves:["tackle"],item:null}];
 donateResearch(p,{id:PROJECTS.find(x=>x.id==="parallelidle").id,amount:"max"});
 for(let i=0;i<2;i++)startIdle(p,{region:"forest",method:"land",team:[ids[i]],parallel:true,balls:10,great:3,ultra:0},now,"idle"+i,31+i,dex);
 return p;
}
test("both idle slots remain reserved in real play but saved builds enter every competitive mode",()=>{
 const p=fixture(),before=structuredClone([p.idleExpedition,p.idleSecond,p.party,p.builds]);
 for(const style of ["singles","ffa","quads","doubles"]){const chosen=style==="doubles"?[...ids,"qa-3"]:ids;assert.deepEqual(checkFriendTeam(p,chosen,style,"collection"),chosen);assert.equal(checkRoomPreview(p,friendPool(p,"collection").slice(0,6).map(c=>c.id),style).length,6);}
 assert.equal(tournamentTeam(p,[...ids],worn,3)[0].build,"mind");assert.equal(tournamentTeam(p,p.party.slice(0,6).map(c=>c.id),worn,6).length,6);
 for(const facility of ["tower","castle","arcade","hall"]){
  const q=structuredClone(p);
  const r=facility==="tower"?startTowerRun(q,ids,123,now,worn):facility==="hall"?startHallRun(q,[ids[0]],123,now,{"qa-0":"mind"}):startExpansionRun(q,facility,ids,123,toSet,now,worn);
  assert.equal(r.team[0].build,"mind");
  if(facility!=="hall")assert.deepEqual(towerPlayerTeam(q,r,toSet)[0].moves,["psychic"]);
  assert.deepEqual([q.idleExpedition,q.idleSecond,q.party,q.builds],before);
 }
 assert.ok(idleReserved(p,ids[0])&&idleReserved(p,ids[1]));
 assert.ok(battleTeam(p,now,dex).every(c=>!ids.slice(0,2).includes(c.id)));
 assert.deepEqual([p.idleExpedition,p.idleSecond,p.party,p.builds],before);
});

test("real online room reveal and ready accept idle Pokémon and their builds", {timeout:60000}, async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:(p,i)=>{
  if(i!==0)return;
  Object.assign(p,{currentRegion:"kanto",research:10000,balls:100,great:100,ultra:100,tickets:7,regionChampions:["kanto"],oak:{projects:{ultra:1000}},items:{escaperope:2}});
  p.trainerBattles={rival:{done:["champion"]}};
  donateResearch(p,{id:"parallelidle",amount:"max"});
  p.builds=[{id:"idlebuild",pokemonId:p.party[0].id,name:"Idle build",moves:["tackle"],item:null}];
  for(let j=0;j<2;j++)startIdle(p,{region:"forest",method:"land",team:[p.party[j].id],parallel:true,balls:10,great:3,ultra:0},Date.now(),"testidle"+j,31+j,dex);
 }});
 for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]){
  const room=await ok("battle-rooms",{format},0,201),path="battle-rooms/"+room.id;
  for(let i=1;i<count;i++)await ok(path+"/join",{seat:i},i);
  for(let i=count-1;i>=0;i--){
   const team=Array.from({length:size},(_,j)=>names[i]+"-"+j);
   const state=await ok(path+"/ready",{team,source:"collection",...(i===0?{builds:{[team[0]]:"idlebuild"}}:{})},i);
   if(i===0)assert.equal(state.room.started,true);
  }
  await ok("rooms/"+room.id+"/cancel",{},0);
  const p=await ok("me",undefined,0);
  assert.equal(p.idleExpedition.id,"testidle0");assert.equal(p.idleSecond.id,"testidle1");
 }
});
