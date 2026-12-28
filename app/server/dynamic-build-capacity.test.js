import test from "node:test";
import assert from "node:assert/strict";
import { buildCapacity, ensureBuildCapacity, saveBuild, deleteBuild, pruneBuilds, saveBuildPlan, saveBuildTeam } from "../shared/builds.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

function seed(p,count) {
  const mon=p.party[0];
  p.builds=Array.from({length:count},(_,i)=>({id:"build-"+i,pokemonId:mon.id,name:"Preset "+i,item:null,moves:[mon.moveIds[0]]}));
  delete p.buildCapacity;
  return p;
}
const make=count=>seed(JSON.parse(setup().store.getItem(GUEST_KEY)).player,count);
const data=p=>({pokemonId:p.party[0].id,name:"Extra",item:null,moves:[p.party[0].moveIds[0]]});

test("start with 60; reach 50, 60, 70 and grow by ten before running out; never shrink",()=>{
  const p=make(49);
  assert.equal(buildCapacity(p),60);
  ensureBuildCapacity(p);assert.equal(p.buildCapacity,60);
  saveBuild(p,data(p));assert.equal(p.builds.length,50);assert.equal(p.buildCapacity,70);
  for(let n=0;n<10;n++)saveBuild(p,data(p));
  assert.equal(p.builds.length,60);assert.equal(p.buildCapacity,80);
  for(let n=0;n<10;n++)saveBuild(p,data(p));
  assert.equal(p.builds.length,70);assert.equal(p.buildCapacity,90);
  const old=structuredClone(p.builds[0]);
  saveBuild(p,{...data(p),id:old.id,name:"Renamed"});
  assert.equal(p.builds.length,70);assert.equal(p.buildCapacity,90);
  for(const b of p.builds.slice(0,50))deleteBuild(p,b.id);
  assert.equal(p.builds.length,20);assert.equal(p.buildCapacity,90);
  p.party.shift();pruneBuilds(p);assert.equal(p.builds.length,0);assert.equal(p.buildCapacity,90);
  assert.equal(buildCapacity(make(0)),60);
  const oldSave=make(125);ensureBuildCapacity(oldSave);assert.equal(oldSave.buildCapacity,140);
});
test("invalid create doesn't delete builds, old over-limit saves keep all IDs, and AI team save crosses a threshold atomically",()=>{
  const p=make(59);ensureBuildCapacity(p);
  const existing=structuredClone(p.builds);
  assert.throws(()=>saveBuild(p,{...data(p),moves:["definitely-not-a-move"]}),/currently available/);
  assert.deepEqual(p.builds,existing);
  const plan={kind:"team",name:"Expansion team",requestId:"b".repeat(32),slots:p.party.slice(1,3).map((mon,i)=>({pokemonId:mon.id,name:"New "+i,item:null,moves:[mon.moveIds[0]]}))};
  saveBuildPlan(p,plan);
  assert.equal(p.builds.length,61);assert.equal(p.buildCapacity,80);assert.equal(p.buildTeams.length,1);
  assert.deepEqual(p.builds.slice(0,59),existing);
  saveBuildPlan(p,plan);assert.equal(p.builds.length,61);
  const q=make(59);ensureBuildCapacity(q);
  const snapshot=structuredClone(q);
  assert.throws(()=>saveBuildPlan(q,{...plan,slots:[plan.slots[0],{...plan.slots[1],moves:["invalid"]}]}),/currently available/);
  assert.deepEqual(q,snapshot);
  for(let i=0;i<20;i++)saveBuildTeam(q,{name:"Team "+i,slots:[{pokemonId:q.party[0].id}]});
  assert.throws(()=>saveBuildTeam(q,{name:"Team 21",slots:[{pokemonId:q.party[0].id}]}),/20 teams/);
});
test("guest saves grow, maintain saved capacity after deletion, and load another account independently",()=>{
  const {store}=setup(),state=JSON.parse(store.getItem(GUEST_KEY));seed(state.player,59);store.setItem(GUEST_KEY,JSON.stringify(state));
  let client=createGuestClient(store),p=client.api("me");
  assert.equal(p.buildCapacity,70);assert.equal(p.builds.length,59);
  p=client.api("builds/save",data(p));assert.equal(p.buildCapacity,80);
  p=client.api("builds/save",data(p));assert.equal(p.builds.length,61);
  p=client.api("builds/delete",{id:p.builds[0].id});assert.equal(p.buildCapacity,80);
  client=createGuestClient(store);assert.equal(client.api("me").buildCapacity,80);
  assert.equal(setup().client.api("me").buildCapacity,60);
});
test("actual account API migrates each player's capacity, accepts save above 60, and persists delete",async t=>{
  const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){if(i===0)seed(p,59);}});
  assert.equal((await fixture.ok("me",undefined,1)).buildCapacity,60);
  let p=await fixture.ok("me",undefined,0);assert.equal(p.buildCapacity,70);assert.equal(p.expandableBuilds,1);
  const old=p.builds.map(b=>b.id);
  // The server owns the capacity; any client-supplied value is ignored.
  p=await fixture.ok("builds/save",{...data(p),buildCapacity:999999},0);
  assert.equal(p.buildCapacity,80);assert.equal(p.builds.length,60);
  p=await fixture.ok("builds/save",data(p),0);assert.equal(p.builds.length,61);
  assert.deepEqual(p.builds.slice(0,59).map(b=>b.id),old);
  p=await fixture.ok("builds/delete",{id:p.builds.at(-1).id},0);assert.equal(p.buildCapacity,80);
  assert.equal((await fixture.ok("me",undefined,0)).buildCapacity,80);
  assert.equal((await fixture.ok("me",undefined,1)).buildCapacity,60);
});
