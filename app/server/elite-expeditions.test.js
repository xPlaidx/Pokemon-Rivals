import test from "node:test";
import assert from "node:assert/strict";
import { Battle,Dex } from "@pkmn/sim";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { ELITE_EXPEDITIONS_PROJECT, PROJECTS, projectsFor, projectLock, projectReady, donateResearch } from "../shared/items.js";
import { regionBadges } from "../shared/region-progress.js";
import { startIdle, idleEncounterTimes, settleIdle, idleView, acknowledgeIdle } from "../shared/idle.js";
import { IDLE_TIERS, ELITE_DESTINATIONS, eliteNominalEncounters, idleTierCatchChance, earnEliteCache, claimEliteCache, eliteCacheFor, legendaryCacheAvailable } from "../shared/elite-expeditions.js";
import { gameWeek } from "../shared/reset-clock.js";
import { areaFor } from "../shared/expeditions.js";
const T=Date.parse("2027-01-04T06:00:00Z");
const H=3600000;
const engine={Battle,dex:Dex.mod("gen4")};
function make() {
 const {store}=setup(); const p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["johto","hoenn","sinnoh"],currentRegion:"sinnoh",badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),tickets:10,balls:100,great:100,ultra:100,items:{torkoalcoal:2,escaperope:1},oak:{projects:{supplies:600,cycleworks:2400,ultra:1000,parallelidle:10000,eliteexpeditions:10000}},bike:{rides:2}});
 p.pokedex={caught:Array.from({length:90},(_,i)=>"fixture-"+i),seen:[]};
 return p;
}
const req=(tier="elite",region="sinnoh-stark-mountain",team=["qa-0"])=>({idleTier:tier,region,method:"land",team,parallel:true,balls:0,great:0,ultra:0});
const launch=(p,body,id="elite1",time=T)=>startIdle(p,body,time,id,1234,engine.dex);
test("destinations exist; reject non-Champion and ineligible/locked location and invalid tier",()=>{
 for(const id of ELITE_DESTINATIONS) assert.ok(areaFor(id)?.defaultMethod);
 const p=make();p.regionChampions=[];
 assert.throws(()=>launch(p,req("elite","hoenn-sky-pillar")),/Sinnoh Champion/);
 p.regionChampions=["sinnoh"];p.regionsOpen=["sinnoh"];
 assert.throws(()=>launch(p,req("elite","hoenn-sky-pillar")),/unlock|Hoenn|region/i);
 p.regionsOpen=["sinnoh","hoenn","johto"];
 assert.throws(()=>launch(p,req("elite","route-1")),/destination/);
 assert.throws(()=>launch(p,req("bogus")),/tier/);
 assert.equal(p.tickets,10);
});
test("tiers debit exact ticket cost, retain cadence; bikes compress wall clock without changing encounters",()=>{
 for(const id of ["normal","elite","master"]) {
  const p=make(),q=make(),t=IDLE_TIERS[id];
  const a=launch(p,req(id)),b=launch(q,{...req(id),bike:true});
  assert.equal(p.tickets,10-t.tickets); assert.equal(p.itemUsage.ticket,t.tickets);
  assert.equal(a.endsAt-a.startedAt,t.hours*H);
  assert.equal(b.endsAt-b.startedAt,t.hours*H*.75);
  assert.equal(q.items.torkoalcoal,p.items.torkoalcoal-1);
  assert.equal(idleEncounterTimes(a).length,idleEncounterTimes(b).length);
  assert.ok(Math.abs(idleEncounterTimes(a).length-t.hours*60/4.5)<12);
 }
 const p=make();p.tickets=4;
 assert.throws(()=>launch(p,req("master")),/5 tickets/);
 assert.equal(p.tickets,4);
});
test("separate parties, independent ticket and resource constraints, two-slot limit",()=>{
 const p=make();launch(p,req("elite"),"first");
 assert.throws(()=>launch(p,req("master"),"duplicate"),/already on/);
 launch(p,req("master","hoenn-sky-pillar",["qa-1"]),"second");
 assert.equal(p.tickets,2);assert.equal(p.idleSecond.id,"second");
 assert.throws(()=>launch(p,req("normal","cerulean-cave",["qa-2"]),"third"),/Both/);
});
test("full time plus encounter minimum creates durable cache; previews and recall never earn one",()=>{
 for(const [tier,min] of [["elite",24],["master",36]]) {
  const p=make(),s={id:tier,idleTier:tier,endsAt:T};
  for(const [count,reason,now,result] of [[min-1,null,T,"Time completed"],[min,"Progress",T,"Time completed"],[min,"Recalled",T-1,"Recalled"],[min,null,T,"Party fainted"]]) {
   const summary={encounters:Array(count),reason:result,endedAt:now};
   earnEliteCache(p,s,summary,now,reason);
   assert.equal(summary.eliteCache,"not-earned");assert.equal(eliteCacheFor(p,s.id),null);
  }
  const summary={id:s.id,encounters:Array(min),reason:"Time completed",endedAt:T};
  earnEliteCache(p,s,summary,T,null); assert.equal(summary.eliteCache,"earned");
  p.idleSummary=summary;
  assert.throws(()=>acknowledgeIdle(p,s.id),/cache reward/);
  const before=p.research||0,r=claimEliteCache(p,{id:s.id,choice:"research"},T);
  assert.equal(p.research,before+IDLE_TIERS[tier].research);
  assert.deepEqual(claimEliteCache(p,{id:s.id,choice:"egg"},T+1),r);
  assert.equal(p.research,before+IDLE_TIERS[tier].research);
  acknowledgeIdle(p,s.id); assert.ok(p.idleSummary.acknowledged);
  assert.ok(eliteCacheFor(JSON.parse(JSON.stringify(p)),s.id).receipt);
 }
});
test("Legendary cache weekly cap resets Monday Central; cancellation/invalid/full Bag do not spend cache",()=>{
 const p=make();p.eliteExpeditionCaches={ one:{tier:"master"},two:{tier:"master"},three:{tier:"elite"}};
 const sunday=T-1;
 assert.throws(()=>claimEliteCache(p,{id:"none",choice:"egg"},sunday),/No earned/);
 const first=claimEliteCache(p,{id:"one",choice:"egg"},sunday);
 assert.equal(first.given.egg,"legendary");assert.equal(p.eliteLegendaryWeek,gameWeek(sunday));
 assert.equal(legendaryCacheAvailable(p,sunday),false);
 assert.throws(()=>claimEliteCache(p,{id:"two",choice:"egg"},sunday),/claimed this week/);
 assert.equal(p.eliteExpeditionCaches.two.receipt,undefined);
 assert.equal(legendaryCacheAvailable(p,T),true);
 assert.equal(claimEliteCache(p,{id:"two",choice:"egg"},T).given.egg,"legendary");
 p.items.rarecandy=990;
 assert.throws(()=>claimEliteCache(p,{id:"three",choice:"candies"},T),/room/);
 assert.equal(p.eliteExpeditionCaches.three.receipt,undefined);
 p.items.rarecandy=40;
 assert.equal(claimEliteCache(p,{id:"three",choice:"candies"},T).given.items.rarecandy,20);
 assert.equal(p.items.rarecandy,60);
});
test("early recall grants ordinary results but no cache and no ticket refund",()=>{
 const p=make();const s=launch(p,req("elite"));
 const now=idleEncounterTimes(s)[2];
 idleView(p,engine,now);
 assert.equal(eliteCacheFor(p,s.id),null);
 assert.equal(settleIdle(p,engine,now,"Recalled",s.id),true);
 assert.equal(p.tickets,7);
 assert.equal(p.items.escaperope,0);
 assert.equal(p.idleSummary.eliteCache,"not-earned");
 assert.ok(p.idleSummary.encounters.length>0);
 assert.equal(eliteCacheFor(p,s.id),null);
 assert.throws(()=>claimEliteCache(p,{id:s.id,choice:"research"},now),/No earned/);
});
for(const tier of ["elite","master"]) test("actual full "+tier+" settlement earns cache and preserves ordinary loot",()=>{
 const p=make();const s=launch(p,req(tier,"hoenn-sky-pillar",["qa-0","qa-1","qa-2","qa-3","qa-4"]));
 const end=s.endsAt;
 assert.equal(settleIdle(p,engine,end),true);
 assert.ok(p.idleSummary.encounters.length>=IDLE_TIERS[tier].minimum,p.idleSummary.reason);
 assert.equal(p.idleSummary.eliteCache,"earned");
 assert.ok(p.idleSummary.money>0);
 assert.equal(p.tickets,10-IDLE_TIERS[tier].tickets);
 const c=eliteCacheFor(p,s.id);assert.equal(c.tier,tier);
 const before=JSON.stringify(p); assert.equal(settleIdle(p,engine,end),false);assert.equal(JSON.stringify(p),before);
});

test("Sinnoh Champion unlocks the optional 10,000 RP project; funding is mandatory for both tiers and old saves can still start Standard",()=>{
 const g=PROJECTS.find(g=>g.id===ELITE_EXPEDITIONS_PROJECT);
 assert.equal(g.name,"Elite Expeditions");assert.equal(g.cost,10000);assert.equal(g.optionalEndgame,true);
 const p=make();p.eliteExpeditionsVersion=1;p.research=12500;delete p.oak.projects[ELITE_EXPEDITIONS_PROJECT];
 assert.ok(projectsFor(p).includes(g));assert.equal(projectLock(p,g),null);
 assert.equal(projectReady(p,g.id),false);
 for(const tier of ["elite","master"]) assert.throws(()=>launch(p,req(tier)),/10,000 RP/);
 assert.equal(p.tickets,10);
 assert.equal(launch(structuredClone(p),req("normal")).ticketCost,undefined);
 const pre=structuredClone(p);pre.regionChampions=["johto","hoenn"];pre.simulated=true;
 assert.equal(projectsFor(pre).includes(g),false);assert.throws(()=>donateResearch(pre,{id:g.id,amount:"max"}),/not open yet/);
 donateResearch(p,{id:g.id,amount:250});assert.equal(p.research,12250);assert.equal(projectReady(p,g.id),false);
 assert.throws(()=>launch(p,req("elite")),/10,000 RP/);
 donateResearch(p,{id:g.id,amount:"max"});assert.equal(p.research,2500);assert.equal(projectReady(p,g.id),true);
 assert.equal(launch(p,req("elite")).ticketCost,3);
 assert.deepEqual(["normal","elite","master"].map(eliteNominalEncounters),[53,80,106]);
});
test("guest save reload retains funding and refuses unfunded tier launch",()=>{
 const {store}=setup(); const raw=JSON.parse(store.getItem(GUEST_KEY));
 const p=make();p.research=12000;delete p.oak.projects[ELITE_EXPEDITIONS_PROJECT];raw.player=p;
 store.setItem(GUEST_KEY,JSON.stringify(raw));
 let c=createGuestClient(store);
 assert.throws(()=>c.api("idle/start",req("elite")),/10,000 RP/);
 assert.equal(c.api("lab/donate",{id:ELITE_EXPEDITIONS_PROJECT,amount:"max"}).oak.projects[ELITE_EXPEDITIONS_PROJECT],10000);
 c=createGuestClient(store);
 assert.equal(c.api("idle/start",req("master")).idleExpedition.idleTier,"master");
});

test("Elite and Master improve per-throw idle catch probability, with standard and preview-era sessions unchanged",()=>{
  assert.equal(idleTierCatchChance(0.4,1,{}),0.2);
  assert.equal(idleTierCatchChance(0.4,1,{catchMultiplier:1.25}),0.25);
  assert.ok(Math.abs(idleTierCatchChance(0.4,1,{catchMultiplier:1.5})-0.3)<1e-10);
  assert.ok(Math.abs(idleTierCatchChance(0.4,1.18,{catchMultiplier:1.5})-0.354)<1e-10);
  assert.equal(idleTierCatchChance(1,2,{catchMultiplier:1.5}),1);
  assert.equal(idleTierCatchChance(0.4,1,{catchMultiplier:99}),0.2);
  for(const tier of ["normal","elite","master"]){
    const p=make(),s=launch(p,req(tier));
    assert.equal(s.rules.catchMultiplier,tier==="normal"?undefined:tier==="elite"?1.25:1.5);
  }
});
test("deterministic actual expedition throws produce more catches with the tier boost and preserve old scheduled encounters",()=>{
  let baseCatches=0,boostedCatches=0,baseThrows=0,boostedThrows=0;
  for(let seed=13;seed<25;seed++){
    const p=make();p.items.quickball=150;
    const s=startIdle(p,{...req("master","hoenn-sky-pillar",["qa-0","qa-1","qa-2","qa-3","qa-4"]),specialBalls:{quickball:140}},T,"boost-"+seed,seed,engine.dex);
    const baseline=structuredClone(p);delete baseline.idleExpedition.rules.catchMultiplier;
    assert.deepEqual(idleEncounterTimes(s),idleEncounterTimes(baseline.idleExpedition));
    settleIdle(p,engine,s.endsAt);settleIdle(baseline,engine,s.endsAt);
    boostedCatches+=p.idleSummary.catches.length;baseCatches+=baseline.idleSummary.catches.length;
    boostedThrows+=p.idleSummary.specialBallsSpent?.quickball||0;baseThrows+=baseline.idleSummary.specialBallsSpent?.quickball||0;
  }
  assert.ok(boostedThrows>0 && baseThrows>0);
  assert.ok(boostedCatches/boostedThrows>baseCatches/baseThrows,`boosted ${boostedCatches}/${boostedThrows}, baseline ${baseCatches}/${baseThrows}`);
});
