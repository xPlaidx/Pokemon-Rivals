import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { allocateActiveEVs } from "../shared/ev-allocation.js";
import { addTrainedEVs, currentBuildTraining, EV_KEYS, trainedEVs } from "../shared/build-training.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { applyBuild, saveBuild } from "../shared/builds.js";
import { createGuestClient,GUEST_KEY } from "../src/guest.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const dex=Dex.mod("gen4");
const bank=Object.fromEntries(EV_KEYS.map(k=>[k,252]));
const spread={hp:252,atk:0,def:4,spa:0,spd:0,spe:252};
const first={hp:0,atk:252,def:4,spa:0,spd:0,spe:252};
const mon=(more={})=>({id:"a",species:"Heracross",level:50,ability:"Swarm",nature:"Jolly",evs:first,trainedEvs:bank,moveIds:["closecombat"],...more});
test("active EV allocation preserves the earned bank, builds, traits and condition",()=>{
 const c=mon(), p={party:[c],teamIds:[c.id]};
 const oldMax=valuesFor(c,dex).stats.hp;
 c.cond={hp:50,maxhp:oldMax,at:123,pp:{closecombat:2},status:"brn"};
 const b=saveBuild(p,{pokemonId:c.id,name:"Speed",moves:["closecombat"],training:currentBuildTraining(c)});
 const oldBuild=structuredClone(b);
 allocateActiveEVs(p,c.id,spread,dex);
 assert.deepEqual(c.evs,spread);assert.deepEqual(trainedEVs(c),bank);
 assert.equal(c.cond.hp,50);assert.equal(c.cond.maxhp,valuesFor(c,dex).stats.hp);
 assert.equal(c.cond.at,123);assert.deepEqual(c.cond.pp,{closecombat:2});
 assert.equal(c.cond.status,"brn");assert.equal(c.nature,"Jolly");assert.equal(c.ability,"Swarm");
 assert.deepEqual(b,oldBuild);assert.deepEqual(applyBuild(p,c,b.id).evs,first);
 c.cond.hp=0; allocateActiveEVs(p,c.id,first,dex);assert.equal(c.cond.hp,0);
});
test("unearned EVs, excess totals, malformed requests and unavailable Pokémon are rejected atomically",()=>{
 const c=mon({trainedEvs:first}),p={party:[c],teamIds:[c.id]};
 const snap=structuredClone(c);
 for(const bad of [null,[],{...first,hp:1},{...first,spe:-1},{...first,def:1.25},{...first,spa:"0"}, {...first,spe:253}])assert.throws(()=>allocateActiveEVs(p,c.id,bad,dex));
 assert.deepEqual(c,snap);
 c.trainedEvs=bank;
 assert.throws(()=>allocateActiveEVs(p,c.id,{...first,hp:3},dex),/510/);
 assert.throws(()=>allocateActiveEVs(p,"not-owned",first,dex),/Choose/);
 for(const field of ["gymRun","leagueRun"]){p[field]={active:true};assert.throws(()=>allocateActiveEVs(p,c.id,first,dex),/Finish/);delete p[field];}
 p.encounter={};assert.throws(()=>allocateActiveEVs(p,c.id,first,dex),/Finish/);delete p.encounter;
 p.idleExpedition={team:[{id:c.id}]};assert.throws(()=>allocateActiveEVs(p,c.id,first,dex),/home/);delete p.idleExpedition;
 p.daycare={pairs:[{a:c.id,b:null}]};assert.throws(()=>allocateActiveEVs(p,c.id,first,dex),/home/);
});
test("manual spread stays pinned while new training goes to the bank; new Pokémon retain automatic allocation",()=>{
 const c=mon({trainedEvs:undefined}),p={party:[c]};
 allocateActiveEVs(p,c.id,{...first,spe:0},dex);
 assert.equal(trainedEVs(c).spe,252);
 assert.equal(addTrainedEVs(c,"hp",10),10);assert.equal(trainedEVs(c).hp,10);assert.equal(c.evs.hp,0);
 const fresh=mon({evs:{},trainedEvs:undefined});addTrainedEVs(fresh,"hp",10);assert.equal(fresh.evs.hp,10);
});

test("signed player API validates active allocation, persists it, and independently retains a build",async t=>{
 const fx=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.party[0].trainedEvs={...bank};p.party[0].evs={...first};}});
 const health=await fx.ok("health");assert.equal(health.activeEVAllocation,1);
 let me=await fx.ok("me",undefined,0);
 assert.equal(me.activeEVAllocation,1);const c=me.party[0];
 const training=currentBuildTraining(c);
 me=await fx.ok("builds/save",{pokemonId:c.id,name:"Pinned",moves:["tackle"],item:null,training},0);
 const saved=structuredClone(me.builds);
 const bad=await fx.call("pokemon/ev-allocation",{id:c.id,evs:{...spread,atk:3}},0);assert.equal(bad.status,400);
 const other=await fx.call("pokemon/ev-allocation",{id:c.id,evs:spread},1);assert.equal(other.status,400);
 me=await fx.ok("pokemon/ev-allocation",{id:c.id,evs:spread},0);
 assert.deepEqual(me.party[0].evs,spread);assert.deepEqual(me.party[0].trainedEvs,bank);
 assert.deepEqual(me.builds,saved);
 const reload=await fx.ok("me",undefined,0);assert.deepEqual(reload.party[0].evs,spread);assert.deepEqual(reload.builds,saved);
});
test("guest allocation persists across guest-client reload",()=>{
 const map=new Map(),store={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const c=createGuestClient(store);c.start("Bulbasaur");
 const state=JSON.parse(store.getItem(GUEST_KEY));const m=state.player.party[0];
 m.trainedEvs={...bank};m.evs={...first};state.player.starterPending=false;state.player.rivalPending=false;store.setItem(GUEST_KEY,JSON.stringify(state));
 const fresh=createGuestClient(store);
 const me=fresh.api("pokemon/ev-allocation",{id:m.id,evs:spread});assert.equal(me.activeEVAllocation,1);
 assert.deepEqual(me.party[0].evs,spread);assert.deepEqual(me.party[0].trainedEvs,bank);
 assert.deepEqual(createGuestClient(store).api("me").party[0].evs,spread);
});
