import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function enter(page) {
  const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
  Object.assign(p,{simulated:true,simRegionLock:true,currentRegion:'kanto',regionsOpen:[],regionChampions:[],teamIds:p.party.slice(0,3).map(c=>c.id)});
  p.trainerBattles.rival.done=[]; p.tower={bp:35,best:14,symbols:{},run:null};
  await page.addInitScript(({d,key})=>{localStorage.setItem('rivals.mode','simulated');localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.5.9');},{d,key:SIMULATED_KEY});
  await page.goto('/'); await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
}
const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:new RegExp(`^${name}`)});

test('landscape Collection uses both columns and keeps box selection usable', async({page})=>{
  await enter(page); await nav(page,'Pokémon').click(); await page.getByRole('tab',{name:/Collection/}).click();
  for(const [width,height] of [[667,375],[852,393],[932,430]]) {
    await page.setViewportSize({width,height});
    const measure=await page.locator('.storage-board').evaluate(el=>{const r=el.getBoundingClientRect(),partyEl=el.querySelector('.box-party'),party=partyEl.getBoundingClientRect(),box=el.querySelector('.storage-box').getBoundingClientRect();return {full:r.width/innerWidth,sideBySide:party.right<=box.left,overflow:document.documentElement.scrollWidth>innerWidth,partyFits:partyEl.scrollWidth<=partyEl.clientWidth};});
    expect(measure.full).toBeGreaterThan(.85);expect(measure.sideBySide).toBe(true);expect(measure.overflow).toBe(false);expect(measure.partyFits).toBe(true);
  }
  await page.locator('.storage-box button.box-slot').first().click();
  await expect(page.locator('.storage-selection')).toBeVisible();
  expect(await page.locator('.storage-selection').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.setViewportSize({width:393,height:852});
  expect(await page.locator('.storage-board').evaluate(el=>el.querySelector('.box-party').getBoundingClientRect().bottom<=el.querySelector('.storage-box').getBoundingClientRect().top)).toBe(true);
});

test('landscape region cards and item controls use available width',async({page})=>{
  await enter(page);await page.setViewportSize({width:852,height:393});await nav(page,'Expeditions').click();
  const cards=page.locator('.region-browser > .expedition-region');await expect(cards).not.toHaveCount(0);
  const positions=await cards.evaluateAll(els=>els.slice(0,2).map(e=>{const r=e.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right}}));
  expect(Math.abs(positions[0].top-positions[1].top)).toBeLessThan(2);expect(positions[0].right).toBeLessThanOrEqual(positions[1].left);
  await nav(page,'Items').click();await page.getByRole('tab',{name:/Pokémart/}).click();
  await expect(page.getByRole('button',{name:'Sell items'})).toBeVisible();
  expect(await page.locator('.mart-toolbar').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('landscape wild battle keeps the field and controls usable',async({page})=>{
  await enter(page);await page.setViewportSize({width:852,height:393});await nav(page,'Expeditions').click();
  await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();await page.getByRole('button',{name:'Open Route 1',exact:true}).click();
  await page.getByRole('button',{name:/Explore Route 1/}).first().click();
  await expect(page.locator('.battle-canvas')).toHaveAttribute('data-entry-self','ready',{timeout:15000});
  const layout=await page.locator('.battle-layout').evaluate(el=>{const field=el.querySelector('.battle-stage').getBoundingClientRect(),controls=el.querySelector('.battle-controls').getBoundingClientRect();return {sideBySide:field.right<=controls.left,within:field.left>=0&&controls.right<=innerWidth,fieldHeight:field.height};});
  expect(layout.sideBySide).toBe(true);expect(layout.within).toBe(true);expect(layout.fieldHeight).toBeGreaterThan(200);
});
