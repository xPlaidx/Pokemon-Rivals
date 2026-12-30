import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {battleRoomFixture} from './test-support/battle-room-fixture.js';
import {battleChoice} from './test-support/hoenn-journey.js';
const withRev=(path,revision)=>path+'?dex=local-v1'+(revision?'&collectionRevision='+revision:'');
test('1000-owned collection size and exact compact revision parity',{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  p.regionChampions=['kanto','johto','hoenn','sinnoh'];p.tower={bp:0,symbols:{},run:null};p.tickets=1;
  if(!i){p.party[0].species='Mewtwo';p.party[1].species='Gible';p.party[2].species='Machop';for(let j=7;j<1000;j++)p.party.push({...structuredClone(p.party[j%7]),id:'audit-'+j,box:1});}
 }});
 const collectionSpecies=["Charmander","Squirtle","Bulbasaur"];
 const full=(await f.ok(withRev('pyramid/start'),{collectionSpecies,rewardDraft:1},0)).player;
 assert.equal(full.party.length,1000);
 let run=full.tower.pyramid.run;
 run=(await f.ok(withRev('pyramid/action'),{id:run.id,revision:run.revision,action:'boon',boonId:run.boonOffers[0].id},0)).player.tower.pyramid.run;
 const room=(await f.ok(withRev('pyramid/action'),{id:run.id,revision:run.revision,action:'choose',nodeId:run.nodes[0].id},0));
 const b=room.battle;
 const body={choice:'move '+((b.request.active[0].moves.findIndex(x=>x.id==='disable'&&!x.disabled)>=0?b.request.active[0].moves.findIndex(x=>x.id==='disable'&&!x.disabled):b.request.active[0].moves.findIndex(x=>!x.disabled))+1),pyramidRevision:b.tower.revision};
 const ts=performance.now();
 const turn=await f.ok(withRev('move',room.player.collectionRevision),body,0);
 const ms=performance.now()-ts,bytes=Buffer.byteLength(JSON.stringify(turn));
 console.log(JSON.stringify({mode:process.env.BASELINE_EXPECT?'baseline':'compact',collection:room.player.party.length,turnResponseBytes:bytes,ms:Math.round(ms),partyUnchanged:turn.player.partyUnchanged||false,hasRevision:!!turn.player.collectionRevision,battleEnded:turn.battle.ended}));
 if(process.env.BASELINE_EXPECT){assert.equal(turn.player.party.length,1000);return;}
 assert.ok(room.player.collectionRevision);assert.equal(turn.battle.ended,false);
 if(!turn.battle.ended){
  assert.equal(turn.player.partyUnchanged,true);assert.equal(turn.player.party,undefined);assert.equal(turn.player.collectionRevision,room.player.collectionRevision);
  const read=await f.ok(withRev('pyramid'),undefined,0);
  const withoutAsOf=party=>party.map(m=>({...m,condition:{...m.condition,asOf:0}}));
  assert.deepEqual(withoutAsOf(read.player.party),withoutAsOf(room.player.party));
  assert.deepEqual(read.player.tower.pyramid.run,turn.player.tower.pyramid.run);
  assert.equal(read.player.tower.bp,turn.player.tower.bp);
  assert.deepEqual(read.player.items,turn.player.items);
  assert.equal(read.player.money,turn.player.money);
  const r=read.battle;
  const nextBody={choice:r.request.forceSwitch?.[0]?battleChoice(r):'move '+(r.request.active[0].moves.findIndex(x=>x.id==='disable'&&!x.disabled)>=0?r.request.active[0].moves.findIndex(x=>x.id==='disable'&&!x.disabled)+1:r.request.active[0].moves.findIndex(x=>!x.disabled)+1),pyramidRevision:r.tower.revision};
  const favorite=await f.ok('pokemon/favorite?dex=local-v1',{id:'audit-999',favorite:true},0);
  assert.notEqual(favorite.collectionRevision,room.player.collectionRevision);
  const stale=await f.ok(withRev('move',room.player.collectionRevision),nextBody,0);
  assert.equal(stale.player.party.length,1000);assert.equal(stale.player.partyUnchanged,undefined);
  assert.equal(stale.player.party.find(m=>m.id==='audit-999').favorite,true);
  let result=stale;
  if(!result.battle.ended){result=await f.ok(withRev('move'),{choice:battleChoice(result.battle),pyramidRevision:result.battle.tower.revision},0);assert.equal(result.player.party.length,1000);}
  for(let k=0;k<35&&!result.battle.ended;k++)result=await f.ok(withRev('move',result.player.collectionRevision),{choice:battleChoice(result.battle),pyramidRevision:result.battle.tower.revision},0);
  assert.ok(result.battle.ended,'fixture must reach settlement');
  assert.equal(result.player.party.length,1000);assert.equal(result.player.partyUnchanged,undefined);
  assert.equal(result.player.party.find(m=>m.id==='audit-999').favorite,true);
  const final=await f.ok(withRev('pyramid'),undefined,0);
  assert.equal(final.player.tower.bp,result.player.tower.bp);
  assert.deepEqual(final.player.tower.pyramid.run,result.player.tower.pyramid.run);
  assert.deepEqual(final.player.items,result.player.items);assert.equal(final.player.money,result.player.money);
 }
});
