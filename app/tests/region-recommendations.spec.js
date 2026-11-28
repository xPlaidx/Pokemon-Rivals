import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

test('new Sinnoh recommendations follow badge progression in simulation', async ({ page }) => {
  const { store } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { simulated: true, simRegionLock: true, currentRegion: 'sinnoh', regionsOpen: ['johto', 'hoenn', 'sinnoh'], regionChampions: [], badges: [], teamIds: ['qa-0'] });
  d.player.trainerBattles.rival.done = [];
  d.player.pokedex.caught = [];
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.3.0');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Expeditions/ }).click();
  await page.locator('.expedition-region').filter({ hasText: 'Sinnoh' }).click();
  const recommendations = page.getByRole('region', { name: 'Up next' });
  await expect(recommendations).toBeVisible();
  await expect(recommendations).not.toContainText('Victory Road');
  await expect(recommendations).not.toContainText('Stark Mountain');
  await expect(recommendations.locator('.up-next-tile').first()).toContainText(/Route 20[1-3]|Lake Verity|Oreburgh/);
});
