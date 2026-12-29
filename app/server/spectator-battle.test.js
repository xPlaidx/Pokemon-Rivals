import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { spectatorBattle } from "../shared/spectator-battle.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
const makeMon=(species,nick,shiny=false)=>({species,name:nick,level:50,moves:["tackle","growl"],ability:"No Ability",nature:"Hardy",evs:{hp:252,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},gender:"F",rivalsId:"private-owned-"+nick,shiny});
for (const format of ["singles","doubles"]) test(format+" public events carry only percent HP and no hidden information",()=>{
  const b=new Battle({formatid:format==="doubles"?"gen4doublescustomgame":"gen4customgame"});
  b.setPlayer("p1",{name:"Ann",team:[makeMon("Altaria","Juicy Fruit",true),makeMon("Wobbuffet","DoubleBubble",true),makeMon("Mew","Secret reserve")]});
  b.setPlayer("p2",{name:"Bob",team:[makeMon("Gliscor","Rathian",true),makeMon("Metagross","Lazarus"),makeMon("Celebi","Hidden reserve")]});
  const snap=()=>spectatorBattle(b,["Ann","Bob"],{Ann:"may",Bob:"ethan"});
  const first=snap(),n=format==="doubles"?2:1;
  assert.equal(first.presentation.format,format);
  assert.equal(first.sides[0].length,n);assert.equal(first.sides[1].length,n);
  assert.equal(first.sides[0][0].shiny,true);assert.equal(first.sides[0][0].gender,"F");
  const half=format==="doubles"?"move 1 1, move 1 2":"move 1";
  assert.ok(b.choose("p1",half));
  assert.deepEqual(snap(),first,"unresolved individual choice remains private");
  assert.ok(b.choose("p2",half));
  const next=snap();
  assert.ok(next.turn>=2);
  assert.ok(next.presentation.events.some(e=>e.kind==="move"&&e.id>first.presentation.events.at(-1).id));
  assert.ok(next.presentation.events.some(e=>e.kind==="-damage"));
  for(const e of next.presentation.events.filter(e=>e.kind==="-damage"||e.kind==="switch")) {
    assert.equal(e.maxhpAfter,100);assert.ok(e.hpAfter>=0&&e.hpAfter<=100);
  }
  for(const a of next.sides.flat().filter(Boolean)){assert.equal(a.maxhp,100);assert.ok(a.hp<=100);assert.equal(a.publicHp,true);}
  assert.doesNotMatch(JSON.stringify(next),/private-owned|Secret reserve|Hidden reserve|"request"|"party"|"moves"|"ivs"|"evs"|"heldItem"/);
  assert.equal(next.log.filter(l=>l.startsWith("|switch|")).length,n*2,"duplicate private switch line removed");
});
test("spectator endpoint keeps mutual friendship and rejects participant / outsider", {timeout:40000},async t=>{
  const {ok,call,names}=await battleRoomFixture(fn=>t.after(fn));
  const team=i=>Array.from({length:4},(_,j)=>names[i]+"-"+j);
  const room=await ok("friends/challenge",{name:names[1],mode:"owned",style:"doubles",team:team(0)},0);
  await ok("rooms/join",{code:room.id},1);
  await ok(`rooms/${room.id}/accept`,{team:team(1),style:"doubles"},1);
  const view=await ok(`spectate/${room.id}`,undefined,2);
  assert.equal(view.presentation.format,"doubles");assert.equal(view.presentation.selfActive.length,2);
  assert.equal((await call(`spectate/${room.id}`,undefined,0)).status,404);
  assert.equal((await call(`spectate/${room.id}`,undefined,4)).status,404);
  assert.notEqual((await call(`rooms/${room.id}/move`,{choice:"move 1 1, move 1 1"},2)).status,200);
});

import {spectatorPerspective} from "../src/spectator-perspective.js";
test("spectator perspective swaps both sides without exposing or rewriting events",()=>{
  const b={side:"p1",self:{name:"A"},opponent:{name:"B"},selfActive:["A"],opponentActive:["B"],selfBalls:["ok"],opponentBalls:["fainted"],selfAvatar:"may",opponentAvatar:"ethan",events:[{actor:"p2",target:"p1",id:10}]};
  const flipped=spectatorPerspective(b,1);
  assert.equal(flipped.side,"p2");assert.equal(flipped.self.name,"B");assert.equal(flipped.opponent.name,"A");
  assert.deepEqual(flipped.selfActive,["B"]);assert.deepEqual(flipped.opponentBalls,["ok"]);assert.equal(flipped.selfAvatar,"ethan");assert.equal(flipped.events,b.events);
  assert.equal(spectatorPerspective(b,0),b);assert.equal(b.side,"p1");
});

import {playbackPreferences, FRIEND_BATTLE_PACING} from "../src/battle-playback-preferences.js";
import {holdMs, scaledMs, typeMs} from "../shared/battle-pacing.js";
test("spectator pacing is fixed at normal 1.25x without changing the player or friend battle preferences",()=>{
 for(const battleSpeed of [.5,1,1.5,2,3])for(const textSpeed of ["normal","instant","fast"]){
  const p={battleSpeed,textSpeed,visualStyle:"gen4"};
  const watched=playbackPreferences(p,true);
  assert.equal(watched.battleSpeed,1.25);assert.equal(watched.battleSpeed,FRIEND_BATTLE_PACING.battleSpeed);assert.equal(watched.textSpeed,"normal");
  assert.equal(watched.visualStyle,"gen4");
  assert.equal(holdMs("Thunderbolt!",watched),holdMs("Thunderbolt!",FRIEND_BATTLE_PACING));
  assert.equal(playbackPreferences(p,false),p);
  assert.equal(p.battleSpeed,battleSpeed);assert.equal(p.textSpeed,textSpeed);
 }
});

test("friend 1.25x playback takes 80% of normal animation, text, and reading time",()=>{
 const text="Thunderbolt!";
 assert.equal(scaledMs(1000,FRIEND_BATTLE_PACING.battleSpeed),800);
 assert.ok(Math.abs(typeMs(text,"normal",FRIEND_BATTLE_PACING.battleSpeed)-typeMs(text,"normal",1)*.8)<1e-9);
 assert.ok(Math.abs(holdMs(text,FRIEND_BATTLE_PACING)-holdMs(text,{battleSpeed:1,textSpeed:"normal"})*.8)<1e-9);
});
