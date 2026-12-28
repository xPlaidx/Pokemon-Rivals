import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

test('TM and HM details show accurate move information and use rules', async ({ page }) => {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { currentRegion:'kanto', regionsOpen:[], regionChampions:[], teamIds:[p.party[0].id] });
  p.trainerBattles.rival.done = [];
  p.items = { ...p.items, tm02:1, tm06:1, hm01:1 };
  await page.addInitScript(data => {
    localStorage.setItem('rivals.mode','guest');
    localStorage.setItem('rivals.guest.v1',JSON.stringify(data));
    localStorage.setItem('rivals.whats-changed.v1','1.5.4');
  }, d);
  await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Items/}).click();
  for(const [id,move,type,category,power,use] of [
    ['tm02','Dragon Claw','Dragon','Physical','80','Unlock once to make this move available for all compatible Pokémon.'],
    ['tm06','Toxic','Poison','Status','—','Unlock once to make this move available for all compatible Pokémon.'],
    ['hm01','Cut','Normal','Physical','50','This HM can be used again.'],
  ]) {
    await page.locator(`.inventory-item[data-item-id="${id}"] strong`).click();
    const modal=page.getByRole('dialog',{name:new RegExp(move)}), details=modal.getByRole('region',{name:`${move} move details`});
    await expect(details).toContainText(type);await expect(details).toContainText(category);
    await expect(details.locator('dl div').first()).toContainText(power);
    await expect(details).toContainText('Accuracy');await expect(details).toContainText('PP');await expect(details).toContainText(use);
    await expect(modal.getByText(/Teaches .*\(.*\)/)).toHaveCount(0);
    for(const [width,height] of [[320,568],[393,852],[852,393]]) {
      await page.setViewportSize({width,height});
      expect(await modal.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth})).toBe(true);
    }
    await modal.getByRole('button',{name:/^(Close|Done)$/}).click();
  }
});
