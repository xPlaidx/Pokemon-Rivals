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
  const title = overview.getByRole('heading', { name: 'Battle Frontier' });
  const explore = overview.getByRole('button', { name: 'Explore the Frontier' });
  await expect(title).toBeVisible();
  await expect(title).toHaveText('Battle Frontier');
  await expect(explore).toBeVisible();
  await expect(explore).toContainText('Explore the Frontier');
  await expect(overview).not.toContainText('CHALLENGES & REWARDS');
  await expect(overview).not.toContainText('Take on Frontier challenges');
  for (const [width, height] of [[320,740],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    const layout = await overview.evaluate(el => {
      const heading = el.querySelector('h3'), box = el.querySelector('.frontier-head-right');
      const shop = el.querySelector('.frontier-overview-shop'), explore = el.querySelector('.frontier-overview-open');
      const t = heading.getBoundingClientRect(), b = box.getBoundingClientRect(), s = shop.getBoundingClientRect();
      const card = el.getBoundingClientRect(), e = explore.getBoundingClientRect();
      const rect = document.createRange(); rect.selectNodeContents(heading);
      const style = getComputedStyle(heading);
      return {
        singleLine: [...rect.getClientRects()].filter(r => r.width > 1 && r.height > 1).length === 1,
        textVisible: style.visibility === "visible" && Number(style.opacity) > .9 && rect.getBoundingClientRect().height > 16,
        fits: el.scrollWidth <= el.clientWidth && t.left >= card.left && t.right <= card.right && e.right <= card.right,
        separate: shop.parentElement === box.parentElement && !box.contains(shop) && b.right + 4 <= s.left,
        utilityRow: Math.abs((s.top + s.bottom) / 2 - (b.top + b.bottom) / 2) < 2 && t.bottom < s.top,
        exploreBelow: e.top >= s.bottom + 4 && e.top >= b.bottom + 4,
        accessible: s.height >= 44 && e.height >= 44,
        overviewHeight: card.height < 235,
      };
    });
    expect(layout).toEqual({singleLine:true,textVisible:true,fits:true,separate:true,utilityRow:true,exploreBelow:true,accessible:true,overviewHeight:true});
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
  // Tapping outside still closes this picker, in addition to its explicit Close button.
  await page.locator('.catch-summary-backdrop').click({ position: { x: 4, y: 4 } });
  await expect(page.getByRole('dialog', { name: 'Enter the Battle Tower' })).toHaveCount(0);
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

async function swipeBack(page, checkPreview = false) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x: 8, y: 400}] });
  for (let i = 1; i <= 7; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x: 8 + i * 34, y: 400}] });
    await page.waitForTimeout(20);
  }
  if (checkPreview) {
    const preview = page.locator('.swipe-peek');
    if (await preview.count()) {
      await expect(preview).not.toContainText('Ready to make your move?');
      await expect(preview).not.toContainText('ENTER THE TOWER');
    }
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

for (const exit of ['button', 'swipe']) test(`Tower result ${exit} returns to Frontier without old screens`, async ({ page }) => {
  await openBattles(page, true);
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
  await page.getByRole('button', { name: /Battle Tower.*Current streak 2/ }).click();
  await expect(page.locator('.battle-tower-progress')).toBeVisible();
  // Leave real battle progression intact but make the opposing team quick to defeat.
  await page.evaluate(() => {
    const key = 'rivals.simulated.v1', data = JSON.parse(localStorage.getItem(key));
    for (const mon of data.battle.state.sides[1].pokemon) mon.hp = 1;
    localStorage.setItem(key, JSON.stringify(data));
  });
  const result = page.getByRole('region', {name: 'Battle Tower result'});
  for (let i = 0; i < 8 && !await result.isVisible(); i++) {
    const move = page.getByRole('button', {name: /Thunder.*bolt/});
    await expect.poll(async () => await result.isVisible() || (await move.isVisible() && await move.isEnabled()), { timeout: 15000 }).toBe(true);
    if (await result.isVisible()) break;
    await move.click();
    await page.waitForTimeout(800);
  }
  await expect(result).toBeVisible({ timeout: 15000 });
  if (exit === 'button') await result.getByRole('button', {name:'Rest for now'}).click();
  else await swipeBack(page);
  await expect(page.getByRole('heading', {name: 'Battle Frontier', exact:true})).toBeVisible();
  await expect(page.locator('.frontier-tower-page, .battle-empty')).toHaveCount(0);
  await swipeBack(page, true);
  await expect(page.getByRole('heading', {name:'Battles', exact:true})).toBeVisible();
  await expect(page.locator('.frontier-tower-page, .battle-empty')).toHaveCount(0);
});

test('BP shop sells berries individually for three points', async ({ page }) => {
  await openBattles(page);
  await page.getByRole('button', { name: 'BP shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Battle Points shop' });
  const berries = shop.getByRole('region', {name: 'Berries'});
  await expect(berries).not.toContainText('×5');
  const cheri = berries.locator('li').filter({hasText:'Cheri Berry'});
  const liechi = berries.locator('li').filter({hasText:'Liechi Berry'});
  await expect(cheri.getByRole('button', {name:'3 BP', exact:true})).toBeVisible();
  await expect(liechi.getByRole('button', {name:'3 BP', exact:true})).toBeVisible();
  for (const width of [320,393]) {
    await page.setViewportSize({width,height:800});
    expect(await berries.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  const before = Number((await liechi.locator('small').innerText()).match(/\d+/)?.[0] || 0);
  await liechi.getByRole('button', {name:'3 BP', exact:true}).click();
  await page.getByRole('dialog', {name:/Buy Liechi Berry/}).getByRole('button', {name:'Confirm'}).click();
  await expect(liechi).toContainText(`You have ${before + 1}`);
  await expect(shop.getByRole('heading', {name:'19 Battle Points'})).toBeVisible();
});

test('BP shop sections collapse and remember their state', async ({ page }) => {
  await openBattles(page);
  await page.getByRole('button', { name: 'BP shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Battle Points shop' });
  const berries = shop.getByRole('region', { name: 'Berries' });
  const toggle = berries.getByRole('button', { name: 'Berries' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(berries.locator('li').first()).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(berries.locator('li')).toHaveCount(0);
  await shop.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'BP shop' }).click();
  await expect(shop.getByRole('region', { name: 'Berries' }).locator('li')).toHaveCount(0);
  await shop.getByRole('region', { name: 'Berries' }).getByRole('button', { name: 'Berries' }).click();
  await expect(shop.getByRole('region', { name: 'Berries' }).locator('li').first()).toBeVisible();
});


test('BP shop purchases ask for confirmation (cancel, outside tap, confirm) at three widths', async ({ page }) => {
  await openBattles(page);
  await page.getByRole('button', { name: 'BP shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Battle Points shop' });
  const berries = shop.getByRole('region', { name: 'Berries' });
  const liechi = berries.locator('li').filter({ hasText: 'Liechi Berry' });
  const before = Number((await liechi.locator('small').innerText()).match(/\d+/)?.[0] || 0);
  for (const [width, height] of [[320, 740], [393, 852], [430, 932]]) {
    await page.setViewportSize({ width, height });
    await liechi.getByRole('button', { name: '3 BP', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: /Buy Liechi Berry/ });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('Liechi Berry');
    await expect(confirm).toContainText('3 BP');
    await expect(confirm).toContainText('Your Battle Points');
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(confirm.getByRole('button', { name: 'Confirm' })).toBeVisible();
    await expect(confirm.getByRole('button', { name: /close/i })).toHaveCount(0);
    const fit = await confirm.evaluate(el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && el.scrollWidth <= el.clientWidth; });
    expect(fit).toBe(true);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `/tmp/bp-confirm-${width}.png` });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(liechi).toContainText(`You have ${before}`);
  }
  // Tap outside cancels, never buys; the shop stays open.
  await liechi.getByRole('button', { name: '3 BP', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: /Buy Liechi Berry/ });
  await page.mouse.click(4, 4);
  await expect(confirm).toHaveCount(0);
  await expect(shop).toBeVisible();
  await expect(liechi).toContainText(`You have ${before}`);
  await expect(shop.getByRole('heading', { name: '22 Battle Points' })).toBeVisible();
  // Confirm buys exactly one.
  await liechi.getByRole('button', { name: '3 BP', exact: true }).click();
  await confirm.getByRole('button', { name: 'Confirm' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(liechi).toContainText(`You have ${before + 1}`);
  await expect(shop.getByRole('heading', { name: '19 Battle Points' })).toBeVisible();
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
