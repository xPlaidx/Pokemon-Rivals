import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

async function enter(page, change) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: [data.player.party[0].id] });
  data.player.trainerBattles.rival.done = [];
  change(data.player);
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode', 'guest');
    if (!localStorage.getItem('rivals.guest.v1')) localStorage.setItem('rivals.guest.v1', JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '2.0.3');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['eggs', 'daycare', 'pokemon', 'trainers', 'gym', 'idle', 'research', 'quests', 'journal']));
  }, data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
}
const openDayCare = async page => {
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Pokémon/ }).click();
  await page.getByRole('button', { name: /^Eggs/ }).click();
  await page.getByRole('button', { name: /^Day Care/ }).click();
};
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);

test('Day Care shows each parent’s held item and changes or removes it from one sheet', async ({ page }) => {
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await enter(page, p => {
    p.party.push({ id: 'dad', species: 'Pidgeotto', gender: 'M', level: 20, xp: 0, heldItem: 'everstone' }, { id: 'mom', species: 'Pidgey', gender: 'F', level: 20, xp: 0 });
    p.daycare = { pairs: [{ a: 'dad', b: 'mom', last: Date.now(), eggs: [] }] };
    p.items = { ...p.items, destinyknot: 1, everstone: 0 };
  });
  await openDayCare(page);
  const slots = page.locator('.daycare-slot[data-filled="true"]');
  await expect(slots.nth(0)).toContainText('Everstone');
  await expect(slots.nth(1)).toContainText('No item');
  for (const width of [320, 393, 430]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const b of await page.locator('.daycare-slot .daycare-item').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(36);
  }
  // Give the mother a Destiny Knot with a single tap.
  await slots.nth(1).getByRole('button', { name: /Change held item/ }).click();
  const sheet = page.getByRole('dialog', { name: /held item/i });
  await expect(sheet).toBeVisible();
  mkdirSync('work/daycare-items', { recursive: true });
  await page.screenshot({ path: 'work/daycare-items/sheet-430.png' });
  await sheet.getByRole('button', { name: /Destiny Knot/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(slots.nth(1)).toContainText('Destiny Knot');
  expect((await saved(page)).party.find(c => c.id === 'mom').heldItem).toBe('destinyknot');
  // It is still there after a reload.
  await page.reload();
  await openDayCare(page);
  await expect(slots.nth(1)).toContainText('Destiny Knot');
  await expect(slots.nth(0)).toContainText('Everstone');
  // Take the Everstone back.
  await slots.nth(0).getByRole('button', { name: /Change held item/ }).click();
  await page.getByRole('dialog', { name: /held item/i }).getByRole('button', { name: 'Take back' }).click();
  await expect(slots.nth(0)).toContainText('No item');
  const after = await saved(page);
  expect(after.party.find(c => c.id === 'dad').heldItem ?? null).toBeNull();
  expect(after.items.everstone).toBe(1);
  expect(errors).toEqual([]);
});

test('the Day Care picker bar sits above the box tiles and changes the item in one tap', async ({ page }) => {
  page.setDefaultTimeout(10000);
  await enter(page, p => {
    p.party.push({ id: 'mom', species: 'Pidgey', gender: 'F', level: 20, xp: 0 }, { id: 'dad', species: 'Pidgeotto', gender: 'M', level: 20, xp: 0 });
    p.teamIds = [p.party[0].id, 'mom', 'dad'];
    p.daycare = { pairs: [{ a: null, b: null, last: Date.now(), eggs: [] }] };
    p.items = { ...p.items, destinyknot: 1 };
  });
  await openDayCare(page);
  await page.locator('.daycare-slot[data-filled="false"]').first().click();
  await page.getByRole('button', { name: /^Pidgeotto, male, level 20/ }).click();
  const bar = page.locator('.daycare-pick-bar');
  await expect(bar).toBeVisible();
  const before = await bar.boundingBox();
  // Nothing from the tiles is painted over the bar.
  expect(await bar.evaluate(el => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + 24, r.y + r.height / 2); return el.contains(hit); })).toBe(true);
  await bar.getByRole('button', { name: /Change/ }).click();
  await page.getByRole('dialog', { name: /held item/i }).getByRole('button', { name: /Destiny Knot/ }).click();
  await expect(bar).toContainText('Destiny Knot');
  const afterBox = await bar.boundingBox();
  expect(Math.abs(afterBox.height - before.height)).toBeLessThan(3);
  mkdirSync('work/daycare-items', { recursive: true });
  await page.screenshot({ path: 'work/daycare-items/picker-393.png' });
  await bar.getByRole('button', { name: 'Leave at Day Care' }).click();
  await expect(page.locator('.daycare-slot[data-filled="true"]').first()).toContainText('Destiny Knot');
});

test('the held item sheet has a search box and is not dismissed by swiping', async ({ page }) => {
  page.setDefaultTimeout(10000);
  await enter(page, p => {
    p.party.push({ id: 'dad', species: 'Pidgeotto', gender: 'M', level: 20, xp: 0 }, { id: 'mom', species: 'Pidgey', gender: 'F', level: 20, xp: 0 });
    p.daycare = { pairs: [{ a: 'dad', b: 'mom', last: Date.now(), eggs: [] }] };
    p.items = { ...p.items, destinyknot: 1, everstone: 2, charcoal: 3 };
  });
  await openDayCare(page);
  await page.locator('.daycare-slot[data-filled="true"]').nth(1).getByRole('button', { name: /Change held item/ }).click();
  const sheet = page.getByRole('dialog', { name: /held item/i });
  const search = sheet.getByRole('searchbox', { name: 'Search held items' });
  await search.fill('ever');
  await expect(sheet.locator('.egg-pick')).toHaveCount(1);
  await expect(sheet).toContainText('Everstone');
  await search.fill('zzz');
  await expect(sheet).toContainText('No items match your search.');
  await search.fill('');
  await expect(sheet.locator('.egg-pick')).not.toHaveCount(0);
  // A downward drag no longer dismisses or moves the sheet.
  const box = await sheet.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 400, { steps: 8 });
  await page.mouse.up();
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate(el => el.style.transform)).toBe('');
});
