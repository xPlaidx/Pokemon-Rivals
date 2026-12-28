import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

function fixture() {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], items: { ...data.player.items, tm02: 1, tm06: 1, hm01: 1 } });
  data.player.trainerBattles.rival.done = [];
  data.player.teamIds = [data.player.party[0].id];
  data.player.party[0].level = 100;
  return data;
}
async function openPicker(page) {
  await page.addInitScript(saved => {
    localStorage.setItem('rivals.mode', 'guest'); localStorage.setItem('rivals.guest.v1', saved);
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle', 'gym', 'trainers', 'research', 'quests', 'journal', 'pokemon', 'oak-lab']));
  }, JSON.stringify(fixture()));
  await page.goto('/'); await expect(page.locator('.home-party-card').first()).toBeVisible();
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const got = page.getByRole('button', { name: 'Got it', exact: true }); if (await got.isVisible()) await got.click();
  await page.locator('.home-party-sprites button').first().click();
  await page.getByRole('button', { name: 'Moves', exact: true }).click();
  await page.locator('.move-picker-field').click();
  await expect(page.locator('.move-picker-list')).toBeVisible();
  // Centre the list so the popup's pinned heading never sits over it.
  await page.locator('.move-picker-list').evaluate(el => el.scrollIntoView({ block: 'center' }));
}
const hold = async (page, loc, during) => {
  await loc.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const box = await loc.boundingBox(), x = box.x + box.width / 2 - 20, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await during?.(x, y);
  await page.waitForTimeout(900);
  await page.mouse.up();
  // A mouse release is a click (a finger lifted after a scroll is not), so reopen the list if it picked a move.
  if (!(await page.locator('.move-picker-list').isVisible())) await page.locator('.move-picker-field').click();
};

for (const [width, height] of [[320, 568], [393, 852], [430, 932]]) {
  test(`Move Learner list at ${width}px: full move info, scroll never opens details, deliberate hold does`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openPicker(page);
    const list = page.locator('.move-picker-list'), options = list.getByRole('option');
    expect(await options.count()).toBeGreaterThan(3);
    // Each learnable move shows what Known moves show: category, power, accuracy, PP and type.
    const first = options.first();
    await expect(first.locator('.move-cat')).toBeVisible();
    await expect(first.locator('.move-stats')).toContainText('Pwr');
    await expect(first.locator('.move-stats')).toContainText('Acc');
    await expect(first.locator('.move-stats')).toContainText('PP');
    await expect(first.locator('.move-card-type')).toBeVisible();
    expect(await list.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect((await first.boundingBox()).height).toBeGreaterThanOrEqual(64);
    const dialog = page.getByRole('dialog', { name: /details$/ });
    // Finger rests, then the list scrolls: no details, even after pausing.
    await hold(page, first, () => list.evaluate(el => { el.scrollTop += 80; }));
    await expect(dialog).toHaveCount(0);
    // Finger drags a little: no details.
    await list.evaluate(el => { el.scrollTop = 0; });
    await hold(page, options.first(), (x, y) => page.mouse.move(x, y + 30, { steps: 4 }));
    await expect(dialog).toHaveCount(0);
    // The (i) button opens full details.
    await first.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await first.locator('xpath=following-sibling::button').click({ timeout: 8000 });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Accuracy');
    await dialog.getByRole('button', { name: 'Close move details' }).click();
    await expect(dialog).toHaveCount(0);
    // An intentional press and hold on one move opens its details.
    await hold(page, options.first());
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Power');
    await dialog.getByRole('button', { name: 'Close move details' }).click();
  });
}
