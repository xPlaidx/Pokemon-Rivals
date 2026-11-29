import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function openBattles(page, inProgress = false) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.tower = { bp: 22, best: 14, symbols: {}, run: inProgress ? { id: 'run', seed: 123, wins: 2, team: p.party.slice(0,3).map(c => ({id:c.id})), phase: 'ready' } : null };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.5.9');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
}

test('Frontier overview, BP shop and Tower facility navigation', async ({ page }) => {
  await openBattles(page);
  const overview = page.getByRole('region', { name: 'Battle Frontier' });
  await expect(overview.getByRole('heading', { name: 'Battle Frontier' })).toBeVisible();
  await expect(overview).not.toContainText('CHALLENGES & REWARDS');
  await expect(overview).not.toContainText('Take on Frontier challenges');
  for (const [width, height] of [[320,740],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    const layout = await overview.evaluate(el => {
      const title=el.querySelector('.frontier-head h3'), t=title.getBoundingClientRect(), h=el.querySelector('.frontier-head-right').getBoundingClientRect();
      const button=el.querySelector('.frontier-actions .btn').getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(title);return { singleLine: range.getClientRects().length === 1 && title.scrollWidth <= title.clientWidth, fits: el.scrollWidth <= el.clientWidth, separate: t.bottom <= h.top, centered: Math.abs((h.left + h.right) / 2 - (el.getBoundingClientRect().left + el.getBoundingClientRect().right) / 2) < 2, titleCentered:getComputedStyle(title).textAlign === 'center', balanced:Math.abs((h.top-t.bottom)-(button.top-h.bottom)) < 2 };
    });
    expect(layout).toEqual({singleLine:true,fits:true,separate:true,centered:true,titleCentered:true,balanced:true});
  }

  await expect(overview).toContainText('22');
  await expect(overview.locator('.frontier-stats')).toHaveCount(0);
  await expect(overview.getByRole('group', { name: /Frontier Symbols/ })).toBeVisible();
  await overview.getByRole('button', { name: 'BP shop' }).click();
  await expect(page.getByRole('dialog', { name: 'Battle Points shop' })).toBeVisible();
  const shop = page.getByRole('dialog', { name: 'Battle Points shop' });
  const silver = shop.getByRole('button', { name: /Silver Bottle Cap/ });
  await silver.click();
  await expect(silver).toHaveAttribute('aria-expanded', 'true');
  await expect(shop).toContainText('Hyper trains one chosen stat');
  await silver.click();
  await expect(shop.getByText(/Hyper trains one chosen stat/)).toHaveCount(0);
  await page.getByRole('dialog', { name: 'Battle Points shop' }).getByRole('button', { name: 'Close', exact: true }).click();
  await overview.getByRole('button', { name: 'Explore the Frontier' }).click();
  await expect(page.getByRole('heading', { name: 'Battle Frontier', exact: true })).toBeVisible();
  const tower = page.getByRole('button', { name: /Battle Tower.*Best streak 14/ });
  await expect(tower).toBeVisible();
  await expect(tower).toContainText('Current streak');
  await expect(tower).toContainText('Highest floor');
  await expect(tower).toContainText('Free run');
  await expect(tower).not.toContainText('Three Pokémon');
  await expect(tower).toContainText('≥14');
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await tower.evaluate(el => { const r=el.getBoundingClientRect(), title=el.querySelector('.frontier-facility-title').getBoundingClientRect(), cost=el.querySelector('.frontier-facility-cost').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth && title.right <= cost.left && Math.abs(title.top + title.height / 2 - cost.top - cost.height / 2) < 2; })).toBe(true);
  }
  await tower.click();
  await expect(page.getByRole('dialog', { name: 'Enter the Battle Tower' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Enter the Battle Tower' }).getByRole('button', { name: 'Close' }).click();
  await expect(tower).toBeVisible();
  await page.getByRole('button', { name: 'Back to Battles' }).click();
  await expect(page.getByRole('heading', { name: 'Battles', exact: true })).toBeVisible();
});

test('an existing Tower run remains accessible through Frontier', async ({ page }) => {
  await openBattles(page, true);
  const overview = page.getByRole('region', { name: 'Battle Frontier' });
  await expect(overview.locator('.frontier-stats')).toHaveCount(0);
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overview.locator('.frontier-head-right').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
  await expect(page.getByRole('button', { name: 'Retire from Tower' })).toBeVisible();
  await page.getByRole('button', { name: /Battle Tower.*Current streak 2/ }).click();
  await expect(page.locator('.battle-tower-progress')).toBeVisible();
});
