import test from "node:test";
import assert from "node:assert/strict";
import {Battle,Dex} from "@pkmn/sim";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {PROJECTS,projectsFor,projectReady,donateResearch,EXPEDITION_FOCUS_PROJECT} from "../shared/items.js";
import {FOCUS_RATES,focusUnlocked,validateFocus,focusShinyChance,applyFocusIVs,settleFocus} from "../shared/expedition-focus.js";
import {trainedEVs} from "../shared/build-training.js";
import {regionBadges} from "../shared/region-progress.js";
import {startIdle,idleEncounterTimes,idleView,settleIdle,acknowledgeIdle} from "../shared/idle.js";
import {claimEliteCache} from "../shared/elite-expeditions.js";
const H=3600000,T=Date.parse("2027-01-04T06:00:00Z"),engine={Battle,dex:Dex.mod("gen4")};
function make(){
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["johto","hoenn","sinnoh"],currentRegion:"sinnoh",badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),tickets:10,balls:100,great:100,ultra:100,research:20000,money:10000,items:{torkoalcoal:2,escaperope:1},oak:{projects:{supplies:600,cycleworks:2400,ultra:1000,parallelidle:10000,eliteexpeditions:10000,expeditionfocus:12000}},bike:{rides:2},expeditionFocusVersion:1});
 return p;
}
const req=(tier="normal",focus,team=["qa-0"])=>({idleTier:tier,region:"hoenn-sky-pillar",method:"land",team,parallel:true,balls:0,great:0,ultra:0,...(focus?{focus}:{})});
const launch=(p,body,id="focus1",time=T)=>startIdle(p,body,time,id,1234,engine.dex);
const summary=(n=40,reason="Time completed")=>({reason,encounters:Array(n),endedAt:T,money:0,research:0,items:{},familyCandies:{}});
const session=(p,tier,kind,targets)=>({id:"focus",seed:123,endsAt:T,team:p.party.slice(0,2),rules:{focus:validateFocus(p,req(tier,{kind,targets},p.party.slice(0,2).map(c=>c.id)),p.party.slice(0,2))}});
test("postgame research is optional, gated, priced at 12k, independently unlocked",()=>{
 const p=make(),g=PROJECTS.find(x=>x.id===EXPEDITION_FOCUS_PROJECT);
 assert.equal(g.optionalEndgame,true);assert.equal(g.cost,12000);assert.ok(projectsFor(p).includes(g));
 p.regionChampions=[];assert.equal(focusUnlocked(p),false);assert.ok(!projectsFor(p).includes(g));
 assert.throws(()=>launch(p,req("normal",{kind:"shiny"})),/Sinnoh Champion/);
 assert.equal(p.tickets,10);
 p.regionChampions=["sinnoh"];delete p.oak.projects.expeditionfocus;delete p.oak.projects.eliteexpeditions;
 assert.throws(()=>launch(p,req("normal",{kind:"rp"})),/Expedition Specialization/);
 donateResearch(p,{id:EXPEDITION_FOCUS_PROJECT,amount:"max"});assert.equal(p.research,8000);assert.equal(focusUnlocked(p),true);assert.equal(projectReady(p,"eliteexpeditions"),false);
 const s=launch(p,req("normal",{kind:"rp"}));assert.equal(s.rules.focus.rates.rp,600);assert.equal(p.tickets,9);
});
test("reject forged/malformed/unknown targets before spending supplies; ignore spoofed rates",()=>{
 for(const f of [{kind:"bogus"},{kind:"training"},{kind:"training",targets:{"qa-0":"bad"}},{kind:"training",targets:{"qa-0":"atk","qa-1":"hp"}},{kind:"training",targets:{"qa-1":"atk"}},[],1]){
  const p=make();assert.throws(()=>launch(p,req("normal",f)),/focus|Focus|training stat/);assert.equal(p.tickets,10);assert.equal(p.idleExpedition,undefined);
 }
 const p=make(),s=launch(p,req("normal",{kind:"training",rates:{ev:999},targets:{"qa-0":"atk"}}));
 assert.equal(s.rules.focus.rates.ev,32);assert.deepEqual(s.rules.focus.targets,{"qa-0":"atk"});
});
test("standard remains legacy-compatible; tier, duration, schedule and bike unchanged; two focuses independent",()=>{
 for(const tier of ["normal","elite","master"]){
  const p=make(),q=make();
  const s=launch(p,req(tier)),f=launch(q,req(tier,{kind:"iv"}));
  assert.equal(s.rules.focus,undefined); assert.equal(s.endsAt,f.endsAt);assert.equal(p.tickets,q.tickets);assert.deepEqual(idleEncounterTimes(s),idleEncounterTimes(f));
 }
 const p=make();launch(p,req("elite",{kind:"training",targets:{"qa-0":"atk"}}),"first");
 assert.throws(()=>launch(p,req("normal",{kind:"shiny"}),"bad"),/already on/);
 const second=launch(p,req("master",{kind:"shiny"},["qa-1"]),"second");
 assert.equal(second.rules.focus.rates.shiny,4);assert.equal(p.idleExpedition.rules.focus.kind,"training");assert.equal(p.tickets,2);
});
test("shiny ceiling and distinct perfect IV stats preserve other traits",()=>{
 for(const [tier,r] of Object.entries(FOCUS_RATES)){
   const p=make(),s=session(p,tier,"shiny");
   assert.equal(focusShinyChance(1/8192,s.rules.focus),r.shiny/8192);assert.equal(focusShinyChance(.03,s.rules.focus),1/25);
   const iv=session(p,tier,"iv"),m={ivs:{hp:3,atk:4,def:5,spa:6,spd:7,spe:8},nature:"Bold",shiny:false};
   applyFocusIVs(m,iv.rules.focus,()=>0);
   assert.equal(Object.values(m.ivs).filter(n=>n===31).length,r.iv);assert.equal(m.ivs.spe,8);assert.equal(m.nature,"Bold");
 }
 assert.equal(focusShinyChance(.005,null),.005);
});
test("tier training grants all sent members, clamps earned EVs, honors active allocation and Pokérus",()=>{
 for(const [tier,r] of Object.entries(FOCUS_RATES)){
  const p=make(),[a,b,c]=p.party;
  a.evs={hp:0,atk:200,def:0,spa:0,spd:0,spe:0};a.trainedEvs={...a.evs};a.pokerus=true;a.activeEVAllocationManual=true;
  b.evs={hp:20,atk:0,def:0,spa:0,spd:0,spe:0};b.trainedEvs={...b.evs};
  const s=session(p,tier,"training",{[a.id]:"atk",[b.id]:"hp"});const result=summary();
  const old=trainedEVs(c);settleFocus(p,s,result,T,null,()=>0);
  assert.equal(result.focusBonus.training.length,2);
  assert.equal(trainedEVs(a).atk,252);assert.equal(a.evs.atk,200);assert.equal(trainedEVs(b).hp,20+r.ev);assert.deepEqual(trainedEVs(c),old);
  assert.equal(result.focusBonus.training[0].ev,52);assert.equal(result.focusBonus.training[1].candies,r.candy);
  assert.equal(Object.values(result.familyCandies).reduce((a,b)=>a+b),2*r.candy);
 }
});
test("resource and wildlife completions use tier amounts and normal caps; only chosen bonus",()=>{
 for(const [tier,r] of Object.entries(FOCUS_RATES)){
  for(const kind of ["rp","money","supplies","egg"]){
   const p=make(),s=session(p,tier,kind),result=summary(),before=p.research;
   settleFocus(p,s,result,T,null,()=>0);
   assert.equal(result.focusBonus.completed,true);
   if(kind==="rp"){assert.equal(p.research,before+r.rp);assert.equal(result.research,r.rp);}
   if(kind==="money"){assert.equal(result.money,r.money);}
   if(kind==="supplies"){assert.equal(p.items.rarecandy,r.rare);assert.equal(p.items.bottlecap,1);assert.equal(result.items.rarecandy,r.rare);}
   if(kind==="egg"){assert.equal(result.focusBonus.egg,"rare");assert.equal(p.eggs.list.at(-1).tier,"rare");assert.equal(p.eggs.list.at(-1).guaranteedShiny,undefined);}
  }
 }
 const p=make();p.money=999990;p.items.rarecandy=998;
 let result=summary();settleFocus(p,session(p,"master","money"),result,T,null,()=>0);assert.equal(result.money,9);assert.equal(p.money,999999);
 result=summary();settleFocus(p,session(p,"master","supplies"),result,T,null,()=>99);assert.equal(result.focusBonus.given.items.rarecandy,1);assert.equal(p.items.rarecandy,999);assert.equal(p.items.bottlecap,undefined);
 for(const [tier,roll,expected] of [["normal",24,true],["normal",25,false],["elite",49,true],["elite",50,false],["master",99,true]]){
  const q=make(),res=summary();settleFocus(q,session(q,tier,"egg"),res,T,null,()=>roll);
  assert.equal(!!res.focusBonus.egg,expected);
 }
});
test("preview, early recall, short or fainted run never grant completion bonus",()=>{
 for(const tier of Object.keys(FOCUS_RATES)){
  const r=FOCUS_RATES[tier];
  for(const [n,reason,now,why] of [[r.min-1,null,T,"Time completed"],[r.min,"Progress",T,"Progress"],[r.min,"Recalled",T-1,"Recalled"],[r.min,null,T,"Party fainted"]]){
   const p=make(),result=summary(n,why),before=p.research;
   settleFocus(p,session(p,tier,"rp"),result,now,reason,()=>0);assert.equal(result.focusBonus.completed,false);assert.equal(p.research,before);
  }
 }
 const p=make(),s=launch(p,req("elite",{kind:"rp"}));const before=p.research;
 idleView(p,engine,idleEncounterTimes(s)[3]);assert.equal(p.research,before);
 settleIdle(p,engine,idleEncounterTimes(s)[3],"Recalled",s.id);assert.equal(p.idleSummary.focusBonus.completed,false);
});
test("actual two-session settlement persists only once, including queue and Elite cache",()=>{
 const p=make();const a=launch(p,req("elite",{kind:"training",targets:{"qa-0":"atk","qa-1":"hp"}},["qa-0","qa-1"]),"a"),b=launch(p,req("master",{kind:"egg"},["qa-2","qa-3","qa-4"]),"b");
 const before=p.research;
 idleView(p,engine,idleEncounterTimes(a)[5],a);assert.equal(p.research,before);
 assert.equal(settleIdle(p,engine,b.endsAt),true);
 const results=[p.idleSummary,...(p.idleSummaryQueue||[])];
 assert.equal(results.length,2);
 for(const v of results)assert.ok(v.focusBonus.completed,JSON.stringify({id:v.id,reason:v.reason,encounters:v.encounters.length}));
 assert.equal(results.find(x=>x.id==="a").focusBonus.training.length,2);
 assert.equal(results.find(x=>x.id==="b").focusBonus.egg,"rare");
 const stable=JSON.stringify(p);assert.equal(settleIdle(p,engine,b.endsAt+1),false);assert.equal(JSON.stringify(p),stable);
 claimEliteCache(p,{id:"a",choice:"research"},b.endsAt);acknowledgeIdle(p,"a");assert.equal(p.idleSummary.id,"b");
 claimEliteCache(p,{id:"b",choice:"candies"},b.endsAt);acknowledgeIdle(p,"b");assert.equal(p.idleSummary.acknowledged,true);
});
test("actual wild catches from Master IV focus retain three distinct perfect IVs",()=>{
 const p=make();p.items.quickball=150;const s=launch(p,{...req("master",{kind:"iv"},["qa-0","qa-1","qa-2","qa-3","qa-4"]),specialBalls:{quickball:140}});
 assert.equal(settleIdle(p,engine,s.endsAt),true);const result=p.idleSummary;
 assert.ok(result.catches.length>0);
 for(const c of result.catches)assert.ok(Object.values(c.ivs).filter(n=>n===31).length>=3,c.species);
 for(const c of result.catches){const owned=p.party.find(x=>x.id===c.id);assert.ok(owned);assert.deepEqual(owned.ivs,c.ivs);}
 assert.equal(result.focusBonus.perfectIVs,3);
});
