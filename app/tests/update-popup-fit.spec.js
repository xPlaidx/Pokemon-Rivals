import { test, expect } from '@playwright/test';
// The update popup keeps its buttons in view at every size, and a pinch-zoom never squeezes popups as if the keyboard were up.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }, { width: 852, height: 393 }, { width: 568, height: 320 }];
for (const size of SIZES) {
  test(`update popup fits ${size.width}x${size.height}, also when zoomed`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.addInitScript(() => {
      const vv = new EventTarget(); vv.height = innerHeight; vv.width = innerWidth; vv.offsetTop = 0; vv.scale = 1;
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
      window.__zoom = () => { vv.scale = 2; vv.height = innerHeight / 2; vv.dispatchEvent(new Event('resize')); };
    });
    await page.goto('/tests/fixtures/popup-standard.html');
    await page.getByRole('button', { name: 'update', exact: true }).click();
    await page.waitForTimeout(700);
    for (const zoomed of [false, true]) {
      if (zoomed) { await page.evaluate(() => window.__zoom()); await page.waitForTimeout(300); }
      expect(await page.evaluate(() => document.documentElement.dataset.keyboard)).toBeUndefined();
      const dlg = await page.getByRole('dialog').boundingBox();
      expect(dlg.y).toBeGreaterThanOrEqual(0);
      expect(dlg.y + dlg.height).toBeLessThanOrEqual(size.height);
      for (const name of ['View Update', 'Later']) {
        const b = await page.getByRole('button', { name }).boundingBox();
        expect(b.y).toBeGreaterThanOrEqual(dlg.y);
        expect(b.y + b.height).toBeLessThanOrEqual(dlg.y + dlg.height + 1);
      }
    }
  });
}
