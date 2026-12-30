import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

const shot = (page, name) => process.env.FRONTIER_SHOTS ? page.screenshot({ path: `${process.env.FRONTIER_SHOTS}/${name}.png`, animations: "disabled", scale: "css" }) : null;

async function openTower(page, wins = 4) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.party[0].moveIds=['thunderbolt','psychic','icebeam','recover'];
  p.tower = { bp: 39, best: 14, symbols: {}, run: { id: 'run', seed: 123, wins, team: p.party.slice(0, 3).map(c => ({ id: c.id })), phase: 'ready' } };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '999.9.9');
    localStorage.setItem('rivals.palette', 'rivals');
    localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['pokemon','research','journal','quests','friends']));
  }, { d, key: SIMULATED_KEY });
  await page.route("**/api/**", route=>route.abort());
  await page.clock.setFixedTime(Date.UTC(2026, 11, 17, 18));
  await page.emulateMedia({ colorScheme:'dark', reducedMotion: 'reduce' });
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
    for (const [i,mon] of data.battle.state.sides[1].pokemon.entries()) mon.hp = 1;
    localStorage.setItem(key, JSON.stringify(data));
  });
  const result = page.getByRole('region', { name: 'Battle Tower result' });
  for (let i = 0; i < 16 && !await result.isVisible(); i++) {
    const move = page.getByRole("button", { name: /Psychic PP/i });
    await expect.poll(async () => await result.isVisible() || (await move.isVisible() && await move.isEnabled()), { timeout: 15000 }).toBe(true);
    if (await result.isVisible()) break;
    await page.evaluate(key=>{
      const save=JSON.parse(localStorage.getItem(key));
      const mon=save.battle.state.sides[0].pokemon[0];
      mon.status=""; mon.statusState={id:""}; mon.hp=mon.maxhp;
      localStorage.setItem(key,JSON.stringify(save));
    },"rivals.simulated.v1");
    await move.click();
    await page.waitForTimeout(800);
  }
  await expect(result).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(900);
  return result;
}


test("existing Tower result shows starting held items and moves under Opponent", async({page})=>{
  await page.setViewportSize({width:393,height:896});
  const result=await openTower(page);
  await expect(result.getByRole("button",{name:"Continue to next battle"})).toBeEnabled();
  const panel=page.getByRole("region",{name:"Battle Breakdown",exact:true});
  await panel.getByRole("button",{name:/Battle Breakdown/}).click();
  await expect(panel.getByRole("heading",{name:"Your Pokémon"})).toBeVisible();
  await panel.getByRole("button",{name:"Opponent",exact:true}).click();
  const list=panel.getByRole("list",{name:"Opponent Pokémon"});
  await expect(list.locator(":scope > li")).toHaveCount(3);
  await expect(list.getByText("Starting held item").first()).toBeVisible();
  await expect(panel.getByText("Damage dealt",{exact:true})).toHaveCount(0);
  for(const width of [320,393,852]){
    await page.setViewportSize({width,height:width===852?393:896});
    expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await page.setViewportSize({width:393,height:896});
  await panel.evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}));
  await shot(page,"Battle Tower - Opponent recap");
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
