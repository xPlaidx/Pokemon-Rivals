import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

// Landscape on a notch iPhone: every screen keeps the safe-area inset on the notch side only.
for (const [angle, side] of [[90, 'left'], [270, 'right']]) {
  test(`landscape screens inset only the ${side} edge`, async ({ page }) => {
    const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(d.player, { simulated: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [] });
    await page.addInitScript(({ d, key, angle }) => {
      localStorage.setItem('rivals.mode', 'simulated'); localStorage.setItem(key, JSON.stringify(d)); localStorage.setItem('rivals.whats-changed.v1', '2.0.14'); localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['pokemon','research','oak-lab','journal','quests']));
      Object.defineProperty(screen.orientation, 'angle', { get: () => angle });
    }, { d, key: SIMULATED_KEY, angle });
    await page.setViewportSize({ width: 932, height: 430 });
    await page.goto('/'); await expect(page.locator('.opening-animation')).toHaveCount(0);
    const close = page.getByRole('button', { name: "Close what's changed" }); if (await close.isVisible()) await close.click();
    await page.locator('.region-unlock-backdrop').getByRole('button', { name: 'Later' }).click({ timeout: 1500 }).catch(() => {});
    await page.addStyleTag({ content: ':root{--sai-l:59px;--sai-r:59px}' });
    await expect(page.locator('html')).toHaveAttribute('data-notch', side);
    for (const tab of ['Pok', 'Expeditions', 'Battles']) {
      await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: new RegExp(`^${tab}`) }).click({ timeout: 8000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const b = [...document.querySelectorAll('main .panel, main section, main .region-card')].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 200); return { l: Math.min(...b.map((x) => x.left)), r: Math.max(...b.map((x) => x.right)), w: innerWidth }; });
      if (side === 'left') { expect(r.l).toBeGreaterThanOrEqual(58); expect(r.r).toBeGreaterThan(r.w - 40); }
      else { expect(r.l).toBeLessThan(40); expect(r.r).toBeLessThanOrEqual(r.w - 58); }
    }
  });
}
