import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

for (const level of [48, 50]) {
  test(`Home does not show a finished species point target (family level ${level})`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player;
    Object.assign(p, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [],
      speciesLog: { Torkoal: { defeated: 350 } }, speciesResearch: { Torkoal: 4 } });
    p.trainerBattles.rival.done = [];
    Object.assign(p.party[0], { species: 'Torkoal', level, shiny: false });
    await page.addInitScript(({data, key}) => {
      localStorage.setItem('rivals.mode', 'guest');
      localStorage.setItem(key, JSON.stringify(data));
      // Test the Goals card, not a historical What's Changed release count.
      localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
      localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['pokemon','research','oak-lab','journal','quests']));
      localStorage.setItem('rivals.homeLayout.v1', JSON.stringify({order:['goals'],hidden:[],added:[],sizes:{goals:'full'}}));
    }, {data,key:GUEST_KEY});
    await page.goto('/');
    await expect(page.locator('.opening-animation')).toHaveCount(0);
    const card = page.getByRole('region', { name: 'Goals', exact: true });
    await expect(card).not.toContainText('350/350');
    if (level === 48) {
      await expect(card).toContainText('Raise one to Lv. 50');
      await expect(card).toContainText('48/50');
    } else {
      await expect(card).not.toContainText('Torkoal research');
      await expect(card.getByRole('status', { name: /ready/ })).toBeVisible();
      await card.getByRole('button', { name: 'Open goals' }).click();
      await expect(page.getByRole('heading', { name: 'Goals', exact: true })).toBeVisible();
    }
  });
}
