import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
async function seed(page) {
 const {store}=setup();const data=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(data.player,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],items:{potion:3},areaQuests:{version:2,legacyRods:[],legacyGoodRod:false,baitCatches:['a','b','c'],catches:[],superCatches:[],claimed:{}}});
 data.player.trainerBattles.rival.done=[];
 await page.addInitScript(saved=>{if(sessionStorage.getItem('new-field-seeded'))return;sessionStorage.setItem('new-field-seeded','1');localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',saved);localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));},JSON.stringify(data));
 await page.goto('/');await expect(page.locator('.home-party-card').first()).toBeVisible();await expect(page.locator('.opening-animation')).toHaveCount(0);
 const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
}
test('New item badges clear on inspecting an item and stay cleared after reload',async({page})=>{
 await seed(page);await page.getByRole('button',{name:'Open Bag',exact:true}).click();
 const item=page.locator('section[data-item-id="potion"]');await expect(item.locator('.new-item-badge')).toHaveText('New');
 await item.click();await expect(page.getByRole('dialog')).toBeVisible();
 await expect(item.locator('.new-item-badge')).toHaveCount(0);
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);
 // Reload returns Home; the device remembers this trainer's inspected items.
 const openBag=page.getByRole('button',{name:'Open Bag',exact:true});if(await openBag.isVisible())await openBag.click();
 await expect(page.locator('section[data-item-id="potion"]')).toBeVisible();await expect(page.locator('section[data-item-id="potion"] .new-item-badge')).toHaveCount(0);
});
test('Field Research lives in Goals and claimed rewards disappear durably',async({page})=>{
 await seed(page);await page.getByRole('button',{name:'Open goals',exact:true}).click();
 const field=page.getByRole('region',{name:'Field Research',exact:true});await expect(field).toBeVisible();
 const quest=field.getByRole('article',{name:'A fisherman’s first lesson',exact:true});await expect(quest).toContainText('3/3');
 await quest.getByRole('button',{name:'Claim reward',exact:true}).click();
 await expect(quest).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rivals.guest.v1')).player.areaQuests.claimed['viridian-bait-study']!=null)).toBe(true);
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);
 const goals=page.getByRole('button',{name:'Open goals',exact:true});if(await goals.isVisible())await goals.click();
 await expect(page.getByRole('article',{name:'A fisherman’s first lesson',exact:true})).toHaveCount(0);
});
test('Every battle status draws a visible distinct tag and preserves HP/label gap in all themes and formats',async({page})=>{
 await page.goto('/tests/fixtures/status-hud.html');await expect(page.locator('#root')).toHaveAttribute('data-ready','true');
 const audit=await page.evaluate(()=>{
  const results=[];
  for(const theme of ['emerald','johto','sinnoh'])for(const mode of ['single','multi'])for(const side of ['foe','ally']) {
   const css=`canvas[data-theme="${theme}"][data-mode="${mode}"][data-side="${side}"]`;
   const pixels=(status,x,y,w,h)=>Array.from(document.querySelector(css+`[data-status="${status}"]`).getContext('2d').getImageData(x,y,w,h).data);
   const sinnoh=theme==='sinnoh',foe=side==='foe',multi=mode==='multi';
   const statusX=sinnoh?(foe?16:multi?24:32):foe?5:13, statusW=sinnoh?24:18, y=sinnoh?20:16;
   const hpX=sinnoh?(foe?56:multi?64:72):foe?40:48;
   const gapX=statusX+statusW,gapWidth=sinnoh?hpX-gapX:1;
   const healthy=pixels('healthy',statusX,y,statusW,8),hp=pixels('healthy',hpX,y,48,8),gap=pixels('healthy',gapX,y,gapWidth,8);
   const keys={};
   for(const status of ['psn','tox','par','slp','frz','brn','BRN']) {
    const glyph=pixels(status,statusX,y,statusW,8);
    keys[status]=JSON.stringify(glyph);
    results.push({theme,mode,side,status,visible:JSON.stringify(glyph)!==JSON.stringify(healthy),hpPreserved:JSON.stringify(hp)===JSON.stringify(pixels(status,hpX,y,48,8)),gapPreserved:JSON.stringify(gap)===JSON.stringify(pixels(status,gapX,y,gapWidth,8))});
   }
   results.push({theme,mode,side,status:"mapping",visible:new Set(['psn','par','slp','frz','brn'].map(x=>keys[x])).size===5&&keys.psn===keys.tox&&keys.brn===keys.BRN,hpPreserved:true,gapPreserved:true});
  }
  return results;
 });
 expect(audit).toHaveLength(96);
 for(const row of audit){expect(row.visible,JSON.stringify(row)).toBe(true);expect(row.hpPreserved,JSON.stringify(row)).toBe(true);expect(row.gapPreserved,JSON.stringify(row)).toBe(true);}
});

test('New stock stays hidden while locked, appears on unlock and clears when inspected for purchase',async({page})=>{
 await seed(page);
 await page.evaluate(()=>{const key='rivals.guest.v1',s=JSON.parse(localStorage.getItem(key));s.player.badges=[];localStorage.setItem(key,JSON.stringify(s));});
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);
 await page.getByRole('button',{name:'Open Bag',exact:true}).click();await page.getByRole('tab',{name:'Pokémart',exact:true}).click();
 await expect(page.locator('li.mart-card[data-item-id="great"]')).toHaveCount(0);
 await page.evaluate(()=>{const key='rivals.guest.v1',s=JSON.parse(localStorage.getItem(key));s.player.badges=['boulder','cascade','thunder'];localStorage.setItem(key,JSON.stringify(s));});
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);
 const bag=page.getByRole('button',{name:'Open Bag',exact:true});if(await bag.isVisible())await bag.click();
 await page.getByRole('tab',{name:'Pokémart',exact:true}).click();
 const row=page.locator('li.mart-card[data-item-id="great"]');await expect(row.locator('.new-item-badge')).toHaveText('New');
 await row.getByRole('button',{name:/Buy Great Ball/}).click();await expect(row.locator('.new-item-badge')).toHaveCount(0);
});

test('Fishing rewards advance through one nested stage at a time',async({page})=>{
 await seed(page);
 await page.evaluate(()=>{const key='rivals.guest.v1',s=JSON.parse(localStorage.getItem(key));s.player.areaQuests.catches=Array.from({length:10},(_,i)=>`good-${i}`);s.player.areaQuests.superCatches=Array.from({length:12},(_,i)=>({id:`super-${i}`,species:['Magikarp','Goldeen','Poliwag'][i%3]}));localStorage.setItem(key,JSON.stringify(s));});
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await page.getByRole('button',{name:'Open goals',exact:true}).click();
 const chain=page.getByRole('region',{name:'Fishing lessons',exact:true});
 for(const [i,title] of ['A fisherman’s first lesson','The fisherman’s challenge','The angler’s field survey'].entries()) {
  await expect(chain.locator('.fishing-goal-heading')).toContainText(`Stage ${i+1} of 3`);
  await expect(chain.getByRole('article')).toHaveCount(1);
  await expect(chain.getByRole('article',{name:title,exact:true})).toBeVisible();
  await chain.getByRole('button',{name:'Claim reward',exact:true}).click();
  await page.getByRole('button',{name:'Close rewards',exact:true}).click();
 }
 await expect(chain).toHaveCount(0);
 const claimed=await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('rivals.guest.v1')).player.areaQuests.claimed));
 expect(claimed).toEqual(expect.arrayContaining(['viridian-bait-study','vermilion-fisherman','fuchsia-fishing-survey']));
});

test('Location New labels share the name line without adding a badge row',async({page})=>{
 await seed(page);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Expeditions/}).click();
 await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();
 const card=page.locator('.kanto-location').filter({has:page.locator('.location-new')}).first();
 await expect(card).toBeVisible();await expect(card.locator('.location-name .location-new')).toHaveText('New');
 expect(await card.evaluate(e=>{const h=e.getBoundingClientRect().height,b=e.querySelector('.location-new');b.hidden=true;const without=e.getBoundingClientRect().height;b.hidden=false;return Math.abs(h-without)<1;})).toBe(true);
 await expect(card).not.toHaveClass(/has-new-chip/);
});
