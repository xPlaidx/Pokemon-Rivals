import test from "node:test";
import assert from "node:assert/strict";
import {Battle as LocalBattle} from "@pkmn/sim";
import showdown from "pokemon-showdown";
import {battleEvents,snapshot} from "../shared/battle.js";
import {spectatorBattle} from "../shared/spectator-battle.js";
import {createFfaBattle,commitFfa,foeTargets,ffaSnapshot} from "../shared/ffa.js";
import {createQuadsBattle,commitQuads,quadsSnapshot} from "../shared/quads.js";
const mon=(species,name,moves,item)=>({species,name,moves,item,level:50,rivalsId:name});
const chargeMoves={"solarbeam":"absorbed sunlight","razorwind":"whipped up a whirlwind","fly":"flew up high","dig":"burrowed underground","skullbash":"tucked in its head","skyattack":"became cloaked in a harsh light","dive":"hid underwater","bounce":"sprang up","shadowforce":"vanished instantly","bide":"is storing energy"};
function two(Battle,move,{weather,item,doubles=false,foeMoves=["splash"]}={}){
 const b=new Battle({formatid:doubles?"gen4doublescustomgame":"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:"A",team:[mon("Shuckle","Shield",foeMoves),...(doubles?[mon("Magikarp","Ally",["splash"])]:[])]});
 b.setPlayer("p2",{name:"B",team:[mon("Mew","Sun King",[move],item),...(doubles?[mon("Feebas","Ally2",["splash"])]:[])]});
 if(weather)b.field.setWeather(weather,b.p2.active[0]);
 return b;
}
for(const [label,Battle] of [["local",LocalBattle],["server",showdown.Battle]]){
 for(const [move,line] of Object.entries(chargeMoves)){
  test(`${label}: ${move} has an explicit charging cue before release`,()=>{
   const b=two(Battle,move);try{
    const initial=b.p1.active[0].hp;
    b.makeChoices("move 1","move 1");
    const foe=battleEvents(b,"p1"),own=battleEvents(b,"p2"),pub=spectatorBattle(b,["A","B"]).presentation.events;
    const charge=foe.find(e=>e.kind==="move"&&e.actor==="p2");
    assert.ok(charge.preparing);
    assert.equal(foe.filter(e=>e.text===`Foe SUN KING ${line}!`).length,1);
    assert.ok(foe.find(e=>e.text===`Foe SUN KING ${line}!`).id>charge.id);
    assert.equal(own.filter(e=>e.text===`SUN KING ${line}!`).length,1);
    assert.equal(pub.filter(e=>e.text===`SUN KING ${line}!`).length,1);
    assert.equal(b.p1.active[0].hp,initial);
    if(move==="bide")return;
    const last=foe.at(-1).id;b.makeChoices("move 1","move 1");
    const release=battleEvents(b,"p1").filter(e=>e.id>last);
    assert.ok(release.some(e=>e.kind==="move"&&e.actor==="p2"&&!e.preparing));
    assert.ok(!release.some(e=>e.text===`Foe SUN KING ${line}!`));
   }finally{b.destroy();}
  });
 }
 for(const [weather,item] of [["SunnyDay",undefined],[undefined,"Power Herb"]]){
  for(const foe of ["splash","protect"]){
   test(`${label}: ${weather||item} releases Solar Beam immediately even when ${foe}`,()=>{
    const b=two(Battle,"solarbeam",{weather,item,foeMoves:[foe]});try{
     b.makeChoices("move 1","move 1");const events=battleEvents(b,"p1");
     const hit=events.find(e=>e.kind==="move"&&e.actor==="p2");
     assert.ok(hit);assert.equal(hit.preparing,false);assert.equal(hit.still,undefined);
     assert.equal(hit.target,"p1");assert.equal(hit.targetSlot,"a");
     assert.ok(!events.some(e=>e.text?.includes("absorbed sunlight")));
     if(foe==="splash")assert.ok(events.some(e=>e.kind==="-damage"&&e.target==="p1"));
    }finally{b.destroy();}
   });
  }
 }
 test(`${label}: doubles opponent charges on first turn and attacks on the next`,()=>{
  const b=two(Battle,"solarbeam",{doubles:true});try{
   b.makeChoices("move 1, move 1","move 1 1, move 1");
   const first=snapshot(b,"p1").events;
   assert.equal(first.filter(e=>e.text==="Foe SUN KING absorbed sunlight!").length,1);
   assert.ok(!first.some(e=>e.kind==="-damage"&&e.target==="p1"));
   b.makeChoices("move 1, move 1","move 1, move 1");
   const next=snapshot(b,"p1").events.filter(e=>e.id>first.at(-1).id);
   assert.ok(next.some(e=>e.kind==="move"&&e.actor==="p2"&&!e.preparing&&e.move==="Solar Beam"));
   assert.ok(next.some(e=>e.kind==="-damage"&&e.target==="p1"));
  }finally{b.destroy();}
 });
}
for(const format of ["ffa","quads"]){
 test(`${format}: opposing Solar Beam charge is announced to every viewer`,()=>{
  const entries=[{name:"A",team:[mon("Shuckle","Shield",["splash"])]},{name:"B",team:[mon("Mew","Sun King",["solarbeam"])]},{name:"C",team:[mon("Magikarp","Other",["splash"])]},{name:"D",team:[mon("Feebas","Last",["splash"])]}];
  const b=format==="ffa"?createFfaBattle(entries.slice(0,3),{seed:[1,2,3,4]}):createQuadsBattle(entries,{seed:[1,2,3,4]});
  try{
   for(const side of format==="ffa"?["p1","p2","p3"]:["p1","p2","p3","p4"]){
    const target=format==="ffa"&&side==="p2"?" "+foeTargets(b,side).find(x=>x.side==="p1").loc:"";
    assert.ok(b[side].choose("move 1"+target));
   }
   (format==="ffa"?commitFfa:commitQuads)(b);
   const snap=(format==="ffa"?ffaSnapshot:quadsSnapshot)(b,"p1");
   assert.equal(snap.events.filter(e=>e.text==="Foe SUN KING absorbed sunlight!").length,1);
  }finally{b.destroy();}
 });
}
