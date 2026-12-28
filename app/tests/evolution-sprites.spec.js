import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

for (const shiny of [false, true]) test(`evolution requirements show ${shiny ? 'shiny' : 'regular'} target sprites`, async ({page}) => {
  const {store} = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, {currentRegion:'kanto', regionsOpen:[], regionChampions:[], teamIds:['qa-0']});
  p.trainerBattles.rival.done = [];
  Object.assign(p.party[0], {species:'Eevee', shiny, level:20, moveIds:['tackle']});
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode','guest');
    localStorage.setItem('rivals.guest.v1',JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1','1.5.9');
    localStorage.setItem('rivals.game-preferences.v1',JSON.stringify({visualStyle:'gen4'}));
    localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['pokemon','idle','research','quests','journal']));
  },data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button',{name:"Close what's changed"});
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Pokémon/}).click();
  await page.locator('.pokemon-row').filter({hasText:'Eevee'}).click();
  await page.getByRole("button", {name:"Other evolution paths"}).click();
  const rows = page.locator('.evolution-requirement');
  expect(await rows.count()).toBeGreaterThan(1);
  const vaporeon = rows.filter({hasText:'Vaporeon'});
  const sprite = vaporeon.getByRole('img',{name:`${shiny ? 'Shiny ' : ''}Vaporeon`});
  await expect(sprite).toBeVisible();
  await expect(sprite.locator('image')).toHaveAttribute('href', new RegExp(`/gen4${shiny ? '-shiny' : ''}/vaporeon\\.png$`));
  await expect(vaporeon).toContainText('Water Stone');
  for (const [width,height] of [[320,740],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    expect(await vaporeon.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});
