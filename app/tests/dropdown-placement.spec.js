import { test, expect } from '@playwright/test';
// A custom dropdown (Battle border colour, theme colours...) must stay fully reachable wherever its field sits:
// it opens upward when the screen edge or bottom nav is too close, and it never runs past either.
for (const width of [320, 393, 430]) {
  for (const where of ['Top', 'Bottom']) {
    test(`${where} dropdown stays on screen at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 852 });
      await page.goto('/tests/fixtures/dropdown-placement.html');
      const field = page.getByRole('button', { name: `${where} colour` });
      if (where === 'Bottom') {
        // Put the field just above the bottom nav, the worst case for a downward menu.
        await page.evaluate(() => {
          const f = document.querySelector('#bottom .color-select-button').getBoundingClientRect();
          const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
          window.scrollBy(0, f.bottom - (nav.top - 16));
        });
      }
      await field.click();
      const list = page.getByRole('listbox', { name: `${where} colour` });
      await expect(list).toBeVisible();
      const [box, nav, vh] = await Promise.all([
        list.boundingBox(),
        page.locator('.bottom-nav').boundingBox(),
        page.evaluate(() => window.innerHeight),
      ]);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(Math.min(vh, nav.y) + 1);
      // Every option can be reached: scroll the list to its end and the last one is inside the list and on screen.
      const last = list.getByRole('option').last();
      await last.scrollIntoViewIfNeeded();
      const lb = await last.boundingBox();
      expect(lb.y + lb.height).toBeLessThanOrEqual(Math.min(vh, nav.y) + 1);
      expect(lb.y).toBeGreaterThanOrEqual(0);
      await page.screenshot({ path: `/tmp/dropdown-${where}-${width}.png` });
      // Tapping outside closes it; picking an option selects it.
      await page.mouse.click(5, 5);
      await expect(list).toBeHidden();
      await field.click();
      await list.getByRole('option').last().getByRole('button').click();
      await expect(field).toContainText('Colour 14');
    });
  }
}
