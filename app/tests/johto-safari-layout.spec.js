import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { catalog } from '../shared/game-data.js';
import { safariFinds } from '../shared/safari.js';
import { rodQuestFor } from '../shared/area-quests.js';

for (const [hour, time] of [[8,'morning'],[13,'day'],[22,'night']]) test(`Johto Safari fits and lists only the selected habitat and ${time} encounters`, async ({page}) => {
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY)), p=data.player;
  Object.assign(p,{regionsOpen:['johto'],regionChampions:[],currentRegion:'johto',tzOffset:0,badges:['zephyr','hive','plain','fog','storm'],tickets:9});
  p.trainerBattles.rival.done=['champion'];
  p.pokedex.seen=Object.keys(catalog.pokemon);
  p.areaQuests.claimed[rodQuestFor('super-rod','johto').id]=true;
  await page.clock.setFixedTime(new Date(Date.UTC(2026,10,29,hour)));
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1','1.5.11');
    localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['safari','pokemon','trainers','gym']));
  },data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Expeditions/}).click();
  await page.locator('.expedition-region').filter({hasText:'Johto'}).click();
  await page.getByRole('searchbox',{name:'Find a location'}).fill('Safari Zone');
  await page.getByRole('button',{name:'Open Safari Zone',exact:true}).click();
  await page.getByRole('button',{name:/Start a run/}).click();
  await expect(page.locator('.safari-time')).toHaveText(new RegExp(time,'i'));
  await expect(page.locator('.repel-note')).toHaveCount(0);
  for(const [width,height] of [[320,740],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for(const selector of ['.safari-zone','.safari-hud','.safari-plan','.safari-areas','.safari-modes','.safari-finds']) {
      expect(await page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1;}),selector).toBe(true);
    }
    for(const button of await page.locator('.safari-areas button').all()) expect(await button.evaluate(el=>{let r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.width>=44&&r.height>=39;})).toBe(true);
  }
  await page.setViewportSize({width:393,height:852});
  const check = async (area, mode) => {
    const expected=safariFinds(area,mode,'johto-safari-zone',time).map(f=>f.species).sort();
    const names=await page.locator('.safari-finds li strong').allTextContents();
    expect(names.sort()).toEqual(expected);
    await expect(page.locator('.safari-finds-heading span')).toHaveText(String(expected.length));
  };
  for(const [id,label] of [['grassland','Grassland'],['woodland','Woodland'],['highlands','Highlands'],['wetlands','Wetlands']]) {
    await page.getByRole('group',{name:'Safari area'}).getByRole('button',{name:label,exact:true}).click();
    await check(id,'grass');
  }
  await page.getByRole('button',{name:'Woodland',exact:true}).click();
  await page.getByRole('button',{name:'Super Rod',exact:true}).click();
  await check('woodland','fishing');
  await page.getByRole('button',{name:'Water',exact:true}).click();
  await check('woodland','surf');
});
