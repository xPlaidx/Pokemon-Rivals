import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {startIdle} from '../shared/idle.js';
import {ensureOakRequests,simulateOakRequests} from '../shared/oak-requests.js';
async function seed(page,change=()=>{}) {
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(data.player,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],areaQuests:{version:2,legacyRods:[],baitCatches:['a','b','c'],catches:[],superCatches:[],claimed:{}}});
 data.player.party.forEach(c=>{c.level=50;c.xp=0;});data.player.trainerBattles.rival.done=[];change(data.player);
 await page.addInitScript(saved=>{if(sessionStorage.getItem('beta224'))return;sessionStorage.setItem('beta224','yes');localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',saved);localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));},JSON.stringify(data));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))errors.push('Unexpected Guest API request: '+r.url());});
 await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0,{timeout:45000});await expect(page.locator('.home-party-card').first()).toBeVisible();
 const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
 return {errors,data};
}
const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:new RegExp(`^${name}`)});
test('Collection remembers last box after details, tab switches and reload',async({page})=>{
 const {errors}=await seed(page);
 await nav(page,'Pokémon').click();await page.getByRole('tab',{name:'Collection',exact:true}).click();
 for(let i=0;i<3;i++)await page.getByRole('button',{name:'Next box',exact:true}).click();
 await expect(page.getByRole('button',{name:'Rename box'})).toContainText('Box 4');
 await nav(page,'Home').click();await nav(page,'Pokémon').click();
 const collection=page.getByRole('tab',{name:'Collection',exact:true});if(await collection.isVisible())await collection.click();
 await expect(page.getByRole('button',{name:'Rename box'})).toContainText('Box 4');
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await nav(page,'Pokémon').click();
 if(await collection.isVisible())await collection.click();await expect(page.getByRole('button',{name:'Rename box'})).toContainText('Box 4');expect(errors).toEqual([]);
});
test('Ability opens with a single tap and keyboard activation',async({page})=>{
 const {errors}=await seed(page);await page.locator('.home-party-sprites button').first().click();
 const ability=page.getByRole('button',{name:/Read about/});await expect(ability).toBeVisible();await ability.click();
 const dialog=page.getByRole('dialog',{name:/ ability$/});await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Got it'}).click();
 await ability.focus();await page.keyboard.press('Enter');await expect(dialog).toBeVisible();expect(errors).toEqual([]);
 await page.screenshot({path:'work/beta-refinements/ability.png'});
});
test('ready Field Research marks Goals and Home, then clears after claiming',async({page})=>{
 const {errors}=await seed(page);const goals=page.getByRole('region',{name:'Goals',exact:true});
 await expect(goals.locator('.journal-ready')).toBeVisible();await expect(goals).toContainText('A fisherman’s first lesson');
 await goals.getByRole('button',{name:/A fisherman’s first lesson/}).click();
 const field=page.getByRole('article',{name:'A fisherman’s first lesson',exact:true});await expect(field).toBeVisible();await field.getByRole('button',{name:'Claim reward'}).click();
 await expect(field).toHaveCount(0);expect(errors).toEqual([]);
});
test('Oak completed requests show a green Research dot until claimed',async({page})=>{
 const {errors}=await seed(page,p=>{p.simulated=true;ensureOakRequests(p);simulateOakRequests(p);p.simulated=false;});
 const research=page.getByRole('button',{name:'Open research',exact:true});await expect(research.getByRole('status')).toHaveAttribute('aria-label','2 Oak rewards ready');
 await research.click();const requests=page.getByRole('region',{name:"Oak's requests"});await expect(requests.getByRole('button',{name:'Claim',exact:true})).toHaveCount(2);
 await requests.getByRole('button',{name:'Claim',exact:true}).first().click();await page.getByRole('button',{name:'Close rewards',exact:true}).click();
 await requests.getByRole('button',{name:'Claim',exact:true}).first().click();await page.getByRole('button',{name:'Close rewards',exact:true}).click();
 await nav(page,'Home').click();await expect(research.locator('[aria-label*="Oak rewards"]')).toHaveCount(0);expect(errors).toEqual([]);
});
test('Idle is disabled at both the current and another destination during an expedition',async({page})=>{
 const {errors}=await seed(page,p=>{p.balls=100;startIdle(p,{region:'forest',balls:10,great:0,teamIds:['qa-0']});});
 await nav(page,'Expeditions').click();await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();
 for(const area of ['Viridian Forest','Route 1']) {
  await page.getByRole('searchbox',{name:'Find a location'}).fill(area);
  await page.getByRole('button',{name:`Open ${area}`,exact:true}).click();
  const idle=page.getByRole('button',{name:`Idle ${area}`,exact:true});await expect(idle).toBeDisabled();
  await expect(idle).toHaveCSS('opacity','0.45');await page.getByRole('button',{name:/Back to Kanto/}).click();
 }
 expect(errors).toEqual([]);
});

test('newly completed Field Research alerts once and opens the exact Goals card',async({page})=>{
 await seed(page,p=>{p.balls=100;p.areaQuests.baitCatches=[];startIdle(p,{region:'forest',balls:10,great:0,teamIds:['qa-0']});});
 await nav(page,'Items').click();
 await page.evaluate(()=>{
  window.__readyNotices=[];window.addEventListener('rivals:notice',e=>window.__readyNotices.push(e.detail));
  const key='rivals.guest.v1',data=JSON.parse(localStorage.getItem(key));data.player.areaQuests.baitCatches=['a','b','c'];localStorage.setItem(key,JSON.stringify(data));document.dispatchEvent(new Event('visibilitychange'));
 });
 const notice=page.locator('.game-notice').filter({hasText:'A fisherman’s first lesson'});await expect(notice).toBeVisible();
 await notice.click();await expect(page.getByRole('article',{name:'A fisherman’s first lesson',exact:true})).toBeVisible();
 const events=await page.evaluate(()=>window.__readyNotices.filter(n=>n.text==='A fisherman’s first lesson'));expect(events).toHaveLength(1);expect(events[0].action).toMatchObject({page:'goals',goal:'viridian-bait-study'});
});

test('Bite explains Gen III categories and Ability stays usable at narrow and landscape sizes',async({page})=>{
 await seed(page,p=>{p.party[2].moveIds=['bite','rockslide','earthquake','flamethrower'];});
 await page.locator('.home-party-sprites button').nth(2).click();
 await page.locator('.detail-current-moves .detail-move-row').filter({hasText:'Bite'}).click();
 const move=page.getByRole('dialog',{name:'Bite move details'});await expect(move).toContainText('Dark moves are special');await move.getByRole('button',{name:'Close move details'}).click();
 for(const [width,height] of [[320,740],[393,852],[852,393]]) {
  await page.setViewportSize({width,height});const ability=page.getByRole('button',{name:/Read about/});await ability.scrollIntoViewIfNeeded();await ability.click();
  const dialog=page.getByRole('dialog',{name:/ ability$/});await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.waitForTimeout(650);await page.screenshot({path:`work/beta-refinements/ability-${width}.png`});await dialog.getByRole('button',{name:'Got it',exact:true}).click();
 }
});
