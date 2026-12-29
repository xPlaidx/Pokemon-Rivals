import test from "node:test";
import assert from "node:assert/strict";
import {createCooperativeResearchCache} from "../src/cooperative-research-cache.js";
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const view=(name)=>({group:{name},resetAt:Date.now()+60000});
test("initial prefetch and immediate tab entry share exactly one GET",async()=>{
 const c=createCooperativeResearchCache(),r=deferred();let calls=0;
 c.connect(()=>{calls++;return r.promise},null);
 const a=c.refresh(),b=c.refresh();assert.equal(a,b);await Promise.resolve();assert.equal(calls,1);
 assert.equal(c.getSnapshot().data,null);assert.equal(c.getSnapshot().refreshing,true);
 r.resolve(view("Group A"));await a;assert.equal(c.getSnapshot().data.group.name,"Group A");
});
test("keep real cached view during refresh; stable failure and retry",async()=>{
 const c=createCooperativeResearchCache();c.connect(async()=>view("old"),null);await c.refresh();
 const r=deferred();c.connect(()=>r.promise,null);
 const request=c.refresh();assert.equal(c.getSnapshot().data.group.name,"old");
 r.reject(Error("Network offline"));await request;
 assert.equal(c.getSnapshot().data.group.name,"old");assert.equal(c.getSnapshot().error,"Network offline");
 c.connect(async()=>view("new"),null);await c.refresh();assert.equal(c.getSnapshot().data.group.name,"new");assert.equal(c.getSnapshot().error,"");
});
test("a late read cannot undo a claim or invitation mutation; parallel mutation blocked",async()=>{
 const c=createCooperativeResearchCache(),r=deferred(),w=deferred();
 c.connect(()=>r.promise,()=>w.promise);
 const read=c.refresh(),write=c.action({action:"claim"});assert.equal((await c.action({action:"claim"})).ok,false);
 w.resolve({ok:true,view:view("after claim"),claimed:[{}]});await write;
 r.resolve(view("before claim"));await read;assert.equal(c.getSnapshot().data.group.name,"after claim");
});
test("different authenticated stores and prior week never share stale data",async()=>{
 const a=createCooperativeResearchCache(),b=createCooperativeResearchCache(),r=deferred();
 a.connect(()=>r.promise,null);const old=a.refresh();
 b.connect(async()=>view("B's group"),null);await b.refresh();
 r.resolve(view("A's private group"));await old;
 assert.equal(b.getSnapshot().data.group.name,"B's group");
 a.connect(async()=>({...view("expired"),resetAt:Date.now()-1}),null);await a.refresh();
 const wait=deferred();a.connect(()=>wait.promise,null);const load=a.refresh();
 assert.equal(a.getSnapshot().data,null);wait.resolve(view("fresh week"));await load;
 assert.equal(a.getSnapshot().data.group.name,"fresh week");
});
test("cold failure is stable, version-specific, and retry recovers",async()=>{
 const c=createCooperativeResearchCache();
 c.connect(async()=>{throw Object.assign(Error("Unknown endpoint"),{status:404})},null);
 await c.refresh();assert.equal(c.getSnapshot().data,null);assert.equal(c.getSnapshot().refreshing,false);
 assert.equal(c.getSnapshot().error,"The server update is needed for cooperative research.");
 c.connect(async()=>view("ready"),null);await c.refresh();
 assert.equal(c.getSnapshot().data.group.name,"ready");assert.equal(c.getSnapshot().error,"");
});
