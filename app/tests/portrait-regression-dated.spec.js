import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function enter(page) {
  const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
  Object.assign(p,{simulated:true,simRegionLock:true,currentRegion:'kanto',regionsOpen:[],regionChampions:[],teamIds:p.party.slice(0,3).map(c=>c.id)});
  p.trainerBattles.rival.done=[];
  await page.addInitScript(({d,key})=>{localStorage.setItem('rivals.mode','simulated');localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.5.9');},{d,key:SIMULATED_KEY});
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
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
  const move = page.locator('.battle-move').first();
  const figures = move.locator('.battle-move-figures');
  await expect(figures).toContainText('PWR');
  await expect(figures).toContainText('ACC');
  await expect(move).toHaveAccessibleName(/Power: .*Accuracy:/);
  expect(await move.evaluate(el => {
    const a = el.getBoundingClientRect(), b = el.querySelector('.battle-move-figures').getBoundingClientRect();
    return b.left >= a.left && b.right <= a.right && b.bottom <= a.bottom;
  })).toBe(true);
  await page.getByRole('button',{name:/Bag/}).first().click();
  const m=await page.evaluate(()=>{const s=document.querySelector('.battle-stage').getBoundingClientRect(),c=document.querySelector('.battle-controls'),cr=c.getBoundingClientRect();return {left:s.left,right:s.right,iw:innerWidth,pageScrolls:document.documentElement.scrollHeight>innerHeight+1,ctlScrolls:c.scrollHeight>c.clientHeight,ctlBottom:cr.bottom,ih:innerHeight};});
  expect(m.left).toBe(0); expect(m.right).toBe(m.iw);
  expect(m.pageScrolls).toBe(false); expect(m.ctlScrolls).toBe(true);
  // With a notch the heading must stay above the battle screen (a sticky top inside the scrolling main once pushed it over the canvas).
  await page.addStyleTag({content:':root{--safe-top:59px !important}'});
  await page.waitForTimeout(300);
  const g=await page.evaluate(()=>({h:document.querySelector('main > .section-heading').getBoundingClientRect(),s:document.querySelector('.battle-stage').getBoundingClientRect()}));
  expect(g.h.bottom).toBeLessThanOrEqual(g.s.top+1); expect(g.h.top).toBeGreaterThanOrEqual(58);
  const nav=await page.locator('.bottom-nav').boundingBox();
  expect(m.ctlBottom).toBeLessThanOrEqual(nav.y+1);
  await page.screenshot({path:`/tmp/portrait-bag-${w}x${h}.png`});
});
