import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

async function enter(page, change) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: [data.player.party[0].id] });
  data.player.trainerBattles.rival.done = [];
  change(data.player);
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.5.4');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['eggs','daycare','pokemon','trainers','gym','idle','research','quests','journal']));
  }, data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
}

test('Day Care has an aligned header info button and no pair descriptions', async ({ page }) => {
  await enter(page, p => {
    p.party.push({ id: 'parent1', species: 'Ditto', gender: 'N', level: 20, xp: 0 }, { id: 'parent2', species: 'Pidgey', gender: 'F', level: 20, xp: 0 });
    p.daycare = { pairs: [{ a: 'parent1', b: 'parent2', last: Date.now(), eggs: [] }] };
  });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Pokémon/ }).click();
  await page.getByRole('button', { name: /^Eggs/ }).click();
  await page.getByRole('button', { name: /^Day Care/ }).click();
  const header = page.locator('.daycare-heading');
  const info = header.getByRole('button', { name: 'How the Day Care works' });
  await expect(info).toBeVisible();
  await expect(page.locator('.daycare-pair')).toHaveCount(1);
  await expect(page.locator('.daycare-note')).toHaveCount(0);
  await expect(page.locator('.daycare-page')).not.toContainText('Pairs');
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    const box = await header.evaluate(el => { const t=el.querySelector('h1').getBoundingClientRect(), i=el.querySelector('.info-button').getBoundingClientRect(); return { delta: Math.abs((t.top+t.bottom-i.top-i.bottom)/2), inBounds: i.right <= innerWidth }; });
    expect(box.delta).toBeLessThan(4);expect(box.inBounds).toBe(true);
  }
  await info.click();
  await expect(page.getByRole('dialog', { name: 'How the Day Care works' })).toBeVisible();
});

test('Ecruteak Gym rival shortcut opens Azalea Town and the rival battle', async ({ page }) => {
  await enter(page, p => {
    p.currentRegion = 'johto'; p.regionsOpen = ['johto'];
    p.badges = ['zephyr', 'hive', 'plain'];
    p.trainerBattles.rival.done = ['champion', 'rival-johto-1'];
  });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Expeditions/ }).click();
  await page.locator('.expedition-region').filter({ hasText: 'Johto' }).click();
  await page.getByRole('searchbox', { name: 'Find a location' }).fill('Ecruteak Gym');
  await page.getByRole('button', { name: 'Open Ecruteak Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Visit Azalea Town' }).click();
  await expect(page.getByRole('heading', { name: 'Azalea Town', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Battle: Rival Silver' })).toBeVisible();
});
