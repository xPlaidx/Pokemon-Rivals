import { test, expect } from '@playwright/test';
// With the on-screen keyboard up, search sheets stay inside the visible area: the search field and the list sit above the keyboard.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }];
const KEYBOARD = 291; // roughly an iPhone keyboard with its accessory bar
const fakeKeyboard = async (page, up) => page.evaluate((h) => {
  const vv = window.__fakeVV; vv.fixed = h; vv.dispatchEvent(new Event('resize'));
}, up ? page.viewportSize().height - KEYBOARD : null);
for (const size of SIZES) {
  test(`held item, move and Pokémon sheets stay above the keyboard at ${size.width}px`, async ({ page }) => {
    await page.addInitScript(() => {
      const vv = new EventTarget(); vv.fixed = null; vv.offsetTop = 0; vv.scale = 1;
      Object.defineProperty(vv, 'height', { get: () => vv.fixed ?? innerHeight, set: (h) => { vv.fixed = h; } });
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); window.__fakeVV = vv;
    });
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html');
    await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
    await page.getByRole('button', { name: 'Builds', exact: true }).click();
    await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
    const ed = page.getByRole('dialog', { name: 'Edit build' }); await page.waitForTimeout(400);
    const visible = size.height - KEYBOARD;
    const check = async (dlg, search) => {
      await search.focus(); await fakeKeyboard(page, true); await page.waitForTimeout(300);
      const d = await dlg.boundingBox(), s = await search.boundingBox();
      expect(d.y).toBeGreaterThanOrEqual(0); expect(d.y + d.height).toBeLessThanOrEqual(visible + 1);
      expect(s.y).toBeGreaterThanOrEqual(d.y); expect(s.y + s.height).toBeLessThanOrEqual(visible);
      const rows = dlg.getByRole('option'); expect(await rows.count()).toBeGreaterThan(0);
      const r = await rows.first().boundingBox(); expect(r.y + 20).toBeLessThanOrEqual(visible); // a result is visible above the keyboard
      await fakeKeyboard(page, false); await page.waitForTimeout(200);
    };
    await ed.getByRole('button', { name: /^Held item/ }).click();
    const items = page.getByRole('dialog', { name: 'Held item' }); await page.waitForTimeout(400);
    await check(items, items.getByRole('searchbox'));
    await items.getByRole('searchbox').fill('lefto'); await fakeKeyboard(page, true); await page.waitForTimeout(200);
    await expect(items.getByRole('option', { name: /Leftovers/ })).toBeVisible();
    await fakeKeyboard(page, false);
    await items.getByRole('button', { name: /^Close/ }).first().click();
    await ed.getByRole('button', { name: 'Add a move' }).first().click();
    const moves = page.getByRole('dialog', { name: 'Add a move' }); await page.waitForTimeout(400);
    await check(moves, moves.getByRole('searchbox'));
  });
}

// Any other popup (Mart, Day Care, expeditions...) is sized to the visible area by the shared popup standard.
for (const size of SIZES) {
  test(`a generic popup fits above the keyboard at ${size.width}px`, async ({ page }) => {
    await page.addInitScript(() => {
      const vv = new EventTarget(); vv.fixed = null; vv.offsetTop = 0; vv.scale = 1;
      Object.defineProperty(vv, 'height', { get: () => vv.fixed ?? innerHeight, set: (h) => { vv.fixed = h; } });
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); window.__fakeVV = vv;
    });
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html');
    await page.evaluate(() => {
      const b = document.createElement('div'); b.className = 'modal-backdrop';
      b.innerHTML = '<div class="panel modal" role="dialog" aria-label="Probe" style="max-height:90dvh;overflow:auto"><input type="search" aria-label="q"><div style="height:2000px">rows</div></div>';
      document.body.appendChild(b);
    });
    await page.getByRole("searchbox", { name: "q" }).focus();
    await page.waitForTimeout(300);
    await fakeKeyboard(page, true); await page.waitForTimeout(300);
    const d = await page.getByRole('dialog', { name: 'Probe' }).boundingBox();
    expect(d.y).toBeGreaterThanOrEqual(0); expect(d.y + d.height).toBeLessThanOrEqual(size.height - KEYBOARD + 1);
  });
}
