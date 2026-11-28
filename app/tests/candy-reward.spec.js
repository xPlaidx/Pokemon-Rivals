import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

test('species research reward identifies each candy family and its sprite', async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-0"] });
  data.player.trainerBattles.rival.done = [];
  data.player.speciesLog = { Pidgey: { caught: 4 }, Pikachu: { caught: 4 } };
  data.player.speciesResearch = {};
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.3.0');
  }, data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('button', { name: 'Open goals' }).click();
  await page.locator('#goal-species-research').getByRole('button', { name: /Claim/ }).click();
  const popup = page.getByRole('dialog', { name: 'Rewards received' });
  await expect(popup).toContainText('Pidgey Candy ×2');
  await expect(popup).toContainText('Pichu Candy ×2');
  await expect(popup.locator('li').filter({ hasText: 'Pidgey Candy' }).getByRole('img', { name: /Pidgey/ })).toBeVisible();
  await expect(popup.locator('li').filter({ hasText: 'Pichu Candy' }).getByRole('img', { name: /Pichu/ })).toBeVisible();
  await expect(popup).not.toContainText('Family Candy');
});
