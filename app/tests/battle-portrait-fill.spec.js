import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function enter(page) {
  const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
  Object.assign(p,{simulated:true,simRegionLock:true,currentRegion:'kanto',regionsOpen:[],regionChampions:[],teamIds:p.party.slice(0,3).map(c=>c.id)});
  p.trainerBattles.rival.done=[];
  await page.addInitScript(({d,key})=>{localStorage.setItem('rivals.mode','simulated');localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.5.9');},{d,key:SIMULATED_KEY});
  await page.goto('/'); await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
}
for (const [w,h] of [[320,568],[393,852],[430,932],[393,600]]) test(`portrait battle fills width and scrolls inside controls ${w}x${h}`, async({page})=>{
  await page.setViewportSize({width:w,height:h});
  await enter(page);
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Expeditions/}).click();
  await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();
  await page.getByRole('button',{name:'Open Route 1',exact:true}).click();
  await page.getByRole('button',{name:/Explore Route 1/}).first().click();
  await expect(page.locator('.battle-canvas')).toHaveAttribute('data-entry-self','ready',{timeout:15000});
  await page.getByRole('button',{name:/Bag/}).first().click();
  const m=await page.evaluate(()=>{const s=document.querySelector('.battle-stage').getBoundingClientRect(),c=document.querySelector('.battle-controls'),cr=c.getBoundingClientRect();return {left:s.left,right:s.right,iw:innerWidth,pageScrolls:document.documentElement.scrollHeight>innerHeight+1,ctlScrolls:c.scrollHeight>c.clientHeight,ctlBottom:cr.bottom,ih:innerHeight};});
  expect(m.left).toBe(0); expect(m.right).toBe(m.iw);
  expect(m.pageScrolls).toBe(false); expect(m.ctlScrolls).toBe(true);
  const nav=await page.locator('.bottom-nav').boundingBox();
  expect(m.ctlBottom).toBeLessThanOrEqual(nav.y+1);
  await page.screenshot({path:`../../work/browser-results/portrait-bag-${w}x${h}.png`});
});
