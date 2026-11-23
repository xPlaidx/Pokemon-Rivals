import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { startIdle, IDLE_INTERVAL, idleView } from '../shared/idle.js';
import { Battle, Dex } from '@pkmn/sim';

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
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/'); await expect(page.locator('.home-party-card').first()).toBeVisible();
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const got = page.getByRole('button', { name: 'Got it', exact: true }); if(await got.isVisible()) await got.click();
}
test('Candy EV grid shows every stat and applies a stepped quantity', async ({page}) => {
  await open(page, fixture());
  await page.locator('.home-party-sprites button').first().click();
  await page.getByRole('button', { name: /Candies/ }).click();
  const panel = page.getByRole('region', {name:'Candy EV training'});
  await expect(panel.locator('.candy-ev-stat')).toHaveCount(6);
  await expect(panel.locator('.candy-ev-total')).toContainText('24 / 510');
  await panel.getByRole('button', {name:'Increase candy quantity'}).click();
  await expect(panel.getByRole('button', {name:'Use 2 candies · +8 EVs'})).toBeEnabled();
  for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]) {
    await page.setViewportSize(size);
    expect(await panel.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBeTruthy();
    await page.screenshot({path:`work/item-flows/candies-${size.width}.png`});
  }
  await panel.getByRole('button', {name:'Use 2 candies · +8 EVs'}).click();
  await expect(panel.locator('.candy-ev-total')).toContainText('32 / 510');
});
test('Rare Candies open a searchable Collection including boxed Pokémon', async ({page}) => {
  await open(page, fixture());
  await page.getByRole('button', {name:'Open Bag',exact:true}).click();
  await page.locator('section[data-item-id="rarecandy"]').click();
  await page.getByRole('dialog').getByRole('button', {name:/Use/}).click();
  await expect(page.getByRole('heading', {name:'Collection',exact:true})).toBeVisible();
  await expect(page.locator('.item-recipient-grid .gift-recipient')).toHaveCount(6);
  await page.getByRole('searchbox', {name:'Search Pokémon'}).fill('Tyranitar');
  await page.getByRole('button', {name:'Use Rare Candy on Tyranitar',exact:true}).click();
  await expect(page.locator('.bag-selected-recipient')).toContainText('Tyranitar');
  await page.getByRole('button', {name:'Increase Rare Candy quantity'}).click();
  await page.getByRole('button', {name:'Use 2 Rare Candies',exact:true}).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player.party.find(c => c.id === 'qa-2').level)).toBe(52);
});
test('Active idle catches open exact read-only Pokémon details and return to catches', async ({page}) => {
  const data=fixture(); const now=Date.now();
  data.player.party[0].moveIds = ['falseswipe'];
  startIdle(data.player, {region:'forest',balls:20,great:0,teamIds:['qa-0']}, now - 8*IDLE_INTERVAL, 'detail-qa', 1234);
  const preview=idleView(data.player,{Battle,dex:Dex.mod('gen3')},now);
  expect(preview.catches.length).toBeGreaterThan(0);
  expect(data.player.party.some(c => c.id === preview.catches[0].id)).toBeFalsy();
  await open(page,data);
  await page.locator('.home-idle-card').getByRole('button', {name:'Progress Summary',exact:true}).click();
  await page.getByRole('button', {name:/Pokémon caught/i}).click();
  await page.locator('.idle-caught-detail').first().click();
  await expect(page.getByRole('heading', {name:'Pokémon details',exact:true})).toBeVisible();
  await expect(page.locator('.pokemon-values .values-hero')).toContainText(preview.catches[0].species);
  await expect(page.locator('.pokemon-values tbody tr')).toHaveCount(6);
  await expect(page.locator('.pokemon-values tbody')).not.toContainText('—');
  await page.screenshot({path:'work/item-flows/idle-catch-details.png'});
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
  expect(saved.party.map(c => c.id)).toEqual(data.player.party.map(c => c.id));
  expect(saved.idleExpedition.id).toBe('detail-qa');
  await page.getByRole('button',{name:'Back to expedition summary',exact:true}).click();
  await expect(page.getByRole('heading', {name:'Pokémon Caught',exact:true})).toBeVisible();
});

test('Healing items use the same Collection picker and preserve eligibility', async ({page}) => {
  const data=fixture();
  data.player.party[2].cond={ hp:1, maxhp:200, pp:{}, at:Date.now() };
  await open(page,data);
  await page.getByRole('button',{name:'Open Bag',exact:true}).click();
  await page.locator('section[data-item-id="potion"]').click();
  await page.getByRole('dialog').getByRole('button',{name:/Use/}).click();
  await expect(page.getByRole('button',{name:'Use Potion on Mewtwo',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Use Potion on Tyranitar',exact:true})).toBeEnabled();
  await expect(page.locator('.item-recipient-grid .gift-recipient .sprite').first()).toBeVisible();
  await page.screenshot({path:'work/item-flows/recipient-collection.png'});
  await page.getByRole('button',{name:'Use Potion on Tyranitar',exact:true}).click();
  await page.getByRole('button',{name:'Use Potion',exact:true}).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player.items.potion)).toBe(9);
});
