import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY,createGuestClient} from "../src/guest.js";
import {PREMIUM_OFFERS,CAMP_MILLISECONDS,premiumServiceAction,premiumEquipped,premiumReason} from "../shared/premium-services.js";
import {idleReservationIds,idleAwayIds} from "../shared/idle-sessions.js";
import {applyParty,releasePokemon} from "../shared/storage.js";
import {manageMoves,ownedMoves} from "../shared/pokemon-growth.js";
import {friendPool} from "../shared/friend-battle.js";
import {tradeBlock} from "../shared/trades.js";
import {depositDaycare} from "../shared/eggs.js";
import {useGrowthItem,PROJECTS} from "../shared/items.js";
import {usePokemonCandy,releaseForResearch} from "../shared/oak-research.js";
import {startIdle} from "../shared/idle.js";
import {towerEntryProblem} from "../shared/battle-tower.js";
import {tournamentTeam} from "../shared/world-tournament.js";
const now=Date.parse("2026-12-22T18:00:00Z");
let n=0;
const purchase=(id,target=null,requestId=`purchase-${++n}`)=>({action:"buy",id,target,requestId,price:PREMIUM_OFFERS.find(o=>o.id===id).price});
const seedMon=p=>({...structuredClone(p.party[0]),id:"camp-test-mon",species:"Bagon",level:21,xp:0,growthVersion:1,nickname:"Bagon Camp",ivs:{hp:13,atk:17,def:20,spa:11,spd:9,spe:29},evs:{hp:10,atk:3,def:2,spa:0,spd:0,spe:15},ability:"Rock Head",abilitySlot:0,nature:"Adamant",moveIds:["bite","leer","rage","headbutt"],learnedMoveIds:["bite","leer","rage","headbutt"]});
function fixture(){
 const {store}=setup(),raw=JSON.parse(store.getItem(GUEST_KEY)),p=raw.player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],money:950000,ultra:200,items:{...p.items,hyperpotion:0,revive:0}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
 const c=seedMon(p);p.party.push(c);
 return {p,c,store,raw};
}
test("crate champion gate, exact inventory, reservation room, atomic failure and retry",()=>{
 const {p}=fixture();const before=structuredClone(p);
 const q=purchase("supply-crate");premiumServiceAction(p,q,now);
 assert.equal(p.money,before.money-110000);assert.equal(p.ultra,before.ultra+100);assert.equal(p.items.hyperpotion,10);assert.equal(p.items.revive,5);
 const once=structuredClone(p);premiumServiceAction(p,q,now);assert.deepEqual(p,once);
 p.ultra=900;const capped=structuredClone(p);premiumServiceAction(p,purchase("supply-crate"),now);assert.equal(p.ultra,999);assert.equal(p.money,capped.money-110000);
 p.ultra=850;p.idleExpedition={id:"idle",ultra:60};const reserved=structuredClone(p);premiumServiceAction(p,purchase("supply-crate"),now);assert.equal(p.ultra,939);assert.equal(p.money,reserved.money-110000);assert.deepEqual(p.idleExpedition,reserved.idleExpedition);
 p.items.hyperpotion=999;p.items.revive=999;const full=structuredClone(p);premiumServiceAction(p,purchase("supply-crate"),now);assert.equal(p.money,full.money-110000);assert.deepEqual(p.items,full.items);assert.equal(p.ultra,full.ultra);
 delete p.idleExpedition;p.ultra=100;p.money=100;const poor=structuredClone(p);assert.throws(()=>premiumServiceAction(p,purchase("supply-crate"),now),/Not enough/);assert.deepEqual(p,poor);
 p.money=950000;p.regionChampions=[];p.trainerBattles.rival.done=[];const early=structuredClone(p);assert.throws(()=>premiumServiceAction(p,purchase("supply-crate"),now),/Sinnoh Champion/);assert.deepEqual(p,early);
});
test("camp is one-slot, rejects party/daycare/idle/live reservations, preserves Pokémon and level-up moves",()=>{
 const {p,c}=fixture();let snapshot=structuredClone(p);
 assert.throws(()=>premiumServiceAction(p,purchase("training-camp",p.teamIds[0]),now),/below|Collection/);assert.deepEqual(p,snapshot);
 p.daycare={pairs:[{a:c.id}]};assert.throws(()=>premiumServiceAction(p,purchase("training-camp",c.id),now),/eligible|Day Care/);delete p.daycare;
 p.idleExpedition={id:"idle",team:[{id:c.id}],away:[c.id]};assert.throws(()=>premiumServiceAction(p,purchase("training-camp",c.id),now),/eligible|away/);delete p.idleExpedition;
 assert.throws(()=>premiumServiceAction(p,purchase("training-camp",c.id),now,{reservedIds:new Set([c.id])}),/reserved/);
 const q=purchase("training-camp",c.id);const old=structuredClone(c);
 premiumServiceAction(p,q,now);assert.equal(p.money,800000);assert.equal(p.premiumServices.camp.endsAt,now+CAMP_MILLISECONDS);
 assert.ok(idleReservationIds(p).has(c.id));assert.ok(idleAwayIds(p).has(c.id));
 assert.throws(()=>applyParty(p,[p.teamIds[0],c.id]),/Training Camp/);
 assert.throws(()=>releasePokemon(p,[c.id]),/Training Camp/);
 assert.throws(()=>manageMoves(p,{id:c.id,order:c.moveIds}),/Training Camp/);
 assert.ok(tradeBlock(p,c.id));assert.ok(!friendPool(p,"collection").some(x=>x.id===c.id));
 p.items.rarecandy=5;p.pokemonCandies={Bagon:5};
 assert.throws(()=>useGrowthItem(p,c.id,"rarecandy"),/available/);
 assert.throws(()=>usePokemonCandy(p,{id:c.id,stat:"atk",quantity:1}),/busy/);
 assert.throws(()=>releaseForResearch(p,[c.id]),/expedition/);
 p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:{}};
 assert.throws(()=>depositDaycare(p,c.id,0,now),/expedition|research/);
 assert.throws(()=>startIdle(p,{region:"route-1",method:"land",team:[c.id],balls:0},now),/expedition/);
 const contenders=[c.id,...p.teamIds.slice(0,2)];for(const m of p.party)if(m.id!==c.id)m.heldItem=null;
 assert.match(towerEntryProblem(p,contenders,now),/training camp/);
 assert.throws(()=>tournamentTeam(p,contenders,undefined,3),/available|collection|Pokémon/);
 assert.throws(()=>premiumServiceAction(p,purchase("training-camp",c.id),now),/occupied/);
 assert.throws(()=>premiumServiceAction(p,{action:"collect",campId:q.requestId},now+CAMP_MILLISECONDS-1),/not ready/);
 premiumServiceAction(p,{action:"collect",campId:q.requestId},now+CAMP_MILLISECONDS);
 assert.equal(c.level,50);assert.equal(c.xp,0);assert.equal(c.species,old.species);assert.equal(c.nature,old.nature);assert.equal(c.ability,old.ability);assert.deepEqual(c.ivs,old.ivs);assert.deepEqual(c.evs,old.evs);assert.deepEqual(c.moveIds,old.moveIds);
 assert.ok(c.pendingMoves.length>0);assert.ok(c.learnedMoveIds.length>old.learnedMoveIds.length);assert.ok(!idleReservationIds(p).has(c.id));assert.ok(p.party.includes(c));
 const done=structuredClone(p);assert.throws(()=>premiumServiceAction(p,{action:"collect",campId:q.requestId},now+CAMP_MILLISECONDS),/already/);assert.deepEqual(p,done);
 premiumServiceAction(p,q,now+CAMP_MILLISECONDS);assert.deepEqual(p,done);
});
test("cosmetics are one-time and toggle without affecting training or BP",()=>{
 const {p}=fixture();p.tower={bp:42};for(const id of ["platinum-card","legendary-gallery","hall-of-legends"]){
  p.money=999999;const q=purchase(id);premiumServiceAction(p,q,now);assert.equal(p.money,999999-q.price);assert.equal(p.tower.bp,42);assert.ok(premiumEquipped(p,id));assert.throws(()=>premiumServiceAction(p,purchase(id),now),/owned/);
  premiumServiceAction(p,{action:"equip",id,enabled:false},now);assert.equal(premiumEquipped(p,id),false);
  const money=p.money;premiumServiceAction(p,{action:"equip",id,enabled:true},now);assert.ok(premiumEquipped(p,id));assert.equal(p.money,money);
 }
});
test("guest route persists crate, camp, and cosmetics across reloads",()=>{
 const {p,c,store,raw}=fixture();raw.player=p;store.setItem(GUEST_KEY,JSON.stringify(raw));
 let client=createGuestClient(store),before=client.api("me");assert.equal(before.premiumServicesVersion,1);
 const crate=client.api("mart/premium",purchase("supply-crate"));assert.equal(crate.money,before.money-110000);
 const camp=client.api("mart/premium",purchase("training-camp",c.id));assert.equal(camp.premiumServices.camp.pokemonId,c.id);
 client=createGuestClient(store);assert.equal(client.api("me").premiumServices.camp.pokemonId,c.id);
 const card=client.api("mart/premium",purchase("platinum-card"));assert.ok(premiumEquipped(card,"platinum-card"));
});
test("authenticated server route validates quotes, locks early players and persists exact purchase",async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const {call,ok}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:(p,i)=>{
  if(i!==0)return;const st=fixture().p;for(const k of ["money","ultra","items","regionsOpen","regionChampions","trainerBattles"])p[k]=structuredClone(st[k]);p.party.push(seedMon(p));
 }});
 const before=await ok("me",undefined,0);assert.equal(before.premiumServicesVersion,1);
 assert.equal((await call("mart/premium",{...purchase("supply-crate"),price:1},0)).status,400);
 assert.equal((await call("mart/premium",purchase("supply-crate"),1)).status,400);
 const q=purchase("supply-crate");const after=await ok("mart/premium",q,0);
 assert.equal(after.money,before.money-110000);assert.equal(after.ultra,before.ultra+100);
 assert.equal((await ok("mart/premium",q,0)).money,after.money);
 const camp=await ok("mart/premium",purchase("training-camp","camp-test-mon"),0);assert.equal(camp.premiumServices.camp.pokemonId,"camp-test-mon");
 assert.equal((await call("party",{ids:[before.teamIds[0],"camp-test-mon"]},0)).status,400);
 assert.equal((await call("mart/premium",{action:"collect",campId:camp.premiumServices.camp.id},0)).status,400);
});
