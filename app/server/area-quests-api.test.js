import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setup} from './test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {FISHING_QUEST,EEVEE_QUEST,OLD_ROD_QUEST,SUPER_ROD_QUEST} from '../shared/area-quests.js';

test('account earns all three rods from actual catches, rejects forged progress and persists single rewards',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'rivals-area-quests-'));let child,base,token;
 const stop=async()=>{if(child&&child.exitCode===null){child.kill();await once(child,'exit')}};
 const start=async()=>{
  child=spawn(process.execPath,['server/index.js'],{env:{...process.env,NODE_ENV:'test',PORT:'0',RIVALS_HOST:'127.0.0.1',RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:'1',RIVALS_TRUSTED_PROXY_IPS:''},stdio:['ignore','pipe','pipe']});
  base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Startup timed out')),15000);child.once('error',reject);child.once('exit',code=>{clearTimeout(timer);reject(Error(`Exited ${code}`))});child.stdout.on('data',data=>{const m=String(data).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve(`http://127.0.0.1:${m[1]}/api/`)}})});
 };
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})});await start();
 const call=async(path,body)=>{const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json()}};
 const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,`${path}: ${JSON.stringify(r.data)}`);return r.data};
 token=(await ok('auth',{name:'QuestQA',email:'quests@example.test',password:'testing-password-123',register:true})).token;
 const edit=change=>{const db=new DatabaseSync(join(dir,'game.sqlite'));const p=JSON.parse(db.prepare('SELECT data FROM users WHERE name=?').get('QuestQA').data);change(p);db.prepare('UPDATE users SET data=? WHERE name=?').run(JSON.stringify(p),'QuestQA');db.close()};
 const fixture=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
 edit(p=>Object.assign(p,fixture,{name:'QuestQA',tickets:10,master:200,currentRegion:'kanto',areaQuests:{version:2,legacyGoodRod:false,legacyRods:[],baitCatches:[],catches:[],superCatches:[],eeveeExpedition:null,claimed:{}}}));
 assert.equal((await call('expedition',{region:'vermilion-city',method:'old-rod'})).status,400);
 assert.equal((await call('area-quests/claim',{id:OLD_ROD_QUEST,catches:3,ready:true})).status,400);
 for(let i=0;i<40 && (await ok('me')).areaQuests.baitCatches.length<3;i++){
  await ok('expedition',{region:'forest',method:'land'});await ok('catch',{ball:'master'});
 }
 assert.equal((await ok('me')).areaQuests.baitCatches.length,3);await ok('area-quests/claim',{id:OLD_ROD_QUEST});
 assert.equal((await call('expedition',{region:'vermilion-city',method:'good-rod'})).status,400);
 assert.equal((await call('area-quests/claim',{id:FISHING_QUEST,progress:10,ready:true})).status,400);
 for(let i=0;i<10;i++){
  const e=await ok('expedition',{region:'vermilion-city',method:'old-rod'});assert.equal(e.player.encounter.species,'Magikarp');
  await ok('catch',{ball:'master'});
 }
 let p=await ok('me');assert.equal(p.areaQuests.catches.length,10);
 const tickets=p.tickets,party=p.party.length;await ok('area-quests/claim',{id:FISHING_QUEST,species:'Mew',level:100});
 p=await ok('me');assert.equal(p.party.length,party);assert.equal(p.tickets,tickets);
 assert.equal((await call('area-quests/claim',{id:FISHING_QUEST})).status,400);
 assert.equal((await call('expedition',{region:'fuchsia-city',method:'super-rod'})).status,400);
 for(let i=0;i<80;i++){
  const rows=(await ok('me')).areaQuests.superCatches;
  if(rows.length>=12 && new Set(rows.map(c=>c.species)).size>=3)break;
  await ok('expedition',{region:'fuchsia-city',method:'good-rod'});await ok('catch',{ball:'master'});
 }
 await ok('area-quests/claim',{id:SUPER_ROD_QUEST});assert.equal((await call('area-quests/claim',{id:SUPER_ROD_QUEST})).status,400);
 await ok('expedition',{region:'fuchsia-city',method:'super-rod'});await ok('flee',{});

 assert.equal((await call('area-quests/claim',{id:EEVEE_QUEST,types:['Normal','Water','Electric','Fire'],complete:true})).status,400);
 edit(p=>p.areaQuests.eeveeExpedition='server-recorded-expedition');
 const r=await ok('area-quests/claim',{id:EEVEE_QUEST,species:'Mew',level:100});assert.equal(r.pokemon.species,'Eevee');assert.equal(r.pokemon.level,25);
 const id=r.pokemon.id;assert.equal((await call('area-quests/claim',{id:EEVEE_QUEST})).status,400);
 await stop();await start();p=await ok('me');assert.equal(p.party.filter(c=>c.id===id).length,1);assert.ok(p.areaQuests.claimed[FISHING_QUEST]);assert.ok(p.areaQuests.claimed[OLD_ROD_QUEST]);assert.ok(p.areaQuests.claimed[SUPER_ROD_QUEST]);
});
