import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

// The popup standard (docs/POPUPS-AUDIT.md): capped height, no swipe to dismiss, tap outside closes, long popups pin a close
// control at the top and the bottom, and scrolling popups show a thin scrollbar.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }, { width: 852, height: 393 }];
const open = async (page, name) => { await page.getByRole('button', { name, exact: true }).click(); return page.locator('.popup-panel').first(); };
const dialog = page => page.getByRole('dialog');

for (const scheme of ['light', 'dark']) {
  test(`popups stay within the screen with pinned close controls (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    mkdirSync('work/popup-standard', { recursive: true });
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto('/tests/fixtures/popup-standard.html');
      for (const name of ['split', 'steps', 'held', 'tall', 'confirm', 'required']) {
        await page.getByRole('button', { name, exact: true }).click();
        const panel = dialog(page);
        await expect(panel).toBeVisible();
        await expect(panel).toHaveClass(/popup-panel/);
        await page.waitForTimeout(600); // the popup springs in
        const box = await panel.boundingBox();
        expect(box.height).toBeLessThanOrEqual(size.height * 0.85 + 1);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const scrolls = await panel.evaluate(el => el.scrollHeight > el.clientHeight + 2);
        const dismissible = await panel.getAttribute('data-popup-dismissible');
        if (scrolls && dismissible === 'true') {
          // A close control pinned at the top and at the bottom, still on screen after scrolling the middle.
          await panel.evaluate(el => { el.scrollTop = el.scrollHeight / 2; });
          const top = panel.locator(':scope > .popup-bar-top button'), bottom = panel.locator(':scope > .popup-bar-bottom button');
          for (const b of [top, bottom]) {
            await expect(b).toBeVisible();
            const r = await b.boundingBox();
            expect(r.height).toBeGreaterThanOrEqual(40);
            expect(r.y).toBeGreaterThanOrEqual(box.y - 1);
            expect(r.y + r.height).toBeLessThanOrEqual(box.y + box.height + 1);
          }
          // The scrollbar is styled so iOS shows it.
          expect(await panel.evaluate(el => getComputedStyle(el, '::-webkit-scrollbar').width)).toBe('5px');
        }
        if (name === 'tall' && size.width === 393) await page.screenshot({ path: `work/popup-standard/tall-${scheme}-393.png` });
        if (name === 'tall') await page.screenshot({ path: `work/popup-standard/tall-${scheme}-${size.width}x${size.height}.png` });
        if (name === 'required') {
          await expect(panel.locator(':scope > .popup-bar')).toHaveCount(0); // no tap-outside, so no close bars either
          await page.getByRole('button', { name: 'Pick', exact: true }).click();
        } else {
          await page.mouse.click(2, 2); // tap outside
          await expect(dialog(page)).toHaveCount(name === 'steps' ? 1 : 0);
          if (name === 'steps') await page.getByRole('button', { name: 'No thanks' }).click();
        }
        await expect(dialog(page)).toHaveCount(0);
      }
    }
  });
}

test('a popup is never swiped away, but a tap outside closes it and a confirmation cancels', async ({ page }) => {
  await page.goto('/tests/fixtures/popup-standard.html');
  await page.getByRole('button', { name: 'tall', exact: true }).click();
  const panel = dialog(page), box = await panel.boundingBox();
  // Flick it down, up, left and right with real touches.
  const cdp = await page.context().newCDPSession(page);
  const touch = async (from, to) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const x = box.x + box.width / 2, y = box.y + 30;
  for (const [a, b] of [[{ x, y }, { x, y: y + 300 }], [{ x, y: y + 200 }, { x, y }], [{ x: x + 60, y }, { x: x - 150, y }], [{ x: box.x + 4, y }, { x: box.x + 300, y }]]) await touch(a, b);
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(el => el.style.transform)).toBe('');
  // The pinned close buttons close it; so does a tap outside.
  await panel.locator(':scope > .popup-bar-top button').click();
  await expect(dialog(page)).toHaveCount(0);
  // A destructive confirmation: tap outside cancels and never confirms.
  await page.getByRole('button', { name: 'confirm', exact: true }).click();
  await page.mouse.click(2, 2);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByLabel('released')).toHaveText('0');
  await page.getByRole('button', { name: 'confirm', exact: true }).click();
  await page.getByRole('button', { name: 'Release', exact: true }).click();
  await expect(page.getByLabel('released')).toHaveText('1');
});
