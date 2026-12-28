import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

// Real account HTTP requests, real sim, exact modern room flow, synthetic accounts.
// A passive opponent makes the exact Truant sequence deterministic.
const seedPlayer=(p,i)=>{
  const species=i===0?["Magikarp","Slaking","Wobbuffet","Shuckle","Pikachu","Eevee","Oddish"]:["Magikarp","Shuckle","Wobbuffet","Pikachu","Eevee","Oddish","Caterpie"];
  p.party.forEach((c,j)=>Object.assign(c,{species:species[j],nickname:null,level:50,abilitySlot:0,heldItem:null,moveIds:species[j]==="Slaking"?["scratch","yawn","encore","slackoff"]:["splash"],ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:252,atk:0,def:252,spa:0,spd:4,spe:0}}));
  p.teamIds=p.party.slice(0,6).map(c=>c.id);
};
const switchSlot=(b,species)=> {
 const i=b.request.side.pokemon.findIndex(m=>!m.active&&m.details?.startsWith(species)&&!m.condition.includes("fnt"));
 assert.ok(i>=0,`No legal bench ${species}: ${JSON.stringify(b.request.side.pokemon)}`);return i+1;
};
const action=(b,species,delay=false)=>{
 const entries=b.request.active;
 const poke=b.request.side.pokemon.filter(x=>x.active);
 return entries.map((a,i)=>{
  if(!a)return "pass";
  const mon=poke[i];
  if(mon?.details.startsWith("Slaking")){
   const j=a.moves.findIndex(m=>m.id==="slackoff");
   return `move ${j+1}`;
  }
  return "move 1";
 }).join(", ");
};
const active=(b)=>b.selfActive?.filter(Boolean).map(m=>m.species)||[b.self?.species||b.seats?.find(m=>m.self)?.active?.species];
for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]])test(`actual friend ${format}: switch in Slaking, act, switch out while loafing, return, act, loaf, act`,{timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer});
 const roster=i=>Array.from({length:6},(_,j)=>names[i]+"-"+j);
 const room=await ok("battle-rooms",{format,teamPreview:true},0,201),path="battle-rooms/"+room.id;
 await ok(path+"/preview",{roster:roster(0)},0);
 for(let i=1;i<count;i++){
  await ok(path+"/join",{seat:i,teamPreview:true},i);
  await ok(path+"/preview",{roster:roster(i)},i);
 }
 const opened=(await ok("battle-rooms?teamPreview=1",undefined,0)).find(r=>r.id===room.id);
 for(let i=0;i<count;i++){
  const list=roster(i).slice(0,size);
  if(format==="doubles"&&i===0) [list[1],list[2]]=[list[2],list[1]];
  await ok(path+"/ready",{team:list,source:"collection",revision:opened.revision},i);
 }
 const view=async i=>(await ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
 let b=await view(0);
 const ownAction=(b,mon)=>[ `switch ${switchSlot(b,mon)}`, ...(format==="doubles"?["move 1"]:[])].join(", ");
 const turn=async(choice)=>{
   const old=b.turn;
   for(let i=0;i<count;i++){
    const v=await view(i);
    assert.ok(v.request&&!v.waiting&&!v.request.wait,`${format} side ${i} not ready turn ${old}`);
    await ok(`rooms/${room.id}/move`,{choice:i===0?choice:action(v)},i);
   }
   b=await view(0);
   assert.equal(b.ended,false);
   assert.ok(b.turn>old,`${format} did not advance from ${old}`);
   for(let i=1;i<count;i++){const v=await view(i);assert.equal(v.turn,b.turn);}
   return b;
 };
 await turn(ownAction(b,"Slaking"));assert.ok(active(b).includes("Slaking"),JSON.stringify(active(b)));
 await turn(action(b));assert.ok(b.events.some(e=>e.kind==="move"&&e.move==="Slack Off"),"Slaking acts on first turn");
 await turn(ownAction(b,"Magikarp"));assert.ok(active(b).includes("Magikarp"));
 await turn(ownAction(b,"Slaking"));assert.ok(active(b).includes("Slaking"));
 await turn(action(b));await turn(action(b));await turn(action(b));
 const slakingEvents=b.events.filter(e=>e.kind==="move"&&e.move==="Slack Off");
 const loaf=b.events.filter(e=>e.kind==="message"&&/loafing|truant/i.test(e.text||""));
 console.log(format,"active",active(b),"slaking action count",slakingEvents.length,"loaf",loaf.length,"tail",JSON.stringify(b.events.slice(-16)));
 assert.equal(slakingEvents.length,3);
 // The engine correctly skipped the move and emits a public cue.
 assert.equal(loaf.length,1);
});
import { regionBadges } from "../shared/region-progress.js";
const soloSeed=(p)=>{
 Object.assign(p,{currentRegion:"hoenn",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),trainerBattles:{rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}},tickets:20});
 const mons=["Blissey","Slaking","Snorlax","Shuckle","Pikachu","Eevee","Oddish"];
 p.party.forEach((c,i)=>Object.assign(c,{species:mons[i],level:100,growthVersion:1,nature:"Impish",abilitySlot:0,moveIds:mons[i]==="Slaking"?["scratch","yawn","encore","slackoff"]:["protect"],heldItem:null,ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:252,def:252,spd:4,atk:0,spa:0,spe:0}}));
 p.teamIds=p.party.slice(0,6).map(c=>c.id);
 p.tower={bp:100,best:0,symbols:{},run:null};
};
for(const mode of ["wild","trainer","tower","tower-doubles","castle","castle-doubles","arcade","arcade-doubles"]) test(`actual solo ${mode}: Slaking switches in, acts and leaves`,{timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:soloSeed});
 const double=mode.endsWith("-doubles"), facility=mode.replace("-doubles","");
 let d;
 if(mode==="wild")d=await ok("expedition",{region:"route-1",method:"land"},0);
 else if(mode==="trainer")d=await ok("trainer/battle",{id:"bug-catcher-rick"},0);
 else{
  const ids=Array.from({length:double?4:3},(_,j)=>names[0]+"-"+j);
  if(double)[ids[1],ids[2]]=[ids[2],ids[1]];
  d=await ok(facility+"/start",{ids,format:double?"doubles":"singles"},0);
  if(facility==="arcade"){await ok("arcade/stop",{tile:0,runId:d.player.tower.arcade.run.id,battle:1},0);d=await ok("arcade/next",{},0);}
  if(facility==="castle")d=await ok("castle/next",{},0);
 }
 let b=d.battle;
 assert.ok(b&&!b.ended);
 const choose=async(c)=>{let out=await ok("move",{choice:c},0);b=out.battle;assert.ok(b);return b;};
 const swap=async(species)=>choose([ `switch ${switchSlot(b,species)}`, ...(double?["move 1"]:[])].join(", "));
 await swap("Slaking");assert.ok(active(b).includes("Slaking"));
 if(b.ended||b.request.forceSwitch||!b.request.active[0])return;
 await choose(action(b));
 assert.ok(b.events.some(e=>e.kind==="move"&&e.move==="Slack Off"));
 if(!b.ended&&!b.request.forceSwitch&&b.request.side.pokemon.some(m=>!m.active&&m.details.startsWith("Blissey")&&!m.condition.includes("fnt"))){
  await swap("Blissey");
  if(!b.ended&&!b.request.forceSwitch&&b.request.side.pokemon.some(m=>!m.active&&m.details.startsWith("Slaking")&&!m.condition.includes("fnt"))){
   await swap("Slaking");assert.ok(active(b).includes("Slaking"));
   if(!b.ended&&!b.request.forceSwitch){await choose(action(b));assert.equal(b.events.filter(e=>e.kind==="move"&&e.move==="Slack Off").length,2);}
  }
 }
});
