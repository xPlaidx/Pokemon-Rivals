import test from "node:test";
import assert from "node:assert/strict";
import { BOX_SIZE, collectionSlots, storageSlots, ensureBoxStorage, reorderBoxes, releasePokemon, planStorageDrop, applyParty, assertBoxLayoutRevision } from "../shared/storage.js";
const make=n=>{
 const ids=Array.from({length:n},(_,i)=>"m"+i);
 return { party:["lead",...ids].map(id=>({id,species:"Bulbasaur"})),teamIds:["lead"],boxSlots:ids,boxNames:{0:"First",1:"Second"}};
};
test("expand by five only when five non-full boxes remain, then never shrink",()=>{
 const p=make(24*25-1);ensureBoxStorage(p);assert.equal(p.boxCapacity,30);
 p.party.push({id:"new"});ensureBoxStorage(p);assert.equal(p.boxCapacity,35);
 ensureBoxStorage(p);assert.equal(p.boxCapacity,35);
 for(let i=0;i<120;i++)p.party.push({id:"next"+i});
 ensureBoxStorage(p);assert.equal(p.boxCapacity,40);
 releasePokemon(p,["new","m0"]);assert.equal(p.boxCapacity,40);
 assert.equal(collectionSlots(p).length,40*24);
});
test("full box count rather than occupied count determines expansion",()=>{
 const p=make(24*25);p.boxSlots=Array.from({length:30*24},(_,i)=>i%24===23?null:p.boxSlots.shift()??null);
 ensureBoxStorage(p);assert.ok(p.boxCapacity>=30); // any missing specimens are rehomed
 const q=make(23*30);q.boxSlots=Array.from({length:30*24},(_,i)=>i%24===23?null:q.boxSlots.shift()??null);
 ensureBoxStorage(q);assert.equal(q.boxCapacity,30);
});
test("reorder keeps each block, original name, holes and party; revision detects stale edit",()=>{
 const p=make(24*25);ensureBoxStorage(p);
 const before=collectionSlots(p),order=Array.from({length:35},(_,i)=>i);
 order.splice(0,0,order.splice(1,1)[0]);
 reorderBoxes(p,order,0);
 assert.equal(p.boxNames[0],"Second");assert.equal(p.boxNames[1],"First");
 assert.deepEqual(p.boxSlots.slice(0,24),before.slice(24,48));assert.deepEqual(p.teamIds,["lead"]);
 assert.throws(()=>assertBoxLayoutRevision(p,0),/changed/);
 assert.throws(()=>reorderBoxes(p,order,0),/changed/);
 assert.throws(()=>reorderBoxes(p,[0,1,1],1),/exactly once/);
 const plan=planStorageDrop(p,"m0","box",24*34+1);
 assert.equal(plan.boxLayoutRevision,1);applyParty(p,plan.ids,plan.boxSlots);
 assert.equal(p.boxSlots[24*34+1],"m0");assert.equal(p.boxCapacity,35);
});

test("server expansion and reorder persist independently by account and reject stale slot maps",async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  if(i!==0)return;
  const base=p.party[0],lead=p.teamIds.slice(0,1);
  p.party=[base,...Array.from({length:600},(_,j)=>({...base,id:"stored-"+j}))];
  p.teamIds=lead;p.boxSlots=p.party.slice(1).map(c=>c.id);p.boxNames={0:"Shinies",1:"Training"};delete p.boxCapacity;
 }});
 const initial=await fixture.ok("me",undefined,0);
 assert.equal(initial.boxCapacity,35);assert.equal(initial.expandableBoxes,1);
 assert.equal((await fixture.ok("me",undefined,1)).boxCapacity,30);
 const order=Array.from({length:35},(_,i)=>i);order.splice(0,0,order.splice(1,1)[0]);
 const saved=await fixture.ok("box/reorder",{order,boxLayoutRevision:0},0);
 assert.equal(saved.boxNames[0],"Training");assert.equal(saved.boxNames[1],"Shinies");
 assert.deepEqual(saved.boxSlots.slice(0,24),initial.boxSlots.slice(24,48));
 assert.equal(saved.boxLayoutRevision,1);
 assert.equal((await fixture.call("box/reorder",{order,boxLayoutRevision:0},0)).status,409);
 assert.equal((await fixture.call("party",{ids:initial.teamIds,boxSlots:initial.boxSlots,boxLayoutRevision:0},0)).status,400);
 const p=await fixture.ok("me",undefined,0);assert.deepEqual(p.boxSlots,saved.boxSlots);
 const q=await fixture.ok("me",undefined,1);assert.equal(q.boxCapacity,30);assert.equal(q.boxLayoutRevision,undefined);
});

test("legacy named boxes beyond trimmed slots are preserved; arbitrary client capacity cannot be unlocked",()=>{
 const p=make(0);
 p.boxNames={34:"Saved for breeding"};ensureBoxStorage(p);
 assert.equal(p.boxCapacity,35);assert.equal(p.boxNames[34],"Saved for breeding");
 const q=make(1);ensureBoxStorage(q);const extended=[...q.boxSlots,...Array(120).fill(null)];extended[0]=null;extended[720]="m0";
 assert.throws(()=>applyParty(q,q.teamIds,extended),/valid owned/);assert.equal(q.boxCapacity,30);
});
test("reordering an entire Day Care box preserves reserved offset and rejects stale moves",()=>{
 const p=make(48);p.daycare={pairs:[{a:"m1",b:"m2"}]};
 // For this test, the specific pair data uses the actual saved Day Care shape.
 ensureBoxStorage(p);
 const before=collectionSlots(p);const order=Array.from({length:p.boxCapacity},(_,i)=>i);order.splice(2,0,order.shift());
 reorderBoxes(p,order,0);assert.deepEqual(collectionSlots(p).slice(48,72),before.slice(0,24));
 assert.equal(collectionSlots(p)[49],"m1");assert.equal(storageSlots(p)[49],null);assert.throws(()=>planStorageDrop(p,"m1","party",0),/Day Care/);
});
