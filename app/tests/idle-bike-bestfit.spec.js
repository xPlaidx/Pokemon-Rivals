import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { IDLE_BONUS_FILTERS } from '../shared/idle-bonus.js';

const SEEN = ['gym', 'trainers', 'research', 'quests', 'journal', 'pokemon', 'idle', 'oak-lab'];
const nav = (p) => p.getByRole('navigation', { name: 'Main navigation' });
async function seed(page, { bike = 'acro', coal = 3, tips = [...SEEN, 'bike'], extra = false } = {}) {
  page.setDefaultTimeout(15000);
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], badges: ['boulder', 'cascade'], rivalPending: false, simulated: true, finiteSupplies: true, balls: 30, tickets: 20 });
  p.trainerBattles.rival.done = [];
  p.party = p.party.map((m, i) => ({ ...m, species: ['Pidgey', 'Rattata', 'Bulbasaur', 'Charmander', 'Squirtle', 'Pikachu'][i % 6], level: 20, xp: 0, moveIds: undefined }));
  if (extra) p.party.push({ ...p.party[0], id: 'pelipper-filter-fixture', species: 'Pelipper', nickname: 'Bay Scout', favorite: true, shiny: true });
  p.teamIds = p.teamIds.slice(0, 1);
  p.boxSlots = undefined;
  p.items = { ...(p.items || {}), torkoalcoal: coal };
  p.oak = { ...(p.oak || {}), projects: { ...(p.oak?.projects || {}), cycleworks: 2400, ...(bike === 'mach' ? { acrotuning: 3600 } : {}) } };
  p.bike = { rides: bike === 'mach' ? 15 : 2 };
  await page.route('**/api/**', (r) => r.abort());
  await page.addInitScript(({ saved, tips }) => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', saved);
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(tips));
  }, { saved: JSON.stringify(data), tips });
  await page.goto('/');
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const got = page.getByRole('button', { name: 'Got it', exact: true });
  if (await got.isVisible()) await got.click();
}
async function openIdle(page) {
  await nav(page).getByRole('button', { name: /^Expeditions/ }).click();
  await page.locator('.expedition-region').filter({ hasText: 'Kanto' }).click();
  await page.getByRole('searchbox', { name: 'Find a location' }).fill('Route 1');
  await page.getByRole('button', { name: 'Open Route 1', exact: true }).click();
  await page.getByRole('button', { name: 'Idle Route 1', exact: true }).click();
}
const fits = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

for (const [bike, coal] of [['acro', 3], ['mach', 12], ['acro', 0]]) {
  test(`bike row is just a switch and the Coal count (${bike}, ${coal} Coal)`, async ({ page }) => {
    await seed(page, { bike, coal });
    await openIdle(page);
    const section = page.getByRole('region', { name: 'Ride a bike' });
    await expect(section).toContainText(`${coal} Torkoal Coal`);
    await expect(section).not.toContainText('instead of 4');
    await expect(section).not.toContainText('more rides');
    const toggle = section.getByRole('switch');
    if (coal === 0) await expect(toggle).toBeDisabled();
    else {
      await expect(toggle).not.toBeChecked();
      await toggle.click();
      await expect(toggle).toBeChecked();
    }
    for (const width of [320, 393, 430]) {
      await page.setViewportSize({ width, height: 852 });
      await fits(page);
      const box = await section.boundingBox();
      expect(box.width).toBeLessThanOrEqual(width);
      await section.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `/tmp/bike-${bike}-${coal}-${width}.png` });
    }
  });
}

test('the bike explainer pops up once, then lives behind the info button', async ({ page }) => {
  await seed(page, { tips: SEEN });
  await openIdle(page);
  const dialog = page.getByRole('dialog', { name: /Rydel/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Got it' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'How the bike works' }).click();
  await expect(dialog).toBeVisible();
});

test('Best Fit filters the idle collection to Good and Great fits, and only there', async ({ page }) => {
  if (process.env.RIVALS_BONUS_CURRENT) await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seed(page, { bike: 'acro', coal: process.env.RIVALS_BONUS_CURRENT ? 3 : 1, tips: [...SEEN, 'bike'], extra: !!process.env.RIVALS_BONUS_CURRENT });
  await openIdle(page);
  await page.getByRole('button', { name: /Expedition Party/i }).click();
  await page.getByRole('tab', { name: 'Party' }).click();
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Collection' }).click();
  const sort = page.getByRole('combobox', { name: 'Sort' });
  await expect(sort.locator('option', { hasText: 'Best Fit' })).toHaveCount(1);
  const slots = page.locator('.idle-storage-picker .box-slot:not(.empty)');
  const before = await slots.count();
  expect(before).toBeGreaterThan(2);
  await sort.selectOption('bestfit');
  const after = await slots.count();
  if (process.env.RIVALS_BONUS_CURRENT) {
    await sort.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.RIVALS_BONUS_CURRENT, animations: 'disabled' });
  }
  expect(after).toBeGreaterThan(0);
  expect(after).toBeLessThanOrEqual(before);
  for (const label of await slots.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))) expect(label).toMatch(/Good Fit|Great Fit/);
});

test('bonus dropdown follows Best Fit and uses real type contributions without changing the expedition selection', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seed(page, { extra: true });
  await openIdle(page);
  await page.getByRole('button', { name: /Expedition Party/i }).click();
  await page.getByRole('tab', { name: 'Collection' }).click();
  const sort = page.getByRole('combobox', { name: 'Sort' });
  const options = await sort.locator('option').allTextContents();
  expect(options.slice(options.indexOf('Best Fit'))).toEqual(['Best Fit', '+EXP', '+Catch', '+Items', '+Rare']);
  const slots = page.locator('.idle-storage-picker .box-slot:not(.empty)');
  const labels = () => slots.evaluateAll(els => els.map(e => e.getAttribute('aria-label').split(',')[0]));
  await sort.selectOption('bestfit');
  const best = await labels();
  expect(best).toContain('Rattata');
  const expected = [best, ['Rattata'], ['Bulbasaur', 'Squirtle', 'Bay Scout'], ['Bay Scout']];
  for (const [i, { id }] of IDLE_BONUS_FILTERS.entries()) {
    await sort.selectOption(id);
    expect(await labels()).toEqual(expected[i]);
  }
  await slots.first().click();
  await expect(page.getByRole('button', { name: 'Remove Bay Scout' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search Pokémon' });
  await search.fill('Squirtle');
  await expect(slots).toHaveCount(0);
  await expect(page.getByText('No Pokémon match your search and filters.')).toBeVisible();
  await sort.selectOption('bonus-forager');
  expect(await labels()).toEqual(['Squirtle']);
  await search.clear();
  await page.getByRole('button', { name: 'Favorites only' }).click();
  await page.getByRole('button', { name: 'Shiny only' }).click();
  expect(await labels()).toEqual(['Bay Scout']);
  await expect(page.getByRole('button', { name: 'Remove Bay Scout' })).toBeVisible();
  await page.getByRole('button', { name: 'Favorites only' }).click();
  await page.getByRole('button', { name: 'Shiny only' }).click();
  if (process.env.RIVALS_BONUS_PREVIEW) {
    await sort.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.RIVALS_BONUS_PREVIEW, animations: 'disabled' });
  }
  for (const [width, height] of [[320,740],[852,393]]) {
    await page.setViewportSize({ width, height });
    await fits(page);
  }
  await page.getByRole('tab', { name: 'Party' }).click();
  await expect(sort).toHaveCount(0);
  await expect(page.locator('.idle-picker-party-row')).toContainText('Pidgey');
  await page.getByRole('tab', { name: 'Collection' }).click();
  await expect(sort).toHaveValue('bonus-forager');
  await expect(page.getByRole('button', { name: 'Remove Bay Scout' })).toBeVisible();
});
