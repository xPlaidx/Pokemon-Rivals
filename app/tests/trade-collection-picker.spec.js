import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

test('trade selects from Party or Collection boxes while retaining trade restrictions', async ({ page }) => {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: [p.party[0].id] });
  p.trainerBattles.rival.done = [];
  p.party[0].species = 'Charmander';
  p.party[1].species = 'Pidgey';
  p.party[2].species = 'Rattata';
  p.boxSlots = Array(60).fill(null);
  p.boxSlots[0] = p.party[1].id;
  p.boxSlots[35] = p.party[2].id;
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.3.0');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
  await page.locator('.simulated-friend').filter({ hasText: 'Test Trainer' }).getByRole('button', { name: 'Trade', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose Pokémon' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Party' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.idle-picker-party-row').first()).toBeDisabled();
  await expect(page.locator('.idle-picker-party-row').first()).toContainText('Keep at least one Pokémon');
  await page.getByRole('tab', { name: 'Collection' }).click();
  await expect(page.getByRole('button', { name: /Pidgey, level/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next box' }).click();
  const rattata = page.getByRole('button', { name: /Rattata, level/ });
  await expect(rattata).toBeVisible();
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.locator('.trade-collection-picker').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await rattata.click();
  await expect(page.locator('.trade-pair')).toContainText('Rattata');
  await expect(page.getByRole('button', { name: 'Confirm trade' })).toBeVisible();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.getByRole('tab', { name: 'Collection' }).click();
  await page.getByRole('button', { name: /Rattata, level/ }).click();
  await expect(page.locator('.trade-pair')).toContainText('Rattata');
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.getByRole('button', { name: 'Back to trade' }).click();
  await expect(page.getByRole('button', { name: 'Confirm trade' })).toBeVisible();
});
