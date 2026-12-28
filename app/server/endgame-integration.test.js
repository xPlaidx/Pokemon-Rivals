import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { PROJECTS } from "../shared/items.js";
import { regionBadges } from "../shared/region-progress.js";
import { gameDay } from "../shared/reset-clock.js";
import { startIdle, settleIdle, acknowledgeIdle } from "../shared/idle.js";
import { habitatScannerOptions, buyResearchContract, contractsUnlock } from "../shared/research-contracts.js";
import { premiumServiceAction, premiumCamp, CAMP_MILLISECONDS } from "../shared/premium-services.js";
import { eliteCacheFor, claimEliteCache } from "../shared/elite-expeditions.js";
import { idleReservationIds } from "../shared/idle-sessions.js";

const now=Date.parse("2027-01-04T06:00:00Z"), engine={Battle,dex:Dex.mod("gen4")};
function fullChampion(){
 const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
 const regions=["kanto","johto","hoenn","sinnoh"];
 Object.assign(p,{regionsOpen:regions.slice(1),regionChampions:regions,currentRegion:"sinnoh",badges:regions.flatMap(r=>regionBadges(r).map(b=>b.id)),
  research:100000,money:999999,tickets:10,balls:200,great:200,ultra:200,items:{shinycharm:3,torkoalcoal:2,escaperope:1},
  specialOrdersVersion:2,martOrderPolicy:1,pokedex:{seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon),shiny:Object.keys(catalog.pokemon).slice(0,12)},bike:{rides:100}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
 p.quests={totals:{areas:Array.from({length:14},(_,i)=>"route-"+(i+1))}};
 p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 p.party.push({...structuredClone(p.party[5]),id:"elite-spare-test"});
 p.party.push({id:"training-camp-test",species:"Bagon",level:14,xp:0,growthVersion:1,nature:"Adamant",abilitySlot:0,ivs:{hp:9,atk:10,def:11,spa:12,spd:13,spe:14},evs:{hp:4,atk:8,def:0,spa:0,spd:0,spe:0},moveIds:["rage"],learnedMoveIds:["rage"]});
 return p;
}
test("scanner, elite tiers, parallel sessions and the training camp share one consistent reservation/receipt system",()=>{
 const p=fullChampion();assert.ok(contractsUnlock(p).unlocked);
 const option=habitatScannerOptions(p).find(o=>o.locations.some(l=>l.area==="hoenn-sky-pillar"&&l.method==="land"));
 assert.ok(option,"natural eligible target at Sky Pillar");
 const location=option.locations.find(l=>l.area==="hoenn-sky-pillar"&&l.method==="land");
 buyResearchContract(p,{id:"habitat-scanner",price:5000,periodKey:gameDay(now),requestId:"scan-integrated-one",species:option.species,area:location.area,method:location.method},now,()=>0);
 premiumServiceAction(p,{action:"buy",id:"training-camp",price:150000,target:"training-camp-test",requestId:"camp-integrated-one"},now);
 assert.equal(p.research,95000);assert.equal(p.money,849999);assert.ok(idleReservationIds(p).has("training-camp-test"));
 const base={idleTier:"elite",region:location.area,method:location.method,parallel:true,balls:0,great:0,ultra:0,bike:true};
 assert.throws(()=>startIdle(p,{...base,team:["training-camp-test"]},now,"camp-illegal",1234,engine.dex),/away|already|reserved|team|available/i);
 assert.equal(p.tickets,10);assert.ok(p.researchContracts.pendingScanner);
 const s=startIdle(p,{...base,team:["qa-0","qa-1","qa-2","qa-3","qa-4"]},now,"elite-integrated",1234,engine.dex);
 assert.equal(s.idleTier,"elite");assert.equal(s.habitatScanner.species,option.species);assert.equal(p.researchContracts.pendingScanner,undefined);assert.equal(p.tickets,7);assert.equal(p.items.torkoalcoal,1);
 const other=startIdle(p,{...base,idleTier:"master",region:"sinnoh-stark-mountain",team:["elite-spare-test"],bike:false},now,"master-integrated",1235,engine.dex);
 assert.equal(other.idleTier,"master");assert.equal(other.habitatScanner,undefined);assert.equal(p.tickets,2);
 assert.equal(settleIdle(p,engine,s.endsAt),true);assert.equal(p.idleSummary.eliteCache,"earned");assert.ok(p.idleSummary.encounters.length>=24);
 const cache=eliteCacheFor(p,s.id);assert.equal(cache.tier,"elite");
 const rp=p.research;claimEliteCache(p,{id:s.id,choice:"research"},s.endsAt);assert.equal(p.research,rp+2000);
 acknowledgeIdle(p,s.id);assert.equal(p.premiumServices.camp.pokemonId,"training-camp-test");
 assert.throws(()=>premiumServiceAction(p,{action:"collect",campId:"camp-integrated-one"},now+CAMP_MILLISECONDS-1),/not ready/);
 const before=p.party.find(c=>c.id==="training-camp-test");const ivs=structuredClone(before.ivs),evs=structuredClone(before.evs);
 premiumServiceAction(p,{action:"collect",campId:"camp-integrated-one"},now+CAMP_MILLISECONDS);
 const after=p.party.find(c=>c.id==="training-camp-test");assert.equal(premiumCamp(p),null);assert.equal(after.level,50);assert.deepEqual(after.ivs,ivs);assert.deepEqual(after.evs,evs);assert.ok(!idleReservationIds(p).has(after.id));assert.ok(idleReservationIds(p).has("elite-spare-test"));
});
