import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { addEgg } from '../shared/eggs.js';

for (const width of [320, 393, 430]) {
  test(`waiting eggs can be filtered and sorted by rarity and Pokémon at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
    Object.assign(p, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], badges: [] });
    p.trainerBattles.rival.done = [];
    p.eggs = { list: [], counter: 0, breed: {}, hatched: [] };
    addEgg(p, { species: 'Pidgey', tier: 'common', source: 'breeding', parent: 'Pidgey' });
    addEgg(p, { species: 'Pidgey', tier: 'rare', source: 'breeding', parent: 'Pidgey' });
    addEgg(p, { species: 'Rattata', tier: 'rare', source: 'breeding', parent: 'Rattata' });
    addEgg(p, { species: 'Zubat', tier: 'legendary' });
    await page.addInitScript(saved => {
      localStorage.setItem('rivals.mode', 'guest'); localStorage.setItem('rivals.guest.v1', saved);
      localStorage.setItem('rivals.eggsIntroSeen', '1'); localStorage.setItem('rivals.whats-changed.v1', '1.5.2');
      localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['gym', 'trainers', 'research', 'quests', 'journal', 'pokemon', 'idle', 'oak-lab', 'eggs', 'daycare']));
      const q = JSON.parse(saved).player; localStorage.setItem(`rivals.egg-notice.v1:guest:${q.trainerId || q.name}`, String(q.eggs.receivedCount || 0));
    }, JSON.stringify(data));
    await page.goto('/'); await expect(page.locator('.opening-animation')).toHaveCount(0, { timeout: 30000 });
    const got = page.getByRole('button', { name: 'Got it', exact: true }); if (await got.isVisible()) await got.click();
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Pokémon/ }).click();
    await page.getByRole('button', { name: /^Eggs waiting:/ }).click();
    const cards = page.locator('.egg-square');
    await expect(cards).toHaveCount(4);
    const sortBtn = page.getByRole('button', { name: /^Sort:/ }), rarityBtn = page.getByRole('button', { name: /^Rarity:/ });
    const pick = async (btn, name) => { await btn.click(); await page.getByRole('radio', { name }).click(); };
    await expect(page.getByLabel('Pokémon', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Clear' })).toHaveCount(0);
    // the glyphs sit on the heading row, to the right of the heading
    const head = await page.getByRole('heading', { name: /^Eggs waiting/ }).boundingBox(), glyph = await sortBtn.boundingBox(), r = await rarityBtn.boundingBox();
    expect(Math.abs((glyph.y + glyph.height / 2) - (head.y + head.height / 2))).toBeLessThan(24);
    expect(glyph.x).toBeGreaterThan(head.x + 20);
    expect(r.x + r.width).toBeLessThanOrEqual(width);
    expect(r.x + r.width).toBeGreaterThan(width - 40);
    await pick(rarityBtn, 'Rare');
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole('status').filter({ hasText: 'Showing 2 of 4' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(cards).toHaveCount(4);
    // popup standard: X closes, tapping outside closes
    await sortBtn.click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await rarityBtn.click();
    await page.locator('.modal-backdrop').click({ position: { x: 2, y: 2 } });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await pick(sortBtn, 'Rarest first');
    await expect(cards.first()).toHaveAttribute('data-tier', 'legendary');
    await pick(sortBtn, 'Most common first');
    await expect(cards.first()).toHaveAttribute('data-tier', 'common');
    await pick(sortBtn, 'Pokémon A to Z');
    await expect(cards.last()).toHaveAttribute('data-tier', 'legendary'); // surprise eggs go last
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `/tmp/egg-filters-${width}.png` });
  });
}
