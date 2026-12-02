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
    // Only on the first load: after a reload the app has already recorded the version it showed.
    if (!localStorage.getItem('rivals.whats-changed.v1')) localStorage.setItem('rivals.whats-changed.v1', '2.0.3');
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
  const sheet2 = page.getByRole('dialog', { name: /held item/i });
  await sheet2.getByRole('button', { name: 'Take back' }).click();
  // The sheet stays open, now showing no item and offering the returned Everstone, so another can be chosen.
  await expect(sheet2).toBeVisible();
  await expect(sheet2.getByRole('button', { name: 'Take back' })).toHaveCount(0);
  await expect(sheet2.getByRole('button', { name: /Everstone/ })).toBeVisible();
  await expect(slots.nth(0)).toContainText('No item');
  for (const width of [320, 393, 430]) {
    await page.setViewportSize({ width, height: 700 });
    const box = await sheet2.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
  }
  await sheet2.getByRole('button', { name: 'Close top' }).click();
  await expect(sheet2).toHaveCount(0);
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

test('the held item sheet has a search box and closes by tap outside or Close but not by swiping', async ({ page }) => {
  page.setDefaultTimeout(10000);
  await enter(page, p => {
    p.party.push({ id: 'dad', species: 'Pidgeotto', gender: 'M', level: 20, xp: 0, heldItem: 'everstone' }, { id: 'mom', species: 'Pidgey', gender: 'F', level: 20, xp: 0 });
    p.daycare = { pairs: [{ a: 'dad', b: 'mom', last: Date.now(), eggs: [] }] };
    p.items = { ...p.items, destinyknot: 1, everstone: 0, luckyegg: 1, focusband: 1 };
  });
  await openDayCare(page);
  const slot = page.locator('.daycare-slot[data-filled="true"]').nth(1);
  const sheet = page.getByRole('dialog', { name: /held item/i });
  for (const width of [320, 393, 430]) {
    await page.setViewportSize({ width, height: 700 });
    await slot.getByRole('button', { name: /Change held item/ }).click();
    await expect(sheet).toBeVisible();
    const search = sheet.getByRole('searchbox', { name: 'Search items' });
    // 16px text so iOS never zooms in, and a full-size tap target.
    expect(await search.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    expect(await search.evaluate(el => parseFloat(getComputedStyle(el).height))).toBeGreaterThanOrEqual(44);
    const heightBefore = (await sheet.boundingBox()).height;
    await search.fill('knot');
    await expect(sheet.getByRole('button', { name: /Destiny Knot/ })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /Lucky Egg/ })).toHaveCount(0);
    // Clear button empties the search and brings every item back.
    await sheet.getByRole('button', { name: 'Clear search' }).click();
    await expect(search).toHaveValue('');
    await expect(sheet.getByRole('button', { name: /Lucky Egg/ })).toBeVisible();
    await search.fill('zzzz');
    await expect(sheet.getByText('No items match your search.')).toBeVisible();
    await search.fill('');
    expect(Math.abs((await sheet.boundingBox()).height - heightBefore)).toBeLessThan(40);
    // Sheet and its Close button stay inside the screen.
    const box = await sheet.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // A swipe down does not close it.
    await sheet.evaluate(el => {
      const fire = (type, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: el, clientX: 100, clientY: y })] }));
      fire('touchstart', 100); fire('touchmove', 260); fire('touchend', 260);
    });
    await page.waitForTimeout(400);
    await expect(sheet).toBeVisible();
    // The bottom Close, the top X and a tap outside all close it.
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await slot.getByRole('button', { name: /Change held item/ }).click();
    await sheet.getByRole('button', { name: 'Close top' }).click();
    await expect(sheet).toHaveCount(0);
    await slot.getByRole('button', { name: /Change held item/ }).click();
    await page.mouse.click(2, 2);
    await expect(sheet).toHaveCount(0);
  }
  // Searching, then choosing still gives the item in one tap.
  await slot.getByRole('button', { name: /Change held item/ }).click();
  await sheet.getByRole('searchbox', { name: 'Search items' }).fill('lucky');
  await sheet.getByRole('button', { name: /Lucky Egg/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(slot).toContainText('Lucky Egg');
});
