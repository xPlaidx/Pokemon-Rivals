import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {Battle as LocalBattle} from "@pkmn/sim";
import showdown from "pokemon-showdown";
import {catalog} from "../shared/game-data.js";
import {battleEvents,snapshot} from "../shared/battle.js";

const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const emerald=json("../src/move-animation-data.json"),gen4=json("../src/move-animation-gen4.json"),atlas=json("../public/emerald/battle/anims/atlas.json");
test("all 467 supported moves, and all variants, have playable timing and every referenced atlas frame",()=>{
 const ids=Object.keys(catalog.moves); assert.equal(ids.length,467);
 for (const id of ids){
  const e=emerald.moves[id]||gen4.moves[id];assert.ok(e,id);
  for (const part of [e,e.prepare,e.ghost].filter(Boolean)){
   assert.ok(part.steps.length,id);assert.ok(part.duration>0,id);
   for(const s of part.steps){
    assert.ok(s.t*1000/59.7275<part.duration,id+" timing");
    if(s.s){
     assert.ok(atlas.frames[s.s+":0"],id+" "+s.s);
     for(const idx of [s.a,s.a1].filter(i=>i!==undefined)){
      assert.ok(emerald.anims[idx]);
      for(const f of emerald.anims[idx][0])assert.ok(atlas.frames[s.s+":"+f[0]],id+" frame");
     }
    }
    if(s.k!==undefined)assert.ok(emerald.affines[s.k],id+" affine");
    if(s.img)assert.ok(existsSync(new URL("../public/emerald/battle/anims/bg/"+s.img+".png",import.meta.url)),id+" bg");
   }
  }
 }
});
const mon=(species,moves)=>({species,name:species,moves,level:50});
const two=(Battle,moves,other=["splash"])=>{
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:"A",team:[mon("Mew",moves)]});b.setPlayer("p2",{name:"B",team:[mon("Snorlax",other)]});return b;
};
const charging=["razorwind","fly","solarbeam","dig","skullbash","skyattack","dive","bounce","shadowforce"];
const hidden=new Set(["fly","dig","dive","bounce","shadowforce"]);
for(const [label,Battle] of [["guest",LocalBattle],["server",showdown.Battle]]){
 for(const move of charging){
  test(`${label}: ${move} animates both charge and release with authoritative visibility`,()=>{
   const b=two(Battle,[move]);b.makeChoices("move 1","move 1");
   let snap=snapshot(b,"p1"),e=snap.events.find(e=>e.kind==="move"&&e.actor==="p1");
   assert.ok(e);assert.equal(e.preparing,true);assert.equal(!!e.still,false);assert.equal(snap.self.hiddenWhileCharging,hidden.has(move));
   const hp=b.p2.active[0].hp,last=snap.events.at(-1).id;
   b.makeChoices("move 1","move 1");snap=snapshot(b,"p1");
   const next=snap.events.filter(e=>e.id>last),release=next.find(e=>e.kind==="move"&&e.actor==="p1");
   assert.ok(release);assert.equal(release.preparing,false);assert.equal(snap.self.hiddenWhileCharging,false);
   // Razor Wind may miss, but release stays an independent non-charge action.
   assert.ok(b.p2.active[0].hp<hp||next.some(e=>["-miss","-immune"].includes(e.kind)));
   b.destroy();
  });
 }
 test(`${label}: a blocked Solar Beam release does not begin charging again`,()=>{
   const b=two(Battle,["solarbeam"],["protect","splash"]);b.makeChoices("move 1","move 2");
   const last=battleEvents(b,"p1").at(-1).id;b.makeChoices("move 1","move 1");
   const release=battleEvents(b,"p1").find(e=>e.id>last&&e.kind==="move"&&e.actor==="p1");
   assert.ok(release);assert.equal(release.preparing,false);b.destroy();
 });
 test(`${label}: Bide emits an independent release and damage action`,()=>{
   const b=two(Battle,["bide"],["tackle"]);
   for(let n=0;n<3;n++)b.makeChoices("move 1","move 1");
   const e=battleEvents(b,"p1"),charge=e.find(x=>x.kind==="move"&&x.move==="Bide"),release=e.find(x=>x.bideRelease);
   assert.equal(charge.preparing,true);assert.ok(release);assert.equal(release.target,"p2");assert.equal(release.preparing,false);
   assert.ok(e.some(x=>x.kind==="message"&&/storing energy/i.test(x.text)));
   assert.ok(e.some(x=>x.id>release.id&&x.kind==="-damage"&&x.target==="p2"));
   b.destroy();
 });
 for(const move of ["futuresight","doomdesire"])test(`${label}: ${move} delayed damage gets its own action anchored on the victim`,()=>{
   const b=two(Battle,[move,"splash"]);b.makeChoices("move 1","move 1");for(let n=0;n<2;n++)b.makeChoices("move 2","move 1");
   const e=battleEvents(b,"p1"),strike=e.find(x=>x.delayed);
   assert.ok(strike);assert.equal(strike.actor,"p2");assert.equal(strike.target,"p2");
   assert.ok(e.some(x=>x.id>strike.id&&x.kind==="-damage"&&x.target==="p2"));
   b.destroy();
 });
}

for(const [label,Battle] of [["guest",LocalBattle],["server",showdown.Battle]])test(`${label}: every one of 467 catalog moves produces a distinct action or explicit interruption`,()=>{
 const missing=[];
 for(const id of Object.keys(catalog.moves)){
  const b=two(Battle,[id]);
  b.makeChoices("move 1","move 1");
  const events=battleEvents(b,"p1");
  const name=id;
  if(!events.some(e=>e.kind==="move"&&e.actor==="p1"&&e.move.toLowerCase().replace(/[^a-z0-9]/g,"")===name))missing.push(id);
  b.destroy();
 }
 assert.deepEqual(missing,[]);
});
