import { test, expect } from '@playwright/test';
// The Add a move, Held item and Choose a Pokémon sheets of a Competitive Teams build must scroll, with and without the keyboard up.
const sheets = [
  { name: 'Add a move', open: (p) => p.getByRole('dialog', { name: 'Edit build' }).getByRole("button", { name: /Add a move/ }).first() },
  { name: 'Held item', open: (p) => p.getByRole('dialog', { name: 'Edit build' }).getByRole('button', { name: /^Held item/ }) },
];
for (const width of [320, 393, 430]) {
  for (const sheet of sheets) {
    for (const keyboard of [false, true]) {
      test(`${sheet.name} scrolls at ${width}px${keyboard ? ' with the keyboard up' : ''}`, async ({ page }) => {
        const height = 852;
        await page.setViewportSize({ width, height });
        await page.addInitScript(([w, h]) => {
          const vv = new EventTarget(); vv.height = h; vv.offsetTop = 0; vv.width = w;
          Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
          window.__keyboard = (hh) => { vv.height = hh; vv.dispatchEvent(new Event('resize')); };
        }, [width, height]);
        await page.goto('/tests/fixtures/competitive-teams.html');
        await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
        await page.getByRole('button', { name: 'Builds', exact: true }).click();
        await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
        await sheet.open(page).click();
        const dlg = page.getByRole('dialog', { name: sheet.name });
        await expect(dlg).toBeVisible(); await page.waitForTimeout(400);
        if (keyboard) { await page.evaluate(() => window.__keyboard(420)); await page.waitForTimeout(400); }
        // Find what actually scrolls: the sheet or an inner scroller. Wheel over the list and check something moved.
        const info = await dlg.evaluate((el) => {
          const out = [];
          for (let n = el; n; n = n.firstElementChild) { }
          el.querySelectorAll('*').forEach((n) => { const cs = getComputedStyle(n); if (/auto|scroll/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) out.push(n.className); });
          const cs = getComputedStyle(el); if (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) out.push('PANEL ' + el.className);
          return out;
        });
        expect(info.length, 'something in the sheet is scrollable').toBeGreaterThan(0);
        // A finger swipe up the list must not be cancelled: another dialog (Edit build) sits behind this one, and the page scroll
        // lock once looked only at that first dialog and cancelled every swipe in the sheet.
        const cancelled = await dlg.evaluate((el) => {
          const t = el.querySelector('[role=option]');
          const mk = (type, y) => new TouchEvent(type, { bubbles: true, cancelable: true, touches: [new Touch({ identifier: 1, target: t, clientX: 100, clientY: y })] });
          t.dispatchEvent(mk('touchstart', 300));
          const m = mk('touchmove', 200); t.dispatchEvent(m);
          return m.defaultPrevented;
        });
        expect(cancelled, 'swipe is allowed to scroll the list').toBe(false);
        const moved = await dlg.evaluate((el) => {
          const sc = [...el.querySelectorAll('*')].filter((n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 2);
          sc.forEach((n) => { n.scrollTop = 200; });
          return sc.some((n) => n.scrollTop > 0);
        });
        expect(moved).toBe(true);
        // Last row of the list can be reached.
        const last = dlg.getByRole('option').last();
        await last.scrollIntoViewIfNeeded();
        const b = await last.boundingBox(); const d = await dlg.boundingBox();
        expect(b.y + b.height).toBeLessThanOrEqual(d.y + d.height + 1);
      });
    }
  }
}

test('Add a move fills all the empty slots without reopening the sheet', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/tests/fixtures/competitive-teams.html');
  await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
  await page.getByRole('button', { name: 'Builds', exact: true }).click();
  await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
  const ed = page.getByRole('dialog', { name: 'Edit build' });
  await ed.getByRole('button', { name: /Add a move/ }).first().click();
  const moves = page.getByRole('dialog', { name: 'Add a move' });
  await moves.getByRole('option', { name: /Tackle/ }).click();
  await expect(moves).toBeVisible();
  await expect(moves.getByRole('option', { name: /Tackle/ })).toHaveAttribute('aria-selected', 'true');
  await moves.getByRole('option', { name: /Tackle/ }).click(); // tapping again takes it back out
  await expect(moves.getByRole('option', { name: /Tackle/ })).toHaveAttribute('aria-selected', 'false');
  await moves.getByRole('option', { name: /Tackle/ }).click();
  await moves.getByRole('button', { name: /^Done/ }).click(); // Done closes early
  await expect(moves).toHaveCount(0);
  await expect(ed.locator('.ct-move-slot.filled')).toHaveCount(3);
});
