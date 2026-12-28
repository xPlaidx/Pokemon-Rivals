import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { idleEncounterTimes } from '../shared/idle.js';
import { verifyPayload, interrupted, readOnceMore } from '../src/response-check.js';
import { battleRoomFixture } from './test-support/battle-room-fixture.js';
const t=Date.UTC(2026,11,21,12);
const session=(ms=120000)=>({startedAt:t,endsAt:t+ms,seed:33,rules:{intervalMs:30000}});
test('only retry interrupted or transient reads, tolerate literal null battle and reject partial data',async()=>{
 verifyPayload('battle',true,null);
 for(const [path,value] of [['battle',{}],['me',{}],['move',{player:{}}],['catch',{caught:true}],['rooms/1/move',{id:'wrong'}]])assert.throws(()=>verifyPayload(path,path==='battle',value));
 for(const code of [401,403,409,503,0]){
 let n=0;
 await assert.rejects(readOnceMore(async()=>{n++;throw code?Object.assign(Error(),{status:code}):interrupted()},()=>true));
 assert.equal(n,[0,503].includes(code)?2:1);
 }
 let current=true,n=0;
 setTimeout(()=>current=false,10);
 await assert.rejects(readOnceMore(async()=>{n++;throw interrupted()},()=>current));
 assert.equal(n,1);
});
test('authenticated idle revision distinguishes a remote change, no status on old profile, recall removes revision',async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.items.escaperope=2;p.balls=50;p.tickets=7}});
 const a=await f.ok('me',undefined,0),id=a.party[0].id;
 assert.equal(a.idleRevision,undefined);
 assert.equal((await f.call('idle/status')).status,401);
 await f.ok('idle/start',{region:'forest',method:'land',team:[id],parallel:true,balls:10,great:0,ultra:0},0);
 const me=await f.ok('me?dex=local-v1',undefined,0);
 assert.equal(me.idleStatusVersion,1);
 const poll=()=>f.ok('idle/status',undefined,0);
 assert.deepEqual(await poll(),{version:1,revision:me.idleRevision});
 await f.ok('pokemon/favorite',{id:a.party[1].id,favorite:true},0);
 assert.notEqual((await poll()).revision,me.idleRevision);
 await f.ok('idle/recall',{id:me.idleExpedition.id},0);
 assert.equal((await poll()).revision,null);
});
