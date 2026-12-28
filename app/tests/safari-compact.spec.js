import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { catalog } from '../shared/game-data.js';
import { rodQuestFor } from '../shared/area-quests.js';

async function johtoRun(page, caught) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, { regionsOpen: ['johto'], regionChampions: [], currentRegion: 'johto', tzOffset: 0, badges: ['zephyr', 'hive', 'plain', 'fog', 'storm'], tickets: 9 });
  p.trainerBattles.rival.done = ['champion'];
  const ids = Object.keys(catalog.pokemon);
  p.pokedex.seen = ids;
  p.pokedex.caught = caught ? ids : [];
  p.areaQuests.claimed[rodQuestFor('super-rod', 'johto').id] = true;
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.clock.setFixedTime(new Date(Date.UTC(2026, 10, 29, 13)));
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode', 'guest'); localStorage.setItem('rivals.guest.v1', JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.6.1');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['safari', 'pokemon', 'trainers', 'gym']));
  }, data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" }); if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Expeditions/ }).click();
  await page.locator('.expedition-region').filter({ hasText: 'Johto' }).click();
  await page.getByRole('searchbox', { name: 'Find a location' }).fill('Safari Zone');
  await page.getByRole('button', { name: 'Open Safari Zone', exact: true }).click();
  await page.getByRole('button', { name: /Start a run/ }).click();
}

test('Johto Safari top is compact: one row of areas, one row of methods, time as a chip', async ({ page }) => {
  await johtoRun(page, false);
  for (const [width, height] of [[320, 740], [393, 852]]) {
    await page.setViewportSize({ width, height });
    const rows = sel => page.locator(`${sel} button`).evaluateAll(bs => new Set(bs.map(b => Math.round(b.getBoundingClientRect().top))).size);
    expect(await rows('.safari-areas')).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = await page.locator('.safari-search').boundingBox();
    expect(box.y).toBeLessThan(height * 0.55);
    const first = await page.locator('.safari-finds li').first().boundingBox();
    expect(first.y).toBeLessThan(height * 0.75);
  }
  await expect(page.locator('.safari-time')).toHaveText(/day/i);
  await expect(page.locator('p.safari-note')).toHaveCount(0);
});

for (const caught of [true, false]) test(`Safari encounter ${caught ? 'shows' : 'omits'} the caught Poké Ball`, async ({ page }) => {
  await johtoRun(page, caught);
  for (let i = 0; i < 20 && !(await page.locator('.safari-encounter').count()); i++) {
    await page.locator('.safari-search').click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.safari-encounter')).toBeVisible();
  await expect(page.locator('.safari-encounter .safari-caught-mark')).toHaveCount(caught ? 1 : 0);
  if (caught) for (const [width, height] of [[320, 740], [393, 852], [430, 932]]) {
    // The marker sits in the card's upper-right corner and never touches the sprite.
    await page.setViewportSize({ width, height });
    const cardBox = await page.locator('.safari-encounter').boundingBox(), mark = await page.locator('.safari-caught-mark').boundingBox(), sprite = await page.locator('.safari-stage > *').first().boundingBox();
    expect(mark.x + mark.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
    expect(mark.x + mark.width).toBeGreaterThan(cardBox.x + cardBox.width - 24);
    expect(mark.y - cardBox.y).toBeLessThan(16);
    expect(mark.x).toBeGreaterThanOrEqual(sprite.x + sprite.width);
    if (process.env.SHOTS) await page.locator('.safari-encounter').screenshot({ path: `${process.env.SHOTS}/caught-${width}.png` });
  }
  // The actions sit close under the card instead of leaving a large gap.
  const card = await page.locator('.safari-encounter').boundingBox(), act = await page.locator('.safari-actions').boundingBox();
  expect(act.y + act.height).toBeLessThan(page.viewportSize().height * 0.85);
  expect(card.height).toBeLessThan(260);
});
