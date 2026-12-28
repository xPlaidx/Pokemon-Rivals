import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';


// These flows are unrelated to seasonal announcements.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
});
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
    localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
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
  const review = page.getByRole('region', { name: 'Review trade' });
  await expect(review).toContainText('Send Rattata to Test Trainer');
  await expect(review).toContainText('You’ll receive Abra once you both confirm.');
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.party.map(c => c.id), SIMULATED_KEY);
  await page.getByRole('button', { name: 'Back to Battles', exact: true }).click();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.party.map(c => c.id), SIMULATED_KEY)).toEqual(before);
});

test('trade Collection tiles centre each Pokémon at phone widths', async ({ page }) => {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: [p.party[0].id] });
  p.trainerBattles.rival.done = [];
  const species = ['Pidgey', 'Onix', 'Magikarp', 'Gastly', 'Snorlax', 'Diglett'];
  species.forEach((s, i) => { if (p.party[i + 1]) p.party[i + 1].species = s; });
  p.boxSlots = Array(60).fill(null);
  species.forEach((s, i) => { if (p.party[i + 1]) p.boxSlots[i] = p.party[i + 1].id; });
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
  await page.locator('.simulated-friend').filter({ hasText: 'Test Trainer' }).getByRole('button', { name: 'Trade', exact: true }).click();
  await page.getByRole('tab', { name: 'Collection' }).click();
  for (const width of [320, 393, 430]) {
    await page.setViewportSize({ width, height: 800 });
    const tiles = await page.locator('.trade-collection-picker .box-slot:not(.empty)').evaluateAll(els => els.map(el => {
      const t = el.getBoundingClientRect(), s = el.querySelector('.sprite').getBoundingClientRect(), l = el.querySelector('small').getBoundingClientRect();
      // Sprite and level together, against the tile.
      const top = Math.min(s.top, l.top), bottom = Math.max(s.bottom, l.bottom);
      return { dx: Math.abs((s.left + s.right) / 2 - (t.left + t.right) / 2), dy: Math.abs((top + bottom) / 2 - (t.top + t.bottom) / 2) };
    }));
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) { expect(t.dx).toBeLessThan(1.5); expect(t.dy).toBeLessThan(3); }
  }
});
