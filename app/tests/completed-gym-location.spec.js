import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

test('earned Gym badges mark completed location entries', async ({ page }) => {
  const { store } = setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
  Object.assign(p,{currentRegion:'johto',regionsOpen:['johto'],regionChampions:[],badges:['zephyr'],teamIds:[p.party[0].id]});
  p.trainerBattles.rival.done=['champion','rival-johto-1'];
  await page.addInitScript(d=>{localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.5.4');},d);
  await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Expeditions/}).click();
  await page.locator('.expedition-region').filter({hasText:'Johto'}).click();
  const search=page.getByRole('searchbox',{name:'Find a location'});
  await search.fill('Violet Gym');
  const completed=page.getByRole('button',{name:'Open Violet Gym',exact:true});await expect(completed).not.toContainText('Completed');await expect(completed).toHaveAccessibleDescription('Completed');await expect(completed.locator('small').getByRole('img',{name:'Completed'})).toBeVisible();
  for(const width of [320,393]){await page.setViewportSize({width,height:800});expect(await completed.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);}
  await search.fill('Azalea Gym');const unfinished=page.getByRole('button',{name:'Open Azalea Gym',exact:true});await expect(unfinished).toBeVisible();await expect(unfinished).not.toContainText('Completed');
  await search.fill('Violet Gym');await completed.click();await expect(page.getByRole('heading',{name:'Violet Gym',exact:true})).toBeVisible();
});
