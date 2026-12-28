import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { PROJECTS, donateResearch, idleReserved } from "../shared/items.js";
import { startIdle, settleIdle, acknowledgeIdle, idleEncounterTimes } from "../shared/idle.js";
import { battleTeam, healOutsideBattle } from "../shared/condition.js";
import { checkFriendTeam, friendPool } from "../shared/friend-battle.js";
import { checkRoomPreview } from "../shared/battle-rooms.js";
import { startTowerRun, towerPlayerTeam, beginTowerBattle, leaveTower } from "../shared/battle-tower.js";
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

test("both active idle slots exclude real Pokémon and builds from all competitive entries",()=>{
 const p=fixture(),before=structuredClone([p.idleExpedition,p.idleSecond,p.party,p.builds]),home=["qa-2","qa-3","qa-4"],home4=[...home,"qa-5"];
 for(const style of ["singles","ffa","quads","doubles"]){
  const chosen=style==="doubles"?[...ids,"qa-3"]:ids,valid=style==="doubles"?home4:home;
  assert.throws(()=>checkFriendTeam(p,chosen,style,"collection"),/idle expedition/);
  assert.deepEqual(checkFriendTeam(p,valid,style,"collection"),valid);
  const pool=friendPool(p,"collection");
  assert.equal(pool.length,4);assert.equal(checkRoomPreview(p,pool.map(c=>c.id),style).length,4);
  assert.throws(()=>checkRoomPreview(p,chosen,style),/available Pokémon/);
 }
 assert.throws(()=>tournamentTeam(p,ids,worn,3),/idle expedition/);
 assert.throws(()=>tournamentTeam(p,p.party.slice(0,6).map(c=>c.id),worn,6),/idle expedition/);
 assert.equal(tournamentTeam(p,home,{},3).length,3);
 for(const facility of ["tower","castle","arcade","hall"])for(const ranked of [false,true]){
  const q=structuredClone(p);
  const start=(chosen)=>{const builds=Object.fromEntries(Object.entries(worn).filter(([id])=>chosen.includes(id)));return facility==="tower"?startTowerRun(q,chosen,123,now,builds,"singles",ranked):facility==="hall"?startHallRun(q,[chosen[0]],123,now,null,ranked):startExpansionRun(q,facility,chosen,123,toSet,now,builds,"singles",ranked);};
  assert.throws(()=>start(ids),/idle expedition/);
  assert.deepEqual([q.idleExpedition,q.idleSecond,q.party,q.builds],before);
  const r=start(facility==="hall"?[home[0]]:home);assert.equal(r.team[0].id,home[0]);
 }
 assert.ok(idleReserved(p,ids[0])&&idleReserved(p,ids[1]));
 assert.ok(battleTeam(p,now,dex).every(c=>!ids.slice(0,2).includes(c.id)));
 assert.deepEqual([p.idleExpedition,p.idleSecond,p.party,p.builds],before);
});
test("returning one trip frees only that party; saved builds preserved",()=>{
 const p=fixture(),before=structuredClone(p.builds);
 const time=idleEncounterTimes(p.idleExpedition)[1];
 assert.equal(settleIdle(p,{Battle,dex},time,"Recalled","idle0"),true);
 assert.equal(idleReserved(p,"qa-0"),false);assert.equal(idleReserved(p,"qa-1"),true);
 assert.ok(friendPool(p,"collection").some(c=>c.id==="qa-0"));assert.ok(!friendPool(p,"collection").some(c=>c.id==="qa-1"));
 acknowledgeIdle(p,"idle0");assert.deepEqual(p.builds,before);
 assert.equal(tournamentTeam(p,["qa-0","qa-2","qa-3"],{"qa-0":"mind"},3)[0].build,"mind");
});
test("running Tower/season roster refuses sending a registered member; legacy overlapping resume waits without losing the streak",()=>{
 const p=fixture();delete p.idleExpedition;delete p.idleSecond;
 const r=startTowerRun(p,ids,123,now,worn,"singles",true);
 assert.throws(()=>startIdle(p,{region:"forest",team:["qa-0"],parallel:true,balls:0},now,"bad",1,dex),/ongoing competitive run/);
 const s=startIdle(p,{region:"forest",team:["qa-3"],parallel:true,balls:0},now,"safe",1,dex);assert.equal(s.away[0],"qa-3");
 p.idleSecond={id:"legacy",team:[{id:"qa-0"}]};r.season={ranked:true};r.seasonSets=[{species:"Alakazam"}];
 assert.throws(()=>beginTowerBattle(p),/away/);assert.throws(()=>towerPlayerTeam(p,r,toSet),/away/);assert.equal(r.phase,"ready");
 delete p.idleSecond;assert.equal(beginTowerBattle(p).phase,"battle");
});
test("real online rooms reject away members in all four formats, allow healthy owned teams, protect revealed rosters", {timeout:60000}, async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const {ok,call,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:(p,i)=>{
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
  const blocked=Array.from({length:size},(_,j)=>names[0]+"-"+j);
  const invalid=await call(path+"/ready",{team:blocked,source:"collection",builds:{[blocked[0]]:"idlebuild"}},0);assert.equal(invalid.status,400);
  for(let i=count-1;i>=0;i--){
   const team=Array.from({length:size},(_,j)=>names[i]+"-"+(j+(i===0?2:0)));
   const state=await ok(path+"/ready",{team,source:"collection"},i);
   if(i===0)assert.equal(state.room.started,true);
  }
  await ok("rooms/"+room.id+"/cancel",{},0);
  const p=await ok("me",undefined,0);
  assert.equal(p.idleExpedition.id,"testidle0");assert.equal(p.idleSecond.id,"testidle1");assert.ok(p.builds.some(b=>b.id==="idlebuild"));
  const preview=await ok("battle-rooms",{format,teamPreview:true},0,201),pv="battle-rooms/"+preview.id;
  const wrong=await call(pv+"/preview",{roster:Array.from({length:5},(_,j)=>names[0]+"-"+j)},0);assert.equal(wrong.status,400);
  const own=Array.from({length:5},(_,j)=>names[0]+"-"+(j+2));await ok(pv+"/preview",{roster:own},0);
  for(let i=1;i<count;i++){await ok(pv+"/join",{seat:i,teamPreview:true},i);await ok(pv+"/preview",{roster:Array.from({length:6},(_,j)=>names[i]+"-"+j)},i);}
  const lobby=(await ok("battle-rooms?teamPreview=1",undefined,0)).find(r=>r.id===preview.id);
  assert.equal(lobby.phase,"lineup");
  assert.equal((await call(pv+"/ready",{team:blocked,source:"collection",revision:lobby.revision},0)).status,400);
  for(let i=count-1;i>=0;i--){const team=i===0?own.slice(0,size):Array.from({length:size},(_,j)=>names[i]+"-"+j);const state=await ok(pv+"/ready",{team,source:"collection",revision:lobby.revision},i);if(i===0)assert.equal(state.room.started,true);}
  await ok("rooms/"+preview.id+"/cancel",{},0);

 }
 // Another player opens a real preview lobby. Sending a roster member away
 // must reject even before a battle exists (no client-side reliance).
 const room=await ok("battle-rooms",{format:"singles",teamPreview:true},1,201),path="battle-rooms/"+room.id;
 await ok(path+"/join",{seat:1,teamPreview:true},2);
 const roster=Array.from({length:6},(_,j)=>names[1]+"-"+j);
 await ok(path+"/preview",{roster},1);
 const result=await call("idle/start",{region:"route-1",method:"land",team:[roster[0]],balls:0,great:0,ultra:0},1);
 assert.equal(result.status,400);assert.match(result.data.error,/registered in a competitive/);
});

test("direct healing and PP Up requests cannot consume items on either idle team",()=>{
 const p=fixture();p.items.potion=3;p.items.ppup=3;
 const before=structuredClone(p.party);
 for(const id of ids.slice(0,2)){
   assert.throws(()=>healOutsideBattle(p,{id,item:"potion"},dex,now),/Bring this Pokémon home/);
   assert.throws(()=>healOutsideBattle(p,{id,item:"ppup",move:"psychic"},dex,now),/Bring this Pokémon home/);
 }
 assert.equal(p.items.potion,3);assert.equal(p.items.ppup,3);assert.deepEqual(p.party,before);
});
