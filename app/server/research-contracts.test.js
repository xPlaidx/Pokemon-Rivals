import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { PROJECTS } from "../shared/items.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { regionBadges } from "../shared/region-progress.js";
import { speciesRegion } from "../shared/species-availability.js";
import { LEGENDARY_EGG_SPECIES, caughtLegendaryEggSpecies, rewardEggSpecies } from "../shared/eggs.js";
import { gameDay, gameWeek, nextReset, nextWeekReset } from "../shared/reset-clock.js";
import { tablesFor, encounterFor } from "../shared/expeditions.js";
import { startIdle } from "../shared/idle.js";
import { contractsUnlock, researchContractsView, habitatScannerOptions, targetedRarePool, regionalLegendaryPool, buyResearchContract, consumeHabitatScanner } from "../shared/research-contracts.js";
const now=Date.parse("2026-12-22T18:00:00Z");
function fixture(){
 const {store}=setup(), raw=JSON.parse(store.getItem(GUEST_KEY)),p=raw.player;
 Object.assign(p,{research:100000,regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),specialOrdersVersion:2,martOrderPolicy:1});
 p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon),shiny:Object.keys(catalog.pokemon).slice(0,12)};
 p.bike={rides:100};p.quests={totals:{areas:Array.from({length:14},(_,i)=>"route-"+(i+1))}};
 p.items={...p.items,shinycharm:1};p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
 p.tickets=20;p.balls=200;p.great=100;p.ultra=100;
 return {p,store,raw};
}
let sequence=0;
const quote=(id,target={},time=now,requestId=`test-request-${++sequence}`)=>({id,price:{"habitat-scanner":5000,"targeted-rare-egg":6000,"regional-legendary-egg":12000}[id],requestId,...target});
const bought=(p,id,target,time=now,requestId)=>buyResearchContract(p,quote(id,target,time,requestId),time,()=>0.4);
const someScanner=p=>{
 const species=habitatScannerOptions(p).find(s=>s.species==="Pidgey");
 assert.ok(species);const place=species.locations.find(l=>l.area==="route-1"&&l.method==="land")||species.locations[0];
 return {species:species.species,area:place.area,method:place.method};
};
test("unlock requires Sinnoh Champion and current regular Oak projects",()=>{
 const {p}=fixture();assert.deepEqual(contractsUnlock(p).unlocked,true,JSON.stringify(contractsUnlock(p)));
 const earlier=structuredClone(p);earlier.regionChampions=earlier.regionChampions.filter(r=>r!=="sinnoh");earlier.trainerBattles.rival.done=earlier.trainerBattles.rival.done.filter(x=>x!=="champion-sinnoh");
 assert.equal(contractsUnlock(earlier).unlocked,false);
 const optional=structuredClone(p);optional.oak.projects.eliteexpeditions=0;assert.equal(contractsUnlock(optional).unlocked,true);
 const partial=structuredClone(p);partial.oak.projects.parallelidle=0;
 assert.equal(contractsUnlock(partial).unlocked,false);
 const copy=structuredClone(partial);assert.throws(()=>bought(partial,"targeted-rare-egg",{type:"Dragon"}),/Champion/);assert.deepEqual(partial,copy);
});
test("scanner choices reject unseen, mythicals, locked or artificial locations; one pending and durable receipt idempotency",()=>{
 const {p}=fixture();const options=habitatScannerOptions(p);assert.ok(options.length>100);
 assert.ok(!options.some(s=>LEGENDARY_EGG_SPECIES.includes(s.species)));
 const t=someScanner(p),q=quote("habitat-scanner",t);
 const copy=structuredClone(p);
 assert.throws(()=>buyResearchContract(p,{...q,area:"missing"},now),/eligible/);assert.deepEqual(p,copy);
 const unseen=structuredClone(p);unseen.pokedex.seen=[];unseen.pokedex.caught=[]; // tests gate first; direct option list still filters unseen
 assert.equal(habitatScannerOptions(unseen).length,0);
 assert.throws(()=>bought(p,"habitat-scanner",{species:"Mew",area:t.area,method:t.method}),/eligible/);
 const rp=p.research,receipt=buyResearchContract(p,q,now);
 assert.equal(p.research,rp-5000);assert.equal(p.researchContracts.pendingScanner.species,t.species);
 assert.equal(receipt.status,"pending");assert.equal(buyResearchContract(p,q,now),receipt);assert.equal(p.research,rp-5000);
 assert.throws(()=>buyResearchContract(p,{...q,method:"surf"},now),/already been used/);
 assert.throws(()=>bought(p,"habitat-scanner",t),/active Habitat Scanner/);
 assert.equal(researchContractsView(p,now).scannerOptions.length,0);
 const day2=nextReset(now)+1000;assert.equal(buyResearchContract(p,{...q,periodKey:gameDay(now)},day2),receipt);assert.equal(p.research,rp-5000);
 let carry=researchContractsView(p,day2);assert.equal(carry.pendingScanner.species,t.species);assert.equal(carry.receipts[0].status,"pending");
 assert.throws(()=>bought(p,"habitat-scanner",t,day2),/active Habitat Scanner/);
 consumeHabitatScanner(p,{id:"tomorrow-use",region:t.area,method:t.method},day2);bought(p,"habitat-scanner",t,day2);assert.equal(p.research,rp-10000);
});
test("a scanner is attached only once after an eligible idle start and stays attached through reset",()=>{
 const {p}=fixture();const t=someScanner(p);bought(p,"habitat-scanner",t);
 const mismatched={region:"route-2",method:"land",id:"wrong"};assert.equal(consumeHabitatScanner(p,mismatched,now),null);
 assert.ok(p.researchContracts.pendingScanner);
 const before=structuredClone(p);
 assert.throws(()=>startIdle(p,{region:t.area,method:t.method,balls:999999,team:[p.teamIds[0]]},now,"rejected",1),/allowance/);
 assert.deepEqual(p.researchContracts,before.researchContracts);
 const session=startIdle(p,{region:t.area,method:t.method,balls:0,great:0,ultra:0,team:[p.teamIds[0]]},now,"matched",1234);
 assert.equal(session.habitatScanner.species,t.species);assert.equal(p.researchContracts.pendingScanner,undefined);
 assert.equal(p.researchContracts.receipts[0].status,"used");
 assert.equal(consumeHabitatScanner(p,{region:t.area,method:t.method},now),null);
 assert.equal(session.habitatScanner.species,t.species);assert.equal(researchContractsView(p,nextReset(now)+1).receipts[0].status,"used");
 bought(p,"habitat-scanner",t,now);assert.ok(p.researchContracts.pendingScanner);assert.equal(p.researchContracts.receipts.length,2);
});
test("night-only scanner remains active on a daytime departure; paid scanner persists across Central midnight",()=>{
 const {p}=fixture();p.tzOffset=360;
 const option=habitatScannerOptions(p).find(s=>s.species==="Ariados")?.locations.find(l=>l.area==="sinnoh-route-229"&&l.times?.length===1&&l.times[0]==="night");
 assert.ok(option);
 const t={species:"Ariados",area:option.area,method:option.method};
 bought(p,"habitat-scanner",t);const session={id:"day-only",region:t.area,method:t.method};
 assert.equal(consumeHabitatScanner(p,session,now,[now]),null);assert.equal(session.habitatScanner,undefined);
 assert.ok(p.researchContracts.pendingScanner);
 const later=Date.parse("2026-12-23T04:00:00Z"); // 10 PM Central
 assert.ok(consumeHabitatScanner(p,{id:"night",region:t.area,method:t.method},later,[later]));
 assert.equal(p.researchContracts.pendingScanner,undefined);
});
test("scanner doubles relative natural slot weight exactly, without replacing or forcing other encounters",()=>{
 const {p}=fixture();const t=someScanner(p),table=tablesFor(t.area,t.method,undefined,p)[0];
 const normal=table.slots.reduce((a,s)=>a+s.weight,0),extra=table.slots.filter(s=>s.species===t.species).reduce((a,s)=>a+s.weight,0);assert.ok(extra>0);
 const bounds=[];encounterFor(t.area,max=>{bounds.push(max);return 0;},{method:t.method,player:p});
 const weighted=[];encounterFor(t.area,max=>{weighted.push(max);return 0;},{method:t.method,player:p,weightSpecies:t.species});
 assert.equal(bounds[1],normal);assert.equal(weighted[1],normal+extra);
 const other=table.slots.find(s=>s.species!==t.species);assert.ok(other);
 const draw=table.slots.slice(0,table.slots.indexOf(other)).reduce((a,s)=>a+s.weight*(s.species===t.species?2:1),0);
 let i=0;assert.equal(encounterFor(t.area,max=>i++===1?draw:0,{method:t.method,player:p,weightSpecies:t.species}).species,other.species);
 const unrelated=[];encounterFor(t.area,max=>{unrelated.push(max);return 0;},{method:t.method,player:p,weightSpecies:"Arceus"});
 assert.equal(unrelated[1],normal);
});
test("targeted Rare eggs follow exact type pool and are repeatable immediately, no guaranteed shiny or special",()=>{
 const {p}=fixture();const rp=p.research, before=p.eggs?.list?.length||0;
 assert.ok(targetedRarePool(p,"Dragon").length);
 bought(p,"targeted-rare-egg",{type:"Dragon"});bought(p,"targeted-rare-egg",{type:"Steel"});
 assert.equal(p.eggs.list.length,before+2);
 for(const [i,type] of ["Dragon","Steel"].entries()){
  const e=p.eggs.list[before+i];assert.equal(e.tier,"rare");assert.equal(e.source,"reward");assert.ok(speciesData(e.species).types.includes(type));
  assert.ok(rewardEggSpecies(p,"rare").includes(e.species));assert.equal(e.special,undefined);assert.equal(e.shiny,undefined);
 }
 assert.equal(p.research,rp-12000);
 bought(p,"targeted-rare-egg",{type:"Dragon"},now);assert.equal(p.eggs.list.length,before+3);assert.equal(p.research,rp-18000);
 const oldQuote={...quote("targeted-rare-egg",{type:"Dragon"},now),periodKey:gameWeek(now)};buyResearchContract(p,oldQuote,nextWeekReset(now)+1000);assert.equal(p.eggs.list.length,before+4);
});
test("regional Legendary egg is actual previously caught Legendary/Mythical, native region, repeatable immediately",()=>{
 const {p}=fixture();p.pokedex.caught=p.pokedex.caught.filter(id=>!LEGENDARY_EGG_SPECIES.includes(speciesData(id)?.name)||speciesData(id)?.name==="Rayquaza");
 const pool=regionalLegendaryPool(p,"hoenn");assert.deepEqual(pool,["Rayquaza"]);
 assert.equal(regionalLegendaryPool(p,"johto").length,0);
 const c=structuredClone(p);assert.throws(()=>bought(p,"regional-legendary-egg",{region:"johto"}),/previously caught/);assert.deepEqual(p,c);
 const rp=p.research;bought(p,"regional-legendary-egg",{region:"hoenn"});const egg=p.eggs.list.at(-1);
 assert.equal(egg.species,"Rayquaza");assert.equal(speciesRegion(egg.species),"hoenn");assert.ok(caughtLegendaryEggSpecies(p).includes(egg.species));
 assert.equal(egg.tier,"legendary");assert.equal(egg.special,undefined);assert.equal(egg.shiny,undefined);assert.equal(p.research,rp-12000);
 bought(p,"regional-legendary-egg",{region:"hoenn"});assert.equal(p.research,rp-24000);assert.equal(p.eggs.list.at(-1).species,"Rayquaza");
});
test("forged price, malformed target, insufficient RP and activity locks are atomic",()=>{
 const {p}=fixture();p.research=1000;let before=structuredClone(p);
 assert.throws(()=>bought(p,"targeted-rare-egg",{type:"Dragon"}),/Not enough/);assert.deepEqual(p,before);
 p.research=100000;before=structuredClone(p);
 assert.throws(()=>buyResearchContract(p,{...quote("targeted-rare-egg",{type:"Dragon"}),price:1},now),/changed/);assert.deepEqual(p,before);
 assert.throws(()=>bought(p,"targeted-rare-egg",{type:"Fairy"}),/eligible/);assert.deepEqual(p,before);
 p.gymRun={active:true};before=structuredClone(p);assert.throws(()=>bought(p,"targeted-rare-egg",{type:"Dragon"}),/activity/);assert.deepEqual(p,before);
});
test("guest API persists debit, egg, receipt and replay safety",()=>{
 const {p,store,raw}=fixture();raw.player=p;store.setItem(GUEST_KEY,JSON.stringify(raw));
 const c=createGuestClient(store),initial=c.api("me");assert.equal(initial.researchContractsVersion,1);
 const q=quote("targeted-rare-egg",{type:"Dragon"},Date.now());
 const after=c.api("lab/research-contract",q);assert.equal(after.research,initial.research-6000);assert.equal(after.eggs.list.length,initial.eggs.list.length+1);
 const reload=createGuestClient(store);const replay=reload.api("lab/research-contract",q);assert.equal(replay.research,after.research);assert.equal(replay.eggs.list.length,after.eggs.list.length);
 assert.equal(replay.researchContracts.receipts.length,1);
});
test("old accepted request remains idempotent after more than 200 receipts and midnight",()=>{
 const {p}=fixture();const q=quote("targeted-rare-egg",{type:"Dragon"});buyResearchContract(p,q,now);
 const first=p.researchContracts.receipts[0],rp=p.research,count=p.eggs.list.length;
 for(let n=0;n<205;n++)p.researchContracts.receipts.push({...first,requestId:`historical-${n}`});
 bought(p,"targeted-rare-egg",{type:"Dragon"});assert.equal(p.researchContracts.receipts.length,207);
 const before=p.research;assert.equal(buyResearchContract(p,q,nextReset(now)+1),first);assert.equal(p.research,before);assert.equal(p.eggs.list.length,count+1);
});
test("signed-in API validates quotes, unlock gates, receipts and actual egg grant",async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const {call,ok}=await battleRoomFixture(fn=>t.after(fn),{
   seedPlayer:(p,i)=>{if(i!==0)return;const seed=fixture().p;for(const k of ["research","regionsOpen","regionChampions","badges","trainerBattles","pokedex","bike","quests","items","oak","trainer"])p[k]=structuredClone(seed[k]);p.party[0].level=100;}
 });
 const before=await ok("me",undefined,0);assert.equal(before.researchContractsVersion,1);
 const q=quote("targeted-rare-egg",{type:"Dragon"},Date.now());
 assert.equal((await call("lab/research-contract",{...q,price:1},0)).status,400);
 assert.equal((await call("lab/research-contract",q,1)).status,400);
 const after=await ok("lab/research-contract",q,0);assert.equal(after.research,before.research-6000);assert.equal(after.eggs.list.length,before.eggs.list.length+1);
 const replay=await ok("lab/research-contract",q,0);assert.equal(replay.research,after.research);assert.equal(replay.eggs.list.length,after.eggs.list.length);
 const saved=await ok("me",undefined,0);assert.equal(saved.researchContracts.receipts.length,1);
});
