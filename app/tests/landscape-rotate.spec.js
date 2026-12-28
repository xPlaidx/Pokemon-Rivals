import { test, expect } from '@playwright/test';

// While the phone turns, the resize can arrive before the new angle is readable. The notch side must not drop out
// (that flashes the symmetric layout, then jumps): the last known side is kept until the angle settles.
test('turning to landscape keeps a notch side even before the angle updates', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('rivals.notch-side', 'right');
    window.__ang = 0; Object.defineProperty(screen.orientation, 'angle', { get: () => window.__ang });
  });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-notch', /.+/);
  await page.setViewportSize({ width: 852, height: 393 });      // resize first, angle still stale
  await expect(page.locator('html')).toHaveAttribute('data-notch', 'right');
  await page.evaluate(() => { window.__ang = 90; window.dispatchEvent(new Event('orientationchange')); });
  await expect(page.locator('html')).toHaveAttribute('data-notch', 'left');
  await page.setViewportSize({ width: 393, height: 852 });
  await page.evaluate(() => { window.__ang = 0; });
  await expect(page.locator('html')).not.toHaveAttribute('data-notch', /.+/);
});
