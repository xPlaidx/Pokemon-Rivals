import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
// Goals: section chevrons point right when closed and down when open, and Species research / Area mastery sit under Field Research
// with no "Species and areas" heading of their own.
test('Goals chevrons and Field Research cards', async ({ page }) => {
  page.setDefaultTimeout(10000);
  const { store } = setup(); const data = JSON.parse(store.getItem(GUEST_KEY));
  await page.addInitScript(saved => {
    if (sessionStorage.getItem('goals-seeded')) return; sessionStorage.setItem('goals-seeded', '1');
    localStorage.setItem('rivals.mode', 'guest'); localStorage.setItem('rivals.whats-changed.v1', '99.0.0'); localStorage.setItem('rivals.guest.v1', saved);
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle', 'gym', 'trainers', 'research', 'quests', 'journal', 'pokemon', 'oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/'); await expect(page.locator('.home-party-card').first()).toBeVisible();
  const got = page.getByRole('button', { name: 'Got it', exact: true }); if (await got.isVisible()) await got.click();
  await page.getByRole('button', { name: 'Open goals', exact: true }).evaluate(el => el.click());
  await expect(page.getByText('Species and areas')).toHaveCount(0);
  const field = page.getByRole('region', { name: 'Field Research and species goals', exact: true });
  await expect(field.getByRole('heading', { name: 'Species research' })).toBeVisible();
  await expect(field.getByRole('heading', { name: 'Area mastery' })).toBeVisible();
  // Rotation of each fold's chevron: 0 (right) when closed, 90 degrees (down) when open.
  const angle = btn => btn.locator('svg').evaluate(el => { const m = getComputedStyle(el).transform; if (m === 'none') return 0; const [a, b] = m.slice(7, -1).split(',').map(Number); return Math.round(Math.atan2(b, a) * 180 / Math.PI); });
  const heads = page.locator('.objectives-page .obj-section > .lab-fold-head > button');
  const n = await heads.count(); expect(n).toBeGreaterThan(2);
  let opened = 0, closed = 0;
  for (let i = 0; i < n; i++) {
    const b = heads.nth(i); await page.waitForTimeout(250);
    const open = (await b.getAttribute('aria-expanded')) === 'true';
    expect(await angle(b)).toBe(open ? 90 : 0); open ? opened++ : closed++;
  }
  expect(opened).toBeGreaterThan(0); expect(closed).toBeGreaterThan(0);
  const first = heads.first(); const was = await first.getAttribute('aria-expanded'); await first.evaluate(el => el.click()); await page.waitForTimeout(350);
  expect(await angle(first)).toBe(was === 'true' ? 0 : 90);
});
