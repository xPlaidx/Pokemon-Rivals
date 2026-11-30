import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { changelog } from '../src/changelog.js';

// A signed-in player, with the server played by the on-device engine so that one request can be made slow.
test('a move tapped during the idle expedition refresh waits for it instead of being refused', async ({ page }) => {
  const { client } = setup();
  await client.api('party', { ids: ['qa-1'] });
  await client.api('idle/start', { region: 'route-1', method: 'land' });
  await client.api('party', { ids: ['qa-0'] });
  await client.api('expedition', { region: 'route-1', method: 'land' });
  const calls = [];
  let slow = 0, release;
  await page.route(/\/api\//, async (route) => {
    const request = route.request(), path = new URL(request.url()).pathname.replace('/api/', '');
    if (path === 'me' && slow) { slow = 0; await new Promise((resolve) => (release = resolve)); }
    calls.push(path);
    try {
      const body = request.method() === 'POST' ? request.postDataJSON() : undefined;
      await route.fulfill({ json: (await client.api(path, body)) ?? null });
    } catch (error) {
      await route.fulfill({ status: 400, json: { error: error.message } });
    }
  });
  await page.addInitScript((changed) => {
    localStorage.setItem('rivals.token', 'test-token');
    localStorage.setItem('rivals.token.server', '');
    localStorage.setItem('rivals.whats-changed.v1', changed);
  }, changelog[0].version);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const move = page.getByRole('button', { name: /^Psychic/ });
  if (!(await move.isVisible())) {
    await page.getByRole('button', { name: /resume|return to battle|continue/i }).first().click();
  }
  await expect(move).toBeEnabled({ timeout: 20000 });
  // Coming back to the app refreshes the expedition. Hold that answer, then tap a move.
  slow = 1;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => !!release).toBe(true);
  await move.click();
  await page.waitForTimeout(800);
  await expect(page.getByText('Another action is still saving')).toHaveCount(0);
  expect(calls).not.toContain('move');
  release();
  await expect.poll(() => calls.includes('move')).toBe(true);
  await expect(page.getByText('Another action is still saving')).toHaveCount(0);
});
