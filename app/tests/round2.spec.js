import {test,expect} from '@playwright/test';
import {battleRoomFixture} from '../server/test-support/battle-room-fixture.js';
const cleanup=[];
test.afterEach(async({page})=>{await page.close();while(cleanup.length)await cleanup.pop()()});
async function prepare(page,{fault,idle=false}={}){
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){p.avatar="red";p.balls=50;p.tickets=7;p.christmasGift2026={claimedAt:Date.now()}}});
 const me=await f.ok('me',undefined,0);
 if(me.seasonView?.announcement)await f.ok("frontier/seasons/seen",{key:me.seasonView.announcement.key},0);
 if(idle)await f.ok('idle/start',{region:'forest',method:'land',team:[me.party[0].id],parallel:true,balls:10,great:0,ultra:0},0);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({token,id})=>{
  Object.assign(localStorage,{'rivals.token':token,'rivals.token.server':'','rivals.whats-changed.v1':'5.3.3','rivals.tipsSeen.v1':'["pokemon","battle","quests","research","friends","journal"]'});
  localStorage.setItem('rivals.welcome.v1:'+id,'1');
 },{token:f.tokens[0],id:me.trainerId});
 await page.addLocatorHandler(page.locator('dialog.world-event-announcement[open]'),d=>d.getByText('Got it',{exact:true}).click());
 for(const name of ['Got it','Later'])await page.addLocatorHandler(page.getByRole('button',{name,exact:true}).first(),b=>b.click());
 const calls={};
 page.on('pageerror',e=>console.log('pageerror',e.message));
 await page.route('**/api/**',async r=>{
  const req=r.request(),u=new URL(req.url()),path=u.pathname.slice(5);
  calls[path]=(calls[path]||0)+1;
  const result=await f.call(path+u.search,req.method()==='GET'?undefined:req.postDataJSON(),0);
  const replacement=await fault?.(path,calls[path],result);
  if(replacement)return r.fulfill(replacement);
  return r.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.goto('/');
 return {f,calls,me};
}
const cut={status:200,contentType:'application/json',body:'{"bad":'};
test('interrupted battle body retries once, legitimate null opens Home',async({page})=>{
 const {calls}=await prepare(page,{fault:(path,n)=>path==='battle'&&n===1?cut:null});
 await expect(page.locator('.screen-home')).toBeVisible();expect(calls.battle).toBe(2);
});
test('two invalid battle responses preserve the session for explicit recovery',async({page},info)=>{
 const {calls}=await prepare(page,{fault:(path,n)=>path==='battle'&&n<3?cut:null});
 const retry=page.getByRole('button',{name:'Try again',exact:true});
 await expect(retry).toBeVisible();expect(calls.battle).toBe(2);
 await page.screenshot({path:info.outputPath('recovery.png'),scale:'css'});
 await retry.click();await expect(page.locator('.screen-home')).toBeVisible();expect(calls.battle).toBe(3);
});
test('interrupted Favorite after commit reconciles once through me',async({page})=>{
 const {calls}=await prepare(page,{fault:path=>path==='pokemon/favorite'?cut:null});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Pokémon/}).click();
 await page.getByRole('tab',{name:'Collection',exact:true}).click();
 await page.locator('.box-grid button').first().click();
 const card=page.locator('.storage-selection');
 await card.getByRole('button',{name:'Add to favorites'}).click();
 await expect(card.getByRole('button',{name:'Remove from favorites'})).toBeVisible();
 expect(calls['pokemon/favorite']).toBe(1);expect(calls.me).toBe(2);
});
test('unchanged idle check, changed save and reconnect',async({page})=>{
 test.setTimeout(65000);
 const {calls,me,f}=await prepare(page,{idle:true});
 await expect(page.locator('.screen-home')).toBeVisible();
 await expect.poll(()=>calls['idle/status'],{timeout:22000}).toBe(1);
 await page.waitForTimeout(400);expect(calls.me).toBe(1);
 await f.ok('pokemon/favorite',{id:me.party[1].id,favorite:true},0);
 await expect.poll(()=>calls.me,{timeout:22000}).toBe(2);
 await page.waitForTimeout(450);await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect.poll(()=>calls.me).toBe(3);
});
test('status delayed in transit does not block a foreground Favorite',async({page})=>{
 let release;
 const gate=new Promise(resolve=>release=resolve);
 const {calls}=await prepare(page,{idle:true,fault:async path=>{
  if(path==='idle/status')await gate;
 }});
 try{
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Pokémon/}).click();
  await page.getByRole('tab',{name:'Collection',exact:true}).click();
  await page.locator('.box-grid button').first().click();
  const card=page.locator('.storage-selection');
  await expect.poll(()=>calls['idle/status'],{timeout:22000,intervals:[100]}).toBe(1);
  await card.getByRole('button',{name:'Add to favorites'}).click();
  await expect(card.getByRole('button',{name:'Remove from favorites'})).toBeVisible({timeout:3500});
  expect(calls['pokemon/favorite']).toBe(1);
 }finally{release()}
});
test('status endpoint absent after a server downgrade falls back to me',async({page})=>{
 const {calls}=await prepare(page,{idle:true,fault:path=>path==='idle/status'?{status:404,json:{error:'unsupported'}}:undefined});
 await expect.poll(()=>calls.me,{timeout:22000}).toBe(2);
 expect(calls['idle/status']).toBe(1);
});
for(const status of [401,403,409,503]){
 test('profile failure '+status+' follows retry policy',async({page})=>{
  const {calls}=await prepare(page,{fault:(path,n)=>path==='me'&&n===1?{status,json:{error:'Unavailable'}}:undefined});
  if(status===401)await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
  else if(status===503)await expect(page.locator('.screen-home')).toBeVisible();
  else await expect(page.getByRole('button',{name:'Try again',exact:true})).toBeVisible();
  expect(calls.me).toBe(status===503?2:1);
  expect(await page.evaluate(()=>!!localStorage.getItem('rivals.token'))).toBe(status!==401);
 });
}
test('server without status support retains full idle refresh',async({page})=>{
 const {calls}=await prepare(page,{idle:true,fault:(path,n,result)=>{
  if(path==='me'){
   delete result.data.idleStatusVersion;
   delete result.data.idleRevision;
  }
 }});
 await expect.poll(()=>calls.me,{timeout:22000}).toBe(2);
 expect(calls['idle/status']).toBeUndefined();
});
