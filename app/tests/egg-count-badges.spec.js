import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { changelog } from '../src/changelog.js';
import { GUEST_KEY } from '../src/guest.js';

test('the Day Care egg count looks like the Eggs egg count', async ({ page }) => {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), now = Date.now();
  d.player.party.push(...['M', 'F'].map((gender, i) => ({ id: `parent-${i}`, species: 'Pidgeotto', gender, level: 20, xp: 0, nature: 'Jolly', region: 'kanto' })));
  const waiting = ['common', 'rare'].map((tier) => ({ species: 'Pidgey', tier, nature: 'Bold', madeAt: now }));
  d.player.daycare = { pairs: [{ a: 'parent-0', b: 'parent-1', key: 'parent-0+parent-1', last: now, eggs: waiting, egg: waiting[0] }] };
  d.player.eggs = { list: Array.from({ length: 19 }, (_, i) => ({ id: `egg-${i}`, tier: 'uncommon', species: 'Pidgey', since: null, madeAt: now })), counter: 19, breed: {}, hatched: [] };
  await page.addInitScript(({ data, changed }) => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', JSON.stringify(data));
    localStorage.setItem('rivals.whats-changed.v1', changed);
    localStorage.setItem('rivals.appearance', 'dark');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['eggs', 'daycare', 'pokemon']));
  }, { data: d, changed: changelog[0].version });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  for (const name of ['Got it', 'Later']) {
    const button = page.getByRole('button', { name, exact: true });
    if (await button.isVisible()) await button.click();
  }
  const look = (badge) => badge.evaluate((el) => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();
    return {
      height: r.height, minWidth: s.minWidth, padding: s.padding, radius: s.borderRadius, font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`,
      color: s.color, background: s.backgroundColor, border: s.border, shadow: s.boxShadow,
      pastRight: Math.round(r.right - b.right), pastBottom: Math.round(r.bottom - b.bottom),
    };
  });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^(My )?Pokémon/ }).click();
  const eggs = page.getByRole('button', { name: 'Eggs waiting: 19' });
  const wanted = await look(eggs.locator('.egg-badge-count'));
  await page.screenshot({ path: 'work/egg-badges/pokemon.png' });
  await eggs.click();
  const care = page.getByRole('button', { name: 'Day Care, 2 eggs ready' });
  await expect(care).toBeVisible();
  await page.screenshot({ path: 'work/egg-badges/eggs.png' });
  expect(await look(care.locator('.egg-badge-count'))).toEqual(wanted);
});
