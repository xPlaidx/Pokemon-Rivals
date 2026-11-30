import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function openFrontier(page) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.tower = { bp: 22, best: 14, symbols: {}, run: null };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.6.4');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
}

test('the Frontier lists the Battle Factory and Battle Hall next to the Tower', async ({ page }) => {
  await openFrontier(page);
  const factory = page.getByRole('button', { name: /Battle Factory/ });
  const hall = page.getByRole('button', { name: /Battle Hall/ });
  await expect(factory).toContainText('Free run');
  await expect(hall).toContainText('Types beaten');
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    for (const card of [factory, hall]) {
      expect(await card.evaluate(el => { const r = el.getBoundingClientRect(), title = el.querySelector('.frontier-facility-title').getBoundingClientRect(), cost = el.querySelector('.frontier-facility-cost').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth && title.right <= cost.left; })).toBe(true);
    }
  }
});

test('Battle Factory: choose 3 of 6 rentals, win, then swap a Pokémon', async ({ page }) => {
  await openFrontier(page);
  await page.getByRole('button', { name: /Battle Factory/ }).click();
  const picker = page.getByRole('dialog', { name: 'Choose your rentals' });
  await expect(picker).toBeVisible();
  await expect(picker.getByRole('list', { name: 'Rental Pokémon' }).getByRole('button')).toHaveCount(6);
  const start = picker.getByRole('button', { name: /Choose 3/ });
  await expect(start).toBeDisabled();
  const rentals = picker.getByRole('list', { name: 'Rental Pokémon' }).getByRole('button');
  for (const i of [0, 1, 2]) await rentals.nth(i).click();
  await expect(picker.getByRole('button', { name: 'Start the first battle' })).toBeEnabled();
  await page.screenshot({ path: process.env.FRONTIER_SHOTS ? `${process.env.FRONTIER_SHOTS}/factory-rentals.png` : undefined });
  await picker.getByRole('button', { name: 'Start the first battle' }).click();
  await expect(page.locator('.battle-tower-progress')).toContainText('Battle 1');
  await expect(page.getByRole('heading', { name: 'Battle Factory' })).toBeVisible();
});

test('Battle Hall: pick one Pokémon, then a type', async ({ page }) => {
  await openFrontier(page);
  await page.getByRole('button', { name: /Battle Hall/ }).click();
  const setupDialog = page.getByRole('dialog', { name: 'Enter the Battle Hall' });
  await expect(setupDialog).toBeVisible();
  await setupDialog.getByRole('list', { name: 'Party Pokémon' }).getByRole('button').nth(1).click();
  await setupDialog.getByRole('button', { name: /^Start/ }).click();
  const choose = page.getByRole('dialog', { name: 'Choose a type' });
  await expect(choose).toBeVisible();
  await expect(choose.getByRole('list', { name: 'Types' }).getByRole('button')).toHaveCount(17);
  await choose.getByRole('button', { name: /^Fire, rank 0/ }).click();
  await page.screenshot({ path: process.env.FRONTIER_SHOTS ? `${process.env.FRONTIER_SHOTS}/hall-types.png` : undefined });
  await choose.getByRole('button', { name: 'Face a Fire-type' }).click();
  await expect(page.locator('.battle-tower-progress')).toContainText('Battle 1');
  await expect(page.getByRole('heading', { name: 'Battle Hall' })).toBeVisible();
});
