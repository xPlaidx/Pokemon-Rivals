import { test, expect } from '@playwright/test';
// With the on-screen keyboard up (a short visible area), the Build sheets keep the search box and the sheet inside it.
for (const sheet of [{ open: /^Held item/, name: 'Held item' }]) {
  test(`Build ${sheet.name} sheet fits above the keyboard`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    // iOS keeps the layout viewport at full height and only shrinks window.visualViewport, so fake exactly that.
    await page.addInitScript(() => {
      const vv = new EventTarget(); vv.height = 852; vv.offsetTop = 0; vv.width = 393;
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
      window.__keyboard = (h) => { vv.height = h; vv.dispatchEvent(new Event('resize')); };
    });
    await page.goto('/tests/fixtures/competitive-teams.html');
    await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
    await page.getByRole('button', { name: 'Builds', exact: true }).click();
    await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
    await page.getByRole('dialog', { name: 'Edit build' }).getByRole('button', { name: sheet.open }).click();
    const dlg = page.getByRole('dialog', { name: sheet.name });
    await expect(dlg).toBeVisible(); await page.waitForTimeout(400);
    // The keyboard takes the bottom of the screen: the visible area is short.
    await page.evaluate(() => window.__keyboard(380));
    await page.waitForTimeout(400);
    const box = await dlg.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(380);
    const search = await dlg.getByRole('searchbox').boundingBox();
    expect(search.y + search.height).toBeLessThanOrEqual(380);
    await dlg.getByRole('searchbox').fill('xyz');
    await expect(dlg.getByText(/No held item matches/)).toBeVisible();
    const msg = await dlg.getByText(/No held item matches/).boundingBox();
    expect(msg.y + msg.height).toBeLessThanOrEqual(380);
  });
}
