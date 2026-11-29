import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

async function openMachine(page, id, moves = ['earthquake','rockslide','strength','flamethrower']) {
  const {store} = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, {currentRegion:'kanto', regionsOpen:[], regionChampions:[], teamIds:['qa-0','qa-1']});
  p.trainerBattles.rival.done = [];
  p.party[1].moveIds = moves;
  p.party[0].moveIds = ['psychic','recover','icebeam','flamethrower'];
  p.items = {...p.items, tm24:1, hm01:1};
  await page.addInitScript(d => {
    localStorage.setItem('rivals.mode','guest');
    localStorage.setItem('rivals.guest.v1',JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1','1.5.9');
  },data);
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button',{name:"Close what's changed"});
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Items/}).click();
  await page.locator(`.inventory-item[data-item-id="${id}"] strong`).click();
  await page.locator('.item-info').getByRole('button',{name:'Teach',exact:true}).click();
  await page.locator('.idle-picker-party-row').filter({hasText:'Dragonite'}).click();
  return page.getByRole('dialog',{name:new RegExp(id === 'tm24' ? 'TM24 Thunderbolt' : 'HM01 Cut')});
}

for (const [id, move] of [['tm24','Thunderbolt'],['hm01','Cut']]) test(`${id} shows selectable move cards and teaches the chosen replacement`, async ({page}) => {
  const modal = await openMachine(page,id);
  await expect(modal.getByRole('region',{name:'Move to learn'})).toContainText(move);
  const list = modal.getByRole('radiogroup',{name:'Choose a move to forget'});
  await expect(list.getByRole('radio')).toHaveCount(4);
  const learn = modal.getByRole('button',{name:`Teach ${move}`,exact:true});
  await expect(learn).toBeDisabled();
  const rock = list.getByRole('radio',{name:/Rock Slide/});
  await expect(rock).toContainText('Rock');
  await rock.click();
  await expect(rock).toHaveAttribute('aria-checked','true');
  await expect(learn).toBeEnabled();
  expect(await rock.evaluate(el => { const name=el.querySelector('.move-card-heading').getBoundingClientRect(), stats=el.querySelector('.move-stats').getBoundingClientRect(); return name.bottom <= stats.top; })).toBe(true);
  for (const [width,height] of [[320,568],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    expect(await modal.evaluate(el => {const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth;})).toBe(true);
    for (const row of await list.getByRole('radio').all()) {
      await row.scrollIntoViewIfNeeded();
      await expect(row).toBeVisible();
    }
  }
  await learn.scrollIntoViewIfNeeded();
  await learn.click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player.party.find(m => m.id === 'qa-1').moveIds)).toContain(id === 'tm24' ? 'thunderbolt' : 'cut');
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
  expect(p.party.find(m => m.id === 'qa-1').moveIds).not.toContain('rockslide');
  expect(p.items[id]).toBe(id === 'tm24' ? 0 : 1);
});

test('changing recipients clears the selected move, and cancellation spends nothing', async ({page}) => {
  const modal = await openMachine(page,'tm24');
  await modal.getByRole('radio',{name:/Rock Slide/}).click();
  await modal.getByRole('button',{name:'Change Pokémon'}).click();
  await page.locator('.idle-picker-party-row').filter({hasText:'Mewtwo'}).click();
  const next = page.getByRole('dialog',{name:/TM24 Thunderbolt/});
  await expect(next.getByRole('radio')).toHaveCount(4);
  await expect(next.getByRole('button',{name:'Teach Thunderbolt'})).toBeDisabled();
  await next.getByRole('button',{name:'Cancel'}).click();
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
  expect(p.items.tm24).toBe(1);
  expect(p.party.find(m => m.id === 'qa-1').moveIds).toContain('rockslide');
});

test('a Pokémon with fewer than four moves needs no replacement', async ({page}) => {
  const modal = await openMachine(page,'tm24',['earthquake','rockslide']);
  await expect(modal.getByRole('radio')).toHaveCount(0);
  await expect(modal.getByRole('button',{name:'Teach Thunderbolt'})).toBeEnabled();
});
