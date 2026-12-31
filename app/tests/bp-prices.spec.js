import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function openBattles(page, inProgress = false) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.tower = { bp: 500, best: 14, symbols: {}, run: inProgress ? { id: 'run', seed: 123, wins: 2, team: p.party.slice(0,3).map(c => ({id:c.id})), phase: 'ready' } : null };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
  }, { d, key: SIMULATED_KEY });
  await page.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'));
  await page.route('**/api/**',route=>route.abort());
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
}

test("BP Shop shows exact revised prices and charges confirmed amount",async({page})=>{
 await openBattles(page);
 await page.getByRole('button',{name:'BP shop'}).click();
 const shop=page.getByRole('dialog',{name:'Battle Points shop'});
 await expect(shop.getByRole('heading',{name:'500 Battle Points'})).toBeVisible();
 const crest=shop.locator(".frontier-shop-balance .frontier-bp");await expect(crest).toHaveText("500 BP");
 expect(await crest.evaluate(e=>getComputedStyle(e).backgroundImage)).toContain("linear-gradient");
 expect(await crest.evaluate(e=>getComputedStyle(e).borderRadius)).toBe("999px");
 expect(await crest.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(22);
 const info=shop.getByRole('button',{name:'How Battle Points work'}),rules=shop.locator('#frontier-bp-info');
 for(const viewport of [{width:393,height:852},{width:320,height:700},{width:852,height:393}]){
   await page.setViewportSize(viewport);
   await expect(info).toHaveAttribute('aria-expanded','false');
   await expect(rules).toBeHidden();
   const geometry=await shop.locator('.catch-summary-heading').evaluate(header=>{const rect=header.getBoundingClientRect(),x=header.querySelector('[aria-label="Close"]').getBoundingClientRect(),i=header.querySelector('[aria-label="How Battle Points work"]').getBoundingClientRect();return {padding:rect.bottom-x.bottom,gap:x.left-i.right,aligned:Math.abs(x.top-i.top)<1};});
   expect(geometry.padding).toBeGreaterThanOrEqual(8); expect(geometry.gap).toBeGreaterThanOrEqual(4);expect(geometry.aligned).toBe(true);
   const balanceGeometry=await shop.evaluate(e=>{const h=e.querySelector(".catch-summary-heading").getBoundingClientRect(),crest=e.querySelector(".frontier-shop-balance .frontier-bp").getBoundingClientRect(),label=e.querySelector(".frontier-shop-group-toggle span").getBoundingClientRect();return {above:crest.top-h.bottom,below:label.top-crest.bottom,width:crest.width,height:crest.height};});
   console.log("Balance geometry",viewport.width,balanceGeometry);
   expect(balanceGeometry.width).toBeGreaterThanOrEqual(132);expect(balanceGeometry.height).toBeGreaterThanOrEqual(40);
   expect(Math.abs(balanceGeometry.above-balanceGeometry.below)).toBeLessThanOrEqual(6);
   await page.screenshot({path:process.env.RIVALS_BP_PREVIEW+'/bp-shop-large-centered-'+viewport.width+'.png',animations:'disabled',scale:'css'});
   await info.click();await expect(rules).toBeVisible();await expect(rules).toContainText('You can earn');await expect(info).toHaveAttribute('aria-expanded','true');
   await page.screenshot({path:process.env.RIVALS_BP_PREVIEW+'/bp-shop-large-centered-info-'+viewport.width+'.png',animations:'disabled',scale:'css'});
   await info.click();await expect(rules).toBeHidden();
 }
 await page.setViewportSize({width:393,height:852});
 const prices={"Silver Bottle Cap":25,"Gold Bottle Cap":100,"Nature Mint":40,"Ability Pill":40,"Macho Brace":15,"Rusty Bottle Cap":35,"Master Training Candy":150,"Competitive Training Kit":350};
 for(const [name,cost] of Object.entries(prices)){
  const item=shop.locator('li').filter({hasText:name});
  await expect(item.getByRole('button',{name:cost+' BP',exact:true})).toBeEnabled();
 }
 const hyper=shop.getByRole('region',{name:'Hyper training'});
 const trainingRows=hyper.locator('li');
 await expect(trainingRows).toHaveCount(7);
 await expect(trainingRows.nth(5)).toContainText('Master Training Candy');
 await expect(trainingRows.nth(6)).toContainText('Competitive Training Kit');
 await shop.getByRole('button',{name:'Berries',exact:true}).click();
 await page.setViewportSize({width:393,height:1450});
 await shop.getByRole('region',{name:'Hyper training'}).screenshot({path:process.env.RIVALS_BP_PREVIEW+'/Hyper Training.png',animations:'disabled'});
 await shop.getByRole('region',{name:'Held items'}).screenshot({path:process.env.RIVALS_BP_PREVIEW+'/Macho Brace.png',animations:'disabled'});
 const brace=shop.locator('li').filter({hasText:'Macho Brace'});
 const before=Number((await brace.locator('small').innerText()).match(/\d+/)?.[0]||0);
 await brace.getByRole('button',{name:'15 BP',exact:true}).click();
 const confirm=page.getByRole('dialog',{name:'Buy Macho Brace?'});
 await expect(confirm).toContainText('485 BP');
 await confirm.getByRole('button',{name:'Cancel'}).click();
 await expect(shop.getByRole('heading',{name:'500 Battle Points'})).toBeVisible();
 await brace.getByRole('button',{name:'15 BP',exact:true}).click();
 await confirm.getByRole('button',{name:'Confirm'}).click();
 await expect(shop.getByRole('heading',{name:'485 Battle Points'})).toBeVisible();
 await expect(brace).toContainText('You have '+(before+1));
});
