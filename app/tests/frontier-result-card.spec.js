import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

const shot = (page, name) => process.env.FRONTIER_SHOTS ? page.screenshot({ path: `${process.env.FRONTIER_SHOTS}/${name}.png` }) : null;

async function openTower(page, wins = 4) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.tower = { bp: 39, best: 14, symbols: {}, run: { id: 'run', seed: 123, wins, team: p.party.slice(0, 3).map(c => ({ id: c.id })), phase: 'ready' } };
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
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
  await page.getByRole('button', { name: /Battle Tower.*Current streak/ }).click();
  await expect(page.locator('.battle-tower-progress')).toBeVisible();
  await page.evaluate(() => {
    const key = 'rivals.simulated.v1', data = JSON.parse(localStorage.getItem(key));
    for (const mon of data.battle.state.sides[1].pokemon) mon.hp = 1;
    localStorage.setItem(key, JSON.stringify(data));
  });
  const result = page.getByRole('region', { name: 'Battle Tower result' });
  for (let i = 0; i < 8 && !await result.isVisible(); i++) {
    const move = page.getByRole('button', { name: /Thunder.*bolt/ });
    await expect.poll(async () => await result.isVisible() || (await move.isVisible() && await move.isEnabled()), { timeout: 15000 }).toBe(true);
    if (await result.isVisible()) break;
    await move.click();
    await page.waitForTimeout(800);
  }
  await expect(result).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(900);
  return result;
}

for (const width of [320, 393]) test(`Tower result card reads at a glance at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 852 });
  const result = await openTower(page);
  await shot(page, `tower-result-${width}`);
  // Reward is the biggest thing on the card, with the running total beside it.
  await expect(result.getByTestId('frontier-reward')).toContainText(/^\+\d+/);
  await expect(result.getByTestId('frontier-reward')).toContainText(/Total \d+ BP/);
  // Round progress is a pip row, streak and best are separate stat tiles, and the restore note is a footnote.
  await expect(result.locator('.frontier-result-pips li')).toHaveCount(7);
  await expect(result.locator('.frontier-result-stats dt')).toHaveText(['Streak', /Best/]);
  await expect(result).not.toContainText('Team fully restored');
  // +N is vertically centred in the reward block, and Total BP lines up under the unit text.
  const geo = await result.getByTestId('frontier-reward').evaluate(el => {
    const box = el.getBoundingClientRect(), num = el.querySelector('.frontier-result-bp').getBoundingClientRect(),
      unit = el.querySelector('.frontier-result-bp-unit').getBoundingClientRect(), tot = el.querySelector('.frontier-result-total').getBoundingClientRect();
    return { centred: Math.abs((num.top + num.bottom) / 2 - (box.top + box.bottom) / 2) < 3, aligned: Math.abs(unit.left - tot.left) < 1, below: tot.top >= unit.bottom - 1 };
  });
  expect(geo).toEqual({ centred: true, aligned: true, below: true });
  await expect(result.locator('.rewards-chips')).toHaveCount(0);
  // Rest for now is on the left (secondary); Next battle is on the right (primary) and wider.
  const rest = result.getByRole('button', { name: 'Rest for now' }), next = result.getByRole('button', { name: 'Next battle' });
  const [r, n] = await Promise.all([rest.boundingBox(), next.boundingBox()]);
  expect(r.x).toBeLessThan(n.x);
  expect(n.width).toBeGreaterThanOrEqual(r.width - 1);
  expect(n.height).toBeGreaterThanOrEqual(44);
  await expect(next).toHaveClass(/primary/);
  await expect(rest).toHaveClass(/secondary/);
  expect(await result.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
});

test('button labels stay inside their buttons at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 852 });
  const result = await openTower(page);
  for (const name of ['Rest for now', 'Next battle']) {
    const btn = result.getByRole('button', { name });
    expect(await btn.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().height < 70)).toBe(true);
  }
});
