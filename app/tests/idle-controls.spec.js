import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { startIdle } from '../shared/idle.js';

test('Home opens idle details before offering Escape Rope', async ({ page }) => {
  const now = Date.parse('2026-12-20T15:00:00Z');
  await page.clock.setFixedTime(new Date(now));
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], balls: 100, great: 100, items: { escaperope: 2 } });
  data.player.trainerBattles.rival.done = [];
  data.player.party.forEach(c => { c.level = 50; c.xp = 0; });
  startIdle(data.player, { region: 'forest', balls: 10, great: 0, teamIds: ['qa-0'] }, now);
  await page.addInitScript(saved => {
    localStorage.setItem('rivals.mode', 'guest');
    localStorage.setItem('rivals.guest.v1', saved);
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle', 'gym', 'trainers', 'research', 'quests', 'journal', 'pokemon', 'oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/');
  const whatsNew = page.getByRole('button', { name: 'Got it', exact: true });
  await expect(page.locator('.home-idle-card')).toBeVisible({ timeout: 45000 });
  if (await whatsNew.isVisible()) await whatsNew.click();
  await expect(page.locator('.home-idle-card').getByRole('button', { name: /Escape Rope/ })).toHaveCount(0);
  await page.locator('.home-idle-card').getByRole('button', { name: 'Progress Summary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Use Escape Rope', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use Escape Rope', exact: true })).toBeEnabled();
});
