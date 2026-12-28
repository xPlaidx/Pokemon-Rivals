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
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/'); await expect(page.locator('.home-party-card').first()).toBeVisible();
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const got = page.getByRole('button', { name: 'Got it', exact: true }); if(await got.isVisible()) await got.click();
}
for (const width of [320, 393, 430]) {
  test(`Vitamins cap the batch at the final partial dose at ${width}px`, async ({page}) => {
    await page.setViewportSize({width,height:852});
    await page.emulateMedia({colorScheme:"dark", reducedMotion:"reduce"});
    const data=fixture();
    data.player.items={protein:12};
    data.player.party[0].evs={hp:0, atk:237, def:0, spa:0, spd:0, spe:0};
    data.player.party[1].evs={hp:252,atk:252,def:6,spa:0,spd:0,spe:0};
    await open(page,data);
    await page.getByRole("button",{name:"Open Bag",exact:true}).click();
    await page.getByRole("combobox",{name:"Show"}).selectOption("Vitamins");
    await page.locator(".items-bag strong",{hasText:"Protein"}).first().click();
    await page.getByRole("button",{name:/^Use/}).first().click();
    await page.getByText("Mewtwo",{exact:true}).first().click();
    await expect(page.getByRole("group",{name:"Protein quantity"})).toBeVisible();
    await page.getByRole("button",{name:"Max",exact:true}).click();
    const submit=page.getByRole("button",{name:"Use 2 Protein",exact:true});
    await expect(submit).toBeEnabled();
    await expect(page.getByRole("button",{name:"Increase Protein quantity"})).toBeDisabled();
    await expect(page.locator(".ev-berry-preview")).toContainText("237 → 252");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
    if(width===393 && process.env.RIVALS_VITAMIN_PREVIEW) await page.screenshot({path:process.env.RIVALS_VITAMIN_PREVIEW,scale:"css"});
    await submit.click();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player.items.protein)).toBe(10);
    const p=await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
    expect(p.party[0].evs.atk).toBe(252);
  });
}
