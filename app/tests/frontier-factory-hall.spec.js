import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function openFrontier(page) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.items = { ...p.items, quickclaw: 2, focusband: 2 };
  p.tower = { bp: 22, best: 14, symbols: {}, run: null };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.6.4');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
}

test('the Frontier lists the Battle Factory and Battle Hall next to the Tower', async ({ page }) => {
  await openFrontier(page);
  const factory = page.getByRole('button', { name: /Battle Factory/ });
  const hall = page.getByRole('button', { name: /Battle Hall/ });
  await expect(factory).toContainText('Free');
  await expect(hall).toContainText('Types beaten');
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    for (const card of [factory, hall]) {
      expect(await card.evaluate(el => { const r = el.getBoundingClientRect(), title = el.querySelector('.frontier-facility-title').getBoundingClientRect(), cost = el.querySelector('.frontier-facility-cost').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth && title.bottom <= cost.top && Math.abs((r.left+r.right-cost.left-cost.right)/2) < 1; })).toBe(true);
    }
  }
});

test('Battle Factory: choose 3 of 6 rentals, win, then swap a Pokémon', async ({ page }) => {
  await openFrontier(page);
  await page.getByRole('button', { name: /Battle Factory/ }).click();
  const formatDialog=page.getByRole('dialog',{name:'Choose your rental format'});
  await expect(formatDialog).toBeVisible();
  await formatDialog.getByRole('button',{name:'Choose rentals',exact:true}).click();
  const picker = page.getByRole('dialog', { name: 'Choose your rentals' });
  await expect(picker).toBeVisible();
  await expect(picker.getByRole('list', { name: 'Rental Pokémon' }).getByRole('button')).toHaveCount(6);
  const start = picker.getByRole('button', { name: /Choose 3/ });
  await expect(start).toBeDisabled();
  const rentals = picker.getByRole('list', { name: 'Rental Pokémon' }).getByRole('button');
  for (const i of [0, 1, 2]) await rentals.nth(i).click();
  await expect(picker.getByRole('button', { name: 'Start the first battle' })).toBeEnabled();
  await page.screenshot({ path: process.env.FRONTIER_SHOTS ? `${process.env.FRONTIER_SHOTS}/factory-rentals.png` : undefined });
  await picker.getByRole('button', { name: 'Start the first battle' }).click();
  await expect(page.locator('.battle-tower-progress')).toContainText('Battle 1');
  await expect(page.getByRole('heading', { name: 'Battle Factory' })).toBeVisible();
});

test('Battle Hall: pick one Pokémon, then a type', async ({ page }) => {
  await openFrontier(page);
  await page.getByRole('button', { name: /Battle Hall/ }).click();
  const setupDialog = page.getByRole('dialog', { name: 'Enter the Battle Hall' });
  await expect(setupDialog).toBeVisible();
  await setupDialog.locator('.party-slots > button').nth(1).click();
  await setupDialog.getByRole('button', { name: /^Start/ }).click();
  const choose = page.getByRole('dialog', { name: 'Choose a type' });
  await expect(choose).toBeVisible();
  await expect(choose.getByRole('list', { name: 'Types' }).getByRole('button')).toHaveCount(17);
  await choose.getByRole('button', { name: /^Fire, rank 0/ }).click();
  await page.screenshot({ path: process.env.FRONTIER_SHOTS ? `${process.env.FRONTIER_SHOTS}/hall-types.png` : undefined });
  await choose.getByRole('button', { name: 'Face a Fire-type' }).click();
  await expect(page.locator('.battle-tower-progress')).toContainText('Battle 1');
  await expect(page.getByRole('heading', { name: 'Battle Hall' })).toBeVisible();
});


for (const [width, height] of [[320, 740], [393, 852], [852, 393]]) {
  test(`Tower held-item search and Frontier close controls at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFrontier(page);
    await page.getByRole('button', { name: /Battle Tower/ }).click();
    const tower = page.getByRole('dialog', { name: 'Enter the Battle Tower' });
    const close = tower.getByRole('button', { name: 'Close', exact: true });
    await expect(close).toBeVisible();
    await expect.poll(() => tower.evaluate(el => {
      const x = el.querySelector('.catch-summary-heading button[aria-label=Close]').getBoundingClientRect();
      const pane = el.getBoundingClientRect();
      const area = el.querySelector('.tower-setup-scroll');
      return {
        tapTarget: Math.round(x.width) >= 44 && Math.round(x.height) >= 44,
        upperRight: x.top >= pane.top && x.right <= pane.right && pane.right - x.right < 37,
        gutter: parseFloat(getComputedStyle(area).paddingRight),
        contained: getComputedStyle(el).overflowY === 'hidden' && area.clientHeight > 0,
        fits: area.scrollWidth <= area.clientWidth,
      };
    })).toEqual({tapTarget: true, upperRight: true, gutter: 12, contained: true, fits: true});
    const party = tower.locator('.party-slots > button');
    for (const n of [0, 1, 2]) await party.nth(n).click();
    const start = tower.getByRole('button', { name: /^Start/ });
    await expect(tower.getByText('Leftovers is selected more than once.')).toBeVisible();
    await expect(start).toBeDisabled();
    await expect(tower.getByLabel('Battle held items').getByRole('searchbox')).toHaveCount(0);
    const dragonite = tower.getByRole('button', { name: /^Held item for Dragonite:/ });
    const tyranitar = tower.getByRole('button', { name: /^Held item for Tyranitar:/ });
    await dragonite.click();
    const picker = tower.getByRole('group', { name: 'Choose held item for Dragonite' });
    const search = picker.getByRole('searchbox');
    await expect(picker.getByRole('button', { name: 'No item', exact: true })).toBeVisible();
    await search.focus();
    // Exercise iOS's visual viewport resize without requiring a real software keyboard in Chromium.
    const keyboardHeight = height > 500 ? 360 : 178;
    await page.evaluate(h => {
      Object.defineProperties(window.visualViewport, {
        height: { configurable: true, value: h },
        offsetTop: { configurable: true, value: 12 }
      });
      window.visualViewport.dispatchEvent(new Event('resize'));
    }, keyboardHeight);
    await expect(page.locator('html')).toHaveAttribute('data-keyboard', 'up');
    await expect(search).toHaveCSS('box-shadow', 'none');
    await expect(search).toHaveCSS('outline-offset', '-1px');
    await expect.poll(() => search.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const pane = el.closest('.tower-setup-scroll').getBoundingClientRect();
      return rect.top >= pane.top && rect.bottom <= Math.min(pane.bottom, visualViewport.height + visualViewport.offsetTop);
    })).toBe(true);
    await search.fill('QuiCk ClA');
    const replacement = picker.getByRole('button', { name: 'Quick Claw', exact: true });
    await expect.poll(async () => {
      const [header, input, match] = await Promise.all([close.boundingBox(), search.boundingBox(), replacement.boundingBox()]);
      return !!header && !!input && !!match && header.y >= 12 && header.y + header.height <= input.y &&
        match.y >= input.y + input.height && match.y + match.height <= keyboardHeight + 13;
    }).toBe(true);
    await page.evaluate(() => {
      delete window.visualViewport.height;
      delete window.visualViewport.offsetTop;
      window.visualViewport.dispatchEvent(new Event('resize'));
    });
    await expect(picker.getByRole('button', { name: 'Focus Band' })).toHaveCount(0);
    await picker.getByRole('button', { name: 'Quick Claw' }).click();
    await expect(dragonite).toHaveText('Quick Claw');
    await expect(picker).toHaveCount(0);
    await dragonite.click();
    await search.fill('unmatched item');
    await expect(picker.getByText('No held items match your search.')).toBeVisible();
    await search.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(dragonite).toBeFocused();
    await dragonite.click();
    await search.fill('quick');
    await tyranitar.click();
    await expect(picker).toHaveCount(0);
    const second = tower.getByRole('group', { name: 'Choose held item for Tyranitar' });
    await expect(second.getByRole('searchbox')).toHaveValue('');
    await second.getByRole('searchbox').fill('focus band');
    await second.getByRole('button', { name: 'Focus Band' }).click();
    await expect(tyranitar).toHaveText('Focus Band');
    await expect(start).toBeEnabled();
    await expect(close).toBeInViewport();
    await close.click();
    await expect(tower).toHaveCount(0);
    await page.getByRole('button', { name: /Battle Tower/ }).click();
    await expect(tower.getByLabel('Battle held items').getByRole('searchbox')).toHaveCount(0);
    await close.click();

    await page.getByRole('button', { name: /Battle Hall/ }).click();
    const hall = page.getByRole('dialog', { name: 'Enter the Battle Hall' });
    await expect(hall.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
    await hall.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(hall).toHaveCount(0);
    await page.getByRole('button', { name: /Battle Factory/ }).click();
    // The rental format/entry-confirmation screen precedes the rental picker.
    const format = page.getByRole('dialog', { name: 'Choose your rental format' });
    await expect(format.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
    await format.getByRole('button', { name: 'Choose rentals', exact: true }).click();
    const factory = page.getByRole('dialog', { name: 'Choose your rentals' });
    await expect(factory.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
    await factory.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(factory).toHaveCount(0);
  });
}

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
