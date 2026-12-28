import { test, expect } from '@playwright/test';
// An X stays in the popup's upper right corner while the popup scrolls.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }, { width: 852, height: 393 }];
for (const size of SIZES) for (const name of ['held', 'notesx']) {
  test(`X stays upper right while ${name} scrolls at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/popup-standard.html');
    await page.getByRole('button', { name, exact: true }).click();
    const dlg = page.getByRole('dialog'); await expect(dlg).toBeVisible(); await page.waitForTimeout(600);
    const x = dlg.getByRole('button', { name: /^close( top| notes)?$/i }).first();
    const at = async () => { const d = await dlg.boundingBox(), b = await x.boundingBox(); return { right: d.x + d.width - (b.x + b.width), top: b.y - d.y }; };
    const before = await at(); console.log(name, size.width, JSON.stringify(before));
    expect(before.right).toBeLessThan(26); expect(before.top).toBeLessThan(26);
    const scrolls = await dlg.evaluate(el => { const s = [el, ...el.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 2 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)); if (s) s.scrollTop = s.scrollHeight / 2; return !!s; });
    await page.waitForTimeout(200);
    if (scrolls) { const after = await at(); console.log("after", JSON.stringify(after)); expect(Math.abs(after.right - before.right)).toBeLessThan(3); expect(Math.abs(after.top - before.top)).toBeLessThan(14); }
  });
}
