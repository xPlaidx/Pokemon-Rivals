import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { PROJECTS } from "../shared/items.js";
import { catalog } from "../shared/game-data.js";
import { regionBadges } from "../shared/region-progress.js";
import { addEgg, incubateEgg, sellEgg } from "../shared/eggs.js";
import { ticketCapacity } from "../shared/ticket-capacity.js";
import { researchExchangeUnlock, researchExchangeView, buyResearchExchange, EXCHANGE } from "../shared/research-exchange.js";
import { boostRepeatableResearch } from "../shared/research-gain.js";
import { ensureResearch, questGoals } from "../shared/research-quests.js";
import { ensureOakRequests, oakRequestViews, claimOakRequest } from "../shared/oak-requests.js";

const now=Date.parse("2026-12-22T18:00:00Z");
function fixture(){
 const {store}=setup(), raw=JSON.parse(store.getItem(GUEST_KEY)),p=raw.player;
 Object.assign(p,{research:100000,regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["johto","hoenn","sinnoh"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),specialOrdersVersion:2,martOrderPolicy:1});
 p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon),shiny:Object.keys(catalog.pokemon).slice(0,12)};
 p.bike={rides:100};p.quests={totals:{areas:Array.from({length:14},(_,i)=>"route-"+(i+1))}};
 p.items={...p.items,shinycharm:1};p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:{}};
 return {p,store,raw};
}
const buy=(p,id,target,time=now)=>buyResearchExchange(p,{id,price:EXCHANGE.find(o=>o.id===id).price,target},time);
test("all-region funded projects unlock; earlier players cannot bypass the gate",()=>{
 const {p}=fixture();const v=researchExchangeUnlock(p);assert.equal(v.unlocked,true,JSON.stringify(v));
 const earlier=structuredClone(p);earlier.regionsOpen=["johto"];
 assert.equal(researchExchangeUnlock(earlier).unlocked,false);
 const before=structuredClone(earlier);assert.throws(()=>buy(earlier,"egg-common"),/Complete Oak/);assert.deepEqual(earlier,before);
});
test("the 25% increase only changes RP and preserves Trainer XP basis and non-RP rewards",()=>{
 assert.deepEqual(boostRepeatableResearch({research:100,money:300,tickets:2}),{research:125,money:300,tickets:2,xpBasis:100});
 assert.deepEqual(boostRepeatableResearch({money:300,xpBasis:100}),{money:300,xpBasis:100});
 assert.equal(boostRepeatableResearch({research:50}).research,65);
 const {p}=fixture();ensureResearch(p,now);
 p.quests.daily.picks=["catch"];p.quests.weekly.picks=["collector"];
 for(const period of ["daily","weekly"]){const goal=questGoals(p,period,now)[0];assert.ok(goal.rewards.research>goal.rewards.xpBasis);assert.equal(goal.rewards.research,boostRepeatableResearch({research:goal.rewards.xpBasis}).research);}
 ensureOakRequests(p,now);p.oakRequests.slots[0].reward={research:40};p.oakRequests.slots[0].value=999;p.oakRequests.slots[0].forced=true;
 const view=oakRequestViews(p,now)[0];assert.equal(view.reward.research,65);
 const rp=p.research;claimOakRequest(p,view.id,now);assert.equal(p.research,rp+65);
});
test("ordinary eggs, assisted hatch, registered family candy and daily tickets are atomic",()=>{
 const {p}=fixture();const initial=p.research;
 const oldCount=p.eggs?.list?.length||0;buy(p,"egg-common");const egg=p.eggs.list.at(-1);
 assert.equal(p.eggs.list.length,oldCount+1);assert.equal(egg.tier,"common");assert.equal(egg.special,undefined);
 assert.equal(p.research,initial-500);
 assert.equal(sellEgg(p,egg.id),100);assert.equal(p.research,initial-400);
 const e=addEgg(p,{tier:"rare",now}); incubateEgg(p,e.id,now);
 const oldRP=p.research;buy(p,"accelerator",e.id);assert.equal(e.winsDone,100);assert.equal(p.research,oldRP-1500);
 const family=researchExchangeView(p,now).families.find(f=>f.id==="Bulbasaur");assert.ok(family);
 buy(p,"family-candy",family.id);assert.equal(p.pokemonCandies[family.id],10);
 p.tickets=0;buy(p,"ticket");buy(p,"ticket");assert.equal(p.tickets,2);const rp=p.research;assert.throws(()=>buy(p,"ticket"),/limit/);assert.equal(p.research,rp);
 buy(p,"ticket",undefined,now+86400000);assert.equal(p.tickets,3);
 p.tickets=ticketCapacity(p);const before=p.research;assert.throws(()=>buy(p,"ticket",undefined,now+86400000),/full/);assert.equal(p.research,before);
});
test("BP exchange credits exactly 20, repeatably and outside the battle earnings cap",()=>{
 const {p}=fixture();p.tower={bp:67,best:20,daily:{day:"2026-12-22",bp:120}};
 const rp=p.research;
 buy(p,"battle-points");assert.equal(p.tower.bp,87);assert.equal(p.research,rp-10000);assert.equal(p.tower.daily.bp,120);
 buy(p,"battle-points");assert.equal(p.tower.bp,107);assert.equal(p.research,rp-20000);
 assert.equal(EXCHANGE.some(o=>o.group==="cosmetics"),false);
 p.research=9999;const before=structuredClone(p);assert.throws(()=>buy(p,"battle-points"),/Not enough/);assert.deepEqual(p,before);
});
test("guest exchange purchase survives reload",()=>{
 const {p,store,raw}=fixture();raw.player=p;store.setItem(GUEST_KEY,JSON.stringify(raw));
 const c=createGuestClient(store);const before=c.api("me");assert.equal(before.researchExchangeVersion,1);
 const after=c.api("lab/research-exchange",{id:"egg-common",price:500});assert.equal(after.research,before.research-500);
 assert.equal(createGuestClient(store).api("me").research,after.research);
});

test("signed-in API handles authentic exchange quotes and refuses forged prices or ineligible accounts",async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const {call,ok}=await battleRoomFixture(fn=>t.after(fn),{
   seedPlayer:(p,i)=>{if(i!==0)return;const seed=fixture().p;for(const k of ["research","regionsOpen","regionChampions","badges","trainerBattles","pokedex","bike","quests","items","oak","trainer"])p[k]=structuredClone(seed[k]);p.party[0].level=100;}
 });
 const before=await ok("me",undefined,0);assert.equal(before.researchExchangeVersion,1);
 assert.equal((await call("lab/research-exchange",{id:"egg-common",price:1},0)).status,400);
 assert.equal((await call("lab/research-exchange",{id:"egg-common",price:500},1)).status,400);
 const after=await ok("lab/research-exchange",{id:"egg-common",price:500},0);
 assert.equal(after.research,before.research-500);assert.equal(after.eggs.list.length,before.eggs.list.length+1);
 assert.equal((await ok("me",undefined,0)).research,after.research);
 const bp=await ok("lab/research-exchange",{id:"battle-points",price:10000},0);assert.equal(bp.research,after.research-10000);assert.equal(bp.tower.bp,(after.tower?.bp||0)+20);
});

test("accelerator choices use physical slots, preserve gaps, and apply to the exact egg ID",()=>{
 const {p}=fixture();
 p.eggs={list:[],counter:0,breed:{},hatched:[],shinyIncubator:true};
 const a=addEgg(p,{tier:"uncommon",now}), d=addEgg(p,{tier:"legendary",now}), c=addEgg(p,{tier:"uncommon",now}), b=addEgg(p,{tier:"rare",now});
 for(const [egg,slot] of [[a,0],[d,3],[c,2],[b,1]])incubateEgg(p,egg.id,now,slot);
 const choices=researchExchangeView(p,now).eggs;
 assert.deepEqual(choices.map(ch=>[ch.id,ch.slot]),[[a.id,0],[b.id,1],[c.id,2],[d.id,3]]);
 b.doneMs=b.needMs;
 const gaps=researchExchangeView(p,now).eggs;
 assert.deepEqual(gaps.map(ch=>ch.slot),[0,2,3]);
 const before=p.eggs.list.map(e=>[e.id,e.winsDone||0]);buy(p,"accelerator",d.id);
 assert.ok(d.winsDone>0);assert.deepEqual(p.eggs.list.filter(e=>e.id!==d.id).map(e=>[e.id,e.winsDone||0]),before.filter(([id])=>id!==d.id));
});

test("optional Elite Expeditions project never changes Exchange prerequisites",()=>{
 const {p}=fixture();p.eliteExpeditionsVersion=1;
 const funded=researchExchangeUnlock(p);assert.ok(funded.unlocked);
 delete p.oak.projects.eliteexpeditions;
 assert.deepEqual(researchExchangeUnlock(p),funded);
});
