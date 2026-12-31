import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {armBattleBreakdown} from "../shared/battle-breakdown.js";
import {createFfaBattle,commitFfa,forfeitFfa} from "../shared/ffa.js";
import {createQuadsBattle,commitQuads,forfeitQuads} from "../shared/quads.js";
import {armGen4Spread} from "../shared/gen4-spread.js";

const mon=(species,name,moves=["splash"],extra={})=>({species,name,moves,ability:"No Ability",nature:"Hardy",level:50,gender:"M",evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},rivalsId:name,...extra});
function fixture(format,{move="rockslide",protect=false,immune=false,levitate=false,oneFoe=false,koFast=false,koSlow=false,item="",restore=false,unpatched=false}={}){
 const actor=mon("Mewtwo","Attacker",[move],{item}), ally=mon("Shuckle","Ally"), slow=mon("Snorlax","Slow"),
       fast=mon(immune?"Crobat":levitate?"Rotom":"Pikachu","Fast",[protect?"protect":"splash"],levitate?{ability:"Levitate"}:{});
 let b;
 if(format==="doubles"){
   b=new Battle({formatid:"gen4doublescustomgame",seed:[1,2,3,4]});
   if(!unpatched)armBattleBreakdown(b);
   b.setPlayer("p1",{name:"A",team:[actor,ally]});
   b.setPlayer("p2",{name:"B",team:[slow,fast]});
   if(oneFoe){b.p2.active[1].faint();b.resolveFaints({checkWinIfNoFaints:true});b.makeRequest("move");}
 }else if(format==="ffa"){
   b=createFfaBattle([{name:"A",team:[actor]},{name:"B",team:[slow]},{name:"C",team:[fast]}],{seed:[1,2,3,4]});
   if(oneFoe)forfeitFfa(b,"p3");
 }else{
   b=createQuadsBattle([{name:"A",team:[actor]},{name:"B",team:[slow]},{name:"C",team:[ally]},{name:"D",team:[fast]}],{seed:[1,2,3,4]});
   if(oneFoe)forfeitQuads(b,"p4");
 }
 if(restore)b=armBattleBreakdown(Battle.fromJSON(b.toJSON()),{restore:true});
 const all=b.getAllActive(),find=name=>all.find(m=>m.name===name);
 if(koFast)find("Fast").hp=1;
 if(koSlow)find("Slow").hp=1;
 return {b,actor:find("Attacker"),ally:find("Ally"),fast:find("Fast"),slow:find("Slow")};
}
function play(format,opts={}){
 const f=fixture(format,opts),{b,actor}=f,trace=[],events=[];
 if(opts.startHurt)actor.hp=Math.floor(actor.maxhp/2);
 const hpBefore=actor.hp, ppBefore=actor.moveSlots[0].pp;
 // Control only accuracy and variance in the TEST fixture (not runtime), so
 // the observed modifier is independent of an incidental miss or damage roll.
 const run=b.runEvent.bind(b);
 b.runEvent=(event,target,source,...rest)=>{
   if(event==="Accuracy"&&source===actor)return target.name===opts.miss?0:true;
   return run(event,target,source,...rest);
 };
 b.randomizer=v=>v;
 const modify=b.actions.modifyDamage.bind(b.actions);
 b.actions.modifyDamage=(base,source,target,move,...rest)=>{
   const damage=modify(base,source,target,move,...rest);
   if(source===actor)trace.push({name:target.name,factor:move.spreadHit?(move.spreadModifier??(b.gameType==="freeforall"?.5:.75)):1,damage,hpBefore:target.hp,
     others:b.getAllActive().map(m=>[m.name,m.hp])});
   return damage;
 };
 const start=b.log.length;
 if(format==="doubles"){
    assert.ok(b.p1.choose("move 1, move 1"));
    const req=b.p2.activeRequest.active;
    assert.ok(b.p2.choose(req.map((r,i)=>r&&b.p2.active[i]?.hp>0?"move 1":"pass").join(", ")));
    b.commitChoices();
 }else{
    for(const id of format==="ffa"?["p1","p2","p3"]:["p1","p2","p3","p4"]){
      if(b[id].pokemonLeft)assert.ok(b[id].choose("move 1"),id);
    }
    (format==="ffa"?commitFfa:commitQuads)(b);
 }
 events.push(...b.log.slice(start));
 return {...f,trace,events,hpBefore,ppBefore};
}
const pairs=r=>r.trace.map(e=>[e.name,e.factor]);
for(const format of ["doubles","ffa","quads"]){
 test(format+": foe-only attacks resolve fastest target first, with 0.75 for both",()=>{
  assert.deepEqual(pairs(play(format)),[["Fast",.75],["Slow",.75]]);
 });
 test(format+": a KO before the last target's calculation restores 100% damage",()=>{
  const r=play(format,{koFast:true});
  assert.deepEqual(pairs(r),[["Fast",.75],["Slow",1]]);
  assert.equal(r.trace[1].others.find(([n])=>n==="Fast")?.[1]??0,0);
  assert.equal(r.fast.hp,0);assert.equal(r.actor.moveSlots[0].pp,r.ppBefore-1);
 });
 test(format+": Protect and accuracy misses count as still-standing targets",()=>{
  assert.deepEqual(pairs(play(format,{protect:true})),[["Slow",.75]]);
  assert.deepEqual(pairs(play(format,{miss:"Fast"})),[["Slow",.75]]);
 });
 test(format+": Flying and Levitate immunities count, but don't take damage",()=>{
  for(const props of [{immune:true},{levitate:true}]){
    const r=play(format,{move:"earthquake",...props});
    assert.equal(r.fast.hp,r.fast.maxhp);
    assert.ok(r.trace.some(e=>e.name==="Slow"&&e.factor===.75));
    if(format!=="ffa")assert.ok(r.trace.some(e=>e.name==="Ally"&&e.factor===.75));
  }
 });
 test(format+": one foe alone means full damage for foe-only moves; ally counts for all-field moves",()=>{
  assert.deepEqual(pairs(play(format,{oneFoe:true})),[["Slow",1]]);
  const r=play(format,{oneFoe:true,move:"earthquake"});
  assert.deepEqual(pairs(r),format==="ffa"?[["Slow",1]]:[["Slow",.75],["Ally",.75]]);
 });
 test(format+": sequential all-field attacks continue through allies and re-evaluate only actual KOs",()=>{
  const r=play(format,{move:"earthquake",koFast:true,koSlow:true});
  assert.deepEqual(pairs(r),format==="ffa"?[["Fast",.75],["Slow",1]]:[["Fast",.75],["Slow",.75],["Ally",1]]);
 });
 test(format+": rule survives battle JSON restore, installs once, and remains local",()=>{
  const r=play(format,{koFast:true,restore:true});
  assert.deepEqual(pairs(r),[["Fast",.75],["Slow",1]]);
  assert.equal(Object.keys(r.b.actions).includes("trySpreadMoveHit"),false);
  assert.equal(armGen4Spread(r.b),r.b);
 });
 test(format+": Life Orb recoil and Shell Bell healing happen once per spread move",()=>{
  const orb=play(format,{item:"Life Orb"});assert.equal(orb.actor.hp,orb.hpBefore-Math.floor(orb.actor.baseMaxhp/10));
  const shell=play(format,{item:"Shell Bell",startHurt:true});
  const dealt=shell.trace.reduce((sum,t)=>sum+Math.min(t.damage,t.hpBefore),0);
  assert.equal(shell.actor.hp,Math.min(shell.actor.maxhp,shell.hpBefore+Math.max(1,Math.floor(dealt/8))));
 });
}
test("unmodified Gen IV engine previously pre-calculated damage before the fast KO",()=>{
 const r=play("doubles",{koFast:true,unpatched:true});
 assert.deepEqual(r.trace.map(t=>t.factor),[.75,.75]);
 assert.equal(r.trace[1].others.find(([n])=>n==="Fast")?.[1],1);
});
for(const format of ["doubles","ffa","quads"]){
 test(format+": Heat Wave and Surf apply the same cartridge spread rule as Rock Slide and Earthquake",()=>{
   assert.deepEqual(pairs(play(format,{move:"heatwave",koFast:true})),[["Fast",.75],["Slow",1]]);
   const r=play(format,{move:"surf",koFast:true,koSlow:true});
   assert.deepEqual(pairs(r),format==="ffa"?[["Fast",.75],["Slow",1]]:[["Fast",.75],["Slow",.75],["Ally",1]]);
 });
 test(format+": Explosion still hits both opponents in Speed order and counts the ally where applicable",()=>{
   const r=play(format,{move:"explosion"});
   assert.equal(r.actor.hp,0);
   assert.ok(r.trace.length>=(format==="ffa"?2:3));
   assert.equal(r.trace[0].name,"Fast");
   assert.equal(r.trace[0].factor,.75);
 });
}

import {battleEvents} from "../shared/battle.js";
test("revised public move event enables sequential playback; old simulator does not",()=>{
 const r=play("doubles",{koFast:true});
 const events=battleEvents(r.b,"p1");
 assert.equal(events.find(e=>e.kind==="move"&&e.move==="Rock Slide").sequentialSpread,true);
 const old=play("doubles",{unpatched:true});
 assert.equal(battleEvents(old.b,"p1").find(e=>e.kind==="move"&&e.move==="Rock Slide").sequentialSpread,undefined);
});

import {doublesMoveImpacts,sequentialDoublesTargets,nextSequentialDoublesHit,repeatsDoublesHit} from "../src/doubles-move-impacts.js";
import {quadsAsDoubles} from "../src/quads-view.js";
for(const format of ["doubles","ffa","quads"])for(const move of ["earthquake","surf"]){
 test(format+": actual "+move+" public stream represents one attack with separate target impacts and unchanged KO order",()=>{
  const r=play(format,{move,koFast:true});
  const events=battleEvents(r.b,"p1"), name=move==="surf"?"Surf":"Earthquake";
  const attacks=events.filter(e=>e.kind==="move"&&e.move===name);
  assert.equal(attacks.length,1);
  assert.equal(attacks[0].sequentialSpread,true);
  const next=events.slice(events.indexOf(attacks[0])+1);
  const boundary=next.findIndex(e=>["move","switch","faint"].includes(e.kind));
  const action=boundary<0?next:next.slice(0,boundary);
  const damage=action.filter(e=>e.kind==="-damage"&&!e.residual);
  assert.equal(damage.length,format==="ffa"?2:3);
  assert.equal(damage[0].hpAfter,0);
  const plan=doublesMoveImpacts(attacks[0],next), pending=sequentialDoublesTargets(plan);
  assert.equal(plan.primary.target,damage[0].target);
  assert.equal(plan.primary.targetSlot,damage[0].targetSlot);
  assert.equal(plan.repeatKey,null);
  assert.equal(nextSequentialDoublesHit(pending,damage[0]),false);
  const secondary=damage.slice(1).map(e=>nextSequentialDoublesHit(pending,e));
  assert.deepEqual(secondary,Array(damage.length-1).fill(true));
  assert.equal(pending.size,0);
  assert.ok(damage.every(e=>!nextSequentialDoublesHit(pending,e)));
  assert.ok(!repeatsDoublesHit({key:plan.repeatKey,seen:0},damage[0]));
 });
}
test("Quads translates major-status narration's target to the proper Doubles HUD slot",()=>{
 const seats=[{side:"p3",self:true},{side:"p1",ally:true},{side:"p2"},{side:"p4"}];
 const events=seats.map((seat,i)=>({id:i,kind:"message",statusChange:{side:seat.side,slot:"a",nick:"Synthetic"+i,status:"par"}}));
 const mapped=quadsAsDoubles({seats,events}).events;
 assert.deepEqual(mapped.map(e=>[e.statusChange.side,e.statusChange.slot]),[["self","a"],["self","b"],["opponent","a"],["opponent","b"]]);
 assert.deepEqual(mapped.map(e=>[e.statusChange.nick,e.statusChange.status]),events.map(e=>[e.statusChange.nick,e.statusChange.status]));
 assert.equal(events[0].statusChange.side,"p3","never mutate server snapshot");
});
