import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

async function setupBag(page) {
  const { store } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: ['qa-0'], idleExpedition: null });
  p.trainerBattles.rival.done = [];
  p.party[0].level = 5;
  p.party[0].cond = { hp: 1, at: Date.now(), hold: true };
  p.items = { ...p.items, rarecandy: 3, potion: 3, naturemint: 3 };
  await page.addInitScript(data => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', JSON.stringify(data));
    localStorage.setItem('rivals.whats-changed.v1', '1.3.0');
  }, d);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Items/ }).click();
}
async function openItem(page, id, name) {
  await page.locator(`.inventory-item[data-item-id="${id}"] strong`).click();
  await page.locator('.item-info').getByRole('button', { name: 'Use', exact: true }).click();
  await page.locator('.idle-picker-party-row:not(:disabled)').first().click();
  const modal = page.getByRole('dialog', { name: `Use ${name}` });
  await expect(modal).toBeVisible();
  return modal;
}
for (const [id, name] of [['rarecandy', 'Rare Candy'], ['potion', 'Potion'], ['naturemint', 'Nature Mint']]) {
  test(`${name} confirmation fits and has one unobstructed heading`, async ({ page }) => {
    await setupBag(page);
    const modal = await openItem(page, id, name);
    await expect(modal.getByRole('heading', { name, exact: true })).toHaveCount(1);
    await expect(modal.locator('.inventory-action.panel')).toHaveCount(0);
    if (id === 'rarecandy') {
      await expect(modal.getByText('Quantity', { exact: true })).toBeVisible();
      await modal.getByRole('button', { name: 'Increase Rare Candy quantity' }).click();
      await expect(modal.getByRole('button', { name: /Use 2 Rare Cand/ })).toBeVisible();
    }
    for (const [width, height] of [[320, 568], [393, 852], [852, 393]]) {
      await page.setViewportSize({ width, height });
      const layout = await modal.evaluate(el => {
        const m = el.getBoundingClientRect(), h = el.querySelector('header').getBoundingClientRect(), body = el.querySelector('.inventory-action').getBoundingClientRect();
        return { inside: m.left >= 0 && m.right <= innerWidth && m.top >= 0 && m.bottom <= innerHeight, headingBefore: h.bottom <= body.top, overflow: el.scrollWidth <= el.clientWidth };
      });
      expect(layout).toEqual({ inside: true, headingBefore: true, overflow: true });
      await modal.getByRole('button', { name: 'Cancel' }).scrollIntoViewIfNeeded();
      await expect(modal.getByRole('button', { name: 'Cancel' })).toBeVisible();
    }
  });
}

test('Bag filters and search stay on one row', async ({ page }) => {
  await setupBag(page);
  for (const [width, height] of [[320, 568], [393, 852], [852, 393]]) {
    await page.setViewportSize({ width, height });
    const toolbar = page.locator('.bag-filters');
    const aligned = await toolbar.evaluate(el => {
      const children = [...el.children].map(child => child.getBoundingClientRect());
      return children.every(rect => Math.abs(rect.top + rect.height / 2 - (children[0].top + children[0].height / 2)) < 2 && rect.right <= innerWidth) && el.scrollWidth <= el.clientWidth;
    });
    expect(aligned).toBe(true);
  }
  await page.getByRole('button', { name: 'Search items', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search Bag items' }).fill('rare candy');
  await expect(page.locator('.inventory-item[data-item-id="rarecandy"]')).toBeVisible();
  await expect(page.locator('.inventory-item[data-item-id="potion"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close item search' }).click();
  await expect(page.locator('.inventory-item[data-item-id="potion"]')).toBeVisible();
});
