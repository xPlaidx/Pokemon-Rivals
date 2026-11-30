import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { gen4Notice } from '../shared/gen4-notice.js';
import { changelog } from '../src/changelog.js';

// A returning player on a new build who has never opened Settings → What's New (its dot is still showing).
async function open(page, { split, gen4, changesSeen = true }) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  p.splitUpdate = { id: 'gen4-move-split', at: Date.now(), until: Date.now() + split, seen: false };
  if (gen4) p.gen4Notice = gen4Notice(p);
  await page.addInitScript(({ data, changed }) => {
    window.webkit = { messageHandlers: { rivalsSteps: { postMessage: async () => ({}) } } };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', JSON.stringify(data));
    localStorage.setItem('rivals.whats-new.seen', 'Version 1.0.0');
    localStorage.setItem('rivals.whats-changed.v1', changed);
  }, { data: d, changed: changesSeen ? changelog[0].version : '1.0.0' });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
}
const dialog = (page, name) => page.getByRole('dialog', { name });
const SPLIT = 'Moves now pick their own stat', STEPS = 'Walk to hatch eggs?', GEN4 = 'What changes for your Pokémon';
const HOUR = 3600000;
// The test save is also due the next region's offer, which takes its turn after the update popups.
const OFFER = 'Champion of Johto!';
async function putOffAndAnswerSteps(page) {
  await expect(dialog(page, OFFER)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await dialog(page, OFFER).getByRole('button', { name: 'Later' }).click();
  await expect(dialog(page, STEPS)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await dialog(page, STEPS).getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('the move split popup, then the steps prompt, show without opening What\'s New', async ({ page }) => {
  await open(page, { split: 24 * HOUR, changesSeen: false });
  await expect(dialog(page, "What's changed")).toBeVisible();
  await expect(dialog(page, SPLIT)).toHaveCount(0);
  await expect(dialog(page, STEPS)).toHaveCount(0);
  await page.getByRole('button', { name: "Close what's changed" }).click();
  await expect(dialog(page, SPLIT)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await dialog(page, SPLIT).getByRole('button', { name: 'Got it' }).click();
  await putOffAndAnswerSteps(page);
});

test('a closed retrain window is not advertised and does not hold back later prompts', async ({ page }) => {
  await open(page, { split: -HOUR });
  await expect(dialog(page, OFFER)).toBeVisible();
  await expect(dialog(page, SPLIT)).toHaveCount(0);
  await putOffAndAnswerSteps(page);
});

test('the Gen 4 and move split popups come first, one at a time', async ({ page }) => {
  await open(page, { split: 24 * HOUR, gen4: true });
  for (const name of [GEN4, SPLIT]) {
    await expect(dialog(page, name)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await dialog(page, name).getByRole('button', { name: 'Got it' }).click();
  }
  await putOffAndAnswerSteps(page);
});
