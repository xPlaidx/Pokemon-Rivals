import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {once} from 'node:events';
test('group API enforces canonical accepted-friend invites and membership, unread routing, battle independence, persistence and deletion',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'rivals-groups-'));let child,base;
 const stop=async()=>{if(child&&child.exitCode===null){child.kill();await once(child,'exit');}};
 const start=async()=>{child=spawn(process.execPath,['server/index.js'],{env:{...process.env,NODE_ENV:'test',PORT:'0',RIVALS_HOST:'127.0.0.1',RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:'1',RIVALS_TRUSTED_PROXY_IPS:''},stdio:['ignore','pipe','pipe']});base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup timed out')),15000);child.once('error',reject);child.stdout.on('data',d=>{const m=String(d).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve(`http://127.0.0.1:${m[1]}/api/`);}});});};
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});await start();
 const call=async(path,body,token)=>{const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:r.status===204?null:await r.json()};};
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r));return r.data;};
 const password='testing-password-123';const reg=async name=>(await ok('auth',{name,email:`${name}@example.test`,password,register:true})).token;
 const a=await reg('Alice'),b=await reg('Bob'),c=await reg('Cara'),e=await reg('Eve');
 const request={name:'Hunt crew',members:['bob','Cara'],clientId:'create-group-01'};
 assert.equal((await call('groups/create',request,a)).status,400);assert.notEqual((await call('groups')).status,200);
 for(const [name,token] of [['Bob',b],['Cara',c]]){await ok('friends/request',{name},a);await ok('friends/respond',{name:'Alice',accept:true},token);}
 const g=(await ok('groups/create',request,a)).group;assert.deepEqual(g.members,['Alice','Bob','Cara']);assert.equal((await ok('groups/create',request,a)).group.id,g.id);
 assert.equal((await ok('groups',undefined,b)).groups[0].id,g.id);assert.equal((await ok('groups',undefined,e)).groups.length,0);
 for(const [path,body] of [[`groups/messages?group=${g.id}`,undefined],['groups/send',{group:g.id,text:'intrude',clientId:'intrude-01'}],['groups/read',{group:g.id,through:99999}],['groups/leave',{group:g.id}]])assert.equal((await call(path,body,e)).status,403);
 await ok('battle',{},a);const m=(await ok('groups/send',{group:g.id,text:'<script>safe text</script>',clientId:'group-message-01'},a)).message;assert.ok((await ok('battle',undefined,a)).request);await ok('flee',{},a);
 await ok('groups/send',{group:g.id,text:'Hi everyone',clientId:'group-message-02'},c);
 await ok('messages/send',{name:'Bob',text:'Direct inbox preview',clientId:'inbox-direct-01'},a);
 const inbox=(await ok('messages/inbox',undefined,b));assert.equal(inbox.direct.length,1);assert.equal(inbox.direct[0].name,'Alice');assert.equal(inbox.direct[0].last.text,'Direct inbox preview');assert.equal(inbox.direct[0].unread,1);assert.equal(inbox.groups[0].last.text,'Hi everyone');assert.equal(inbox.groups[0].unread,2);
 assert.deepEqual((await ok('messages/inbox',undefined,e)).direct,[]);assert.deepEqual((await ok('messages/inbox',undefined,e)).groups,[]);assert.notEqual((await call('messages/inbox')).status,200);
 await ok('messages/mute',{chat:'Alice',on:true},b);assert.equal((await ok('messages/inbox',undefined,b)).direct[0].unread,1);assert.equal((await ok('alerts',undefined,b)).messages?.length||0,0);
 await ok('messages/mute',{chat:'Alice',on:false},b);
 assert.equal((await ok('alerts',undefined,b)).groupMessages[0].count,2);await ok('groups/read',{group:g.id,through:m.id},b);assert.equal((await ok('alerts',undefined,b)).groupMessages[0].count,1);assert.equal((await ok('alerts',undefined,c)).groupMessages[0].count,1);
 await stop();await start();assert.equal((await ok(`groups/messages?group=${g.id}`,undefined,b)).messages.length,2);
 await ok('groups/leave',{group:g.id},b);assert.equal((await call(`groups/messages?group=${g.id}`,undefined,b)).status,403);assert.equal((await call('groups/send',{group:g.id,text:'after leave',clientId:'group-message-03'},b)).status,403);
 assert.equal((await call('account/delete',{password},a)).status,204);assert.equal((await ok(`groups/messages?group=${g.id}`,undefined,c)).messages.length,1);
 const again=await reg('Alice');assert.deepEqual((await ok('groups',undefined,again)).groups,[]);assert.equal((await call(`groups/messages?group=${g.id}`,undefined,again)).status,403);
});
