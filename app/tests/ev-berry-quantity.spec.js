import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

function fixture() {
  const { store } = setup(); const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], balls: 100, pokemonCandies: { Mewtwo: 10 }, items: { rarecandy: 10, potion: 10, escaperope: 2 } });
  data.player.trainerBattles.rival.done = [];
  data.player.party.forEach(c => { c.level = 50; c.xp = 0; });
  data.player.party[0].evs = { hp: 4, atk: 0, def: 0, spa: 12, spd: 0, spe: 8 };
  data.player.teamIds = ['qa-0', 'qa-1']; // Other recipients are boxed.
  return data;
}
async function open(page, data) {
  await page.addInitScript(saved => {
    localStorage.setItem('rivals.mode', 'guest'); localStorage.setItem('rivals.guest.v1', saved);
    localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/'); await expect(page.locator('.home-party-card').first()).toBeVisible();
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const got = page.getByRole('button', { name: 'Got it', exact: true }); if(await got.isVisible()) await got.click();
}
for (const width of [320, 393, 430]) {
  test(`EV berries can be used several at once at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    const data = fixture();
    data.player.items = { pomegberry: 5 };
    data.player.party[0].evs = { hp: 227, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    data.player.party[0].friendship = 255;
    await open(page, data);
    await page.getByRole('button', { name: 'Open Bag', exact: true }).click();
    await page.getByRole('combobox', { name: 'Show' }).selectOption('Growth');
    await page.locator('.items-bag strong', { hasText: 'Pomeg Berry' }).first().click();
    await page.getByRole('button', { name: /^Use/ }).first().click();
    await page.getByText('Mewtwo', { exact: true }).first().click();
    const group = page.getByRole('group', { name: 'Pomeg Berry quantity' });
    await expect(group).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
    await page.getByRole('button', { name: 'Max', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Use 3 Pomeg Berries' })).toBeEnabled();
    await expect(page.locator('.ev-berry-preview')).toContainText('227 → 252 EVs (+25)');
    if (width === 393) await page.screenshot({ path: '../EV Training Berry.png', animations: 'disabled', scale: 'css' });
    await page.getByRole('button', { name: 'Decrease Pomeg Berry quantity' }).click();
    await page.getByRole('button', { name: /^Use 2 Pomeg/ }).click();
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
    expect(s.items.pomegberry).toBe(3);
    expect(s.party[0].evs.hp).toBe(247);
  });
}
