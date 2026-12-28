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

test("old reset items disappear from the live Bag without changing EVs", async ({page}) => {
  const data = fixture();
  data.player.simulated = false;
  data.player.items = { evresetband: 2, punchingbag: 1, pomegberry: 3 };
  data.player.money = 700;
  await open(page, data);
  await page.getByRole('button', {name:'Open Bag',exact:true}).click();
  await page.getByRole('combobox',{name:'Show'}).selectOption('Growth');
  await expect(page.locator('.items-bag strong',{hasText:'Pomeg Berry'})).toBeVisible();
  await expect(page.getByText(/EV Reset Band|Punching Bag/)).toHaveCount(0);
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
  expect((await save()).money).toBe(13700);
  expect((await save()).party[0].evs).toEqual(data.player.party[0].evs);
});
