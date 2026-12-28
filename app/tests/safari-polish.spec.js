import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { startSafari, baseCatchFactor } from "../shared/safari.js";
import { mkdirSync } from "node:fs";
function fixture(change = () => {}, battle = false) {
  const { store, client } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-0"] });
  d.player.trainerBattles.rival.done = [];
  d.player.party.forEach(c => { c.level = 50; c.xp = 0; });
  change(d.player);
  store.setItem(GUEST_KEY, JSON.stringify(d));
  if (battle) { client.api("expedition", { region: "forest" }); return JSON.parse(store.getItem(GUEST_KEY)); }
  return d;
}
async function enter(page, d, forceCatch = false) {
  page.setDefaultTimeout(10000);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(({ d, forceCatch }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.3.0");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "safari", "pokemon", "quests", "journal", "gym", "trainers", "research", "oak-lab"]));
    if (forceCatch) crypto.getRandomValues = array => array.fill(0);
  }, { d, forceCatch });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  mkdirSync("work/safari-polish", { recursive: true });
}
const nav = (p, name) => p.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);


async function safari(page) {
 await nav(page,"Expeditions").click();
 await page.getByRole("button",{name:/^Kanto .*destinations/}).click();
 await page.getByRole("button",{name:"Open Safari Zone",exact:true}).click();
}
test("New rows remain while reading and clear after scrolling or leaving",async({page})=>{
 await enter(page,fixture(p=>{p.great=50;p.ultra=50;p.items={...p.items,potion:5,rarecandy:3};}));
 await nav(page,"Items").click();
 const rows=page.locator('.inventory-list .inventory-item[data-item-id]');
 await expect(rows.first()).toBeVisible();
 const first=rows.first(), id=await first.getAttribute('data-item-id');
 await expect(first).toContainText('New');
 await page.waitForTimeout(200);
 await expect(first).toContainText('New');
 await rows.last().scrollIntoViewIfNeeded();
 await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('rivals.itemsSeen')).map(k=>localStorage.getItem(k)).join())).toContain(id);
 await first.scrollIntoViewIfNeeded();
 await expect(first).not.toContainText('New');
 await nav(page,"Home").click();
 await nav(page,"Items").click();
 await expect(page.locator(`[data-item-id="${id}"]`).first()).not.toContainText('New');
});
test("Safari actions precede sightings and summary has readable reward sprites",async({page})=>{
 const d=fixture(p=>{startSafari(p);p.safari.log='You left Nidoran-M alone.';});
 await enter(page,d);await safari(page);
 for(const [width,height] of [[320,740],[393,852],[852,393]]) {
 await page.setViewportSize({width,height});
 const order=await page.locator('.safari-plan').evaluate(el=>{const controls=el.querySelector('.safari-run-controls'),list=el.querySelector('.safari-finds');return !!(controls.compareDocumentPosition(list)&Node.DOCUMENT_POSITION_FOLLOWING)});
 expect(order).toBe(true);
 await page.locator('.safari-plan').screenshot({path:`work/safari-polish/controls-${width}.png`});
 }
 const steps=(await saved(page)).safari.searches;
 await page.getByRole('button',{name:/Search the grass/}).click();
 await expect.poll(async()=>(await saved(page)).safari.searches).toBe(steps-1);
});
test("Safari report rows support legacy finds and authoritative Warden rewards",async({page})=>{
 const d=fixture(p=>{startSafari(p);Object.assign(p.safari,{ended:true,endReason:'left'});Object.assign(p.safari.report,{searches:20,balls:5,catches:[{species:'Venonat',level:22,first:true,shiny:true}],escaped:[{species:'Dratini',how:'fled',sighting:true},{species:'Goldeen',how:'left'}],finds:['2 Great Balls','1 Rare Candy'],warden:{text:'ignored legacy text',given:{great:3,ultra:2,items:{rarecandy:1},research:450}}});});
 await enter(page,d);await safari(page);
 await expect(page.locator('.safari-report-rewards')).toHaveCount(2);
 await expect(page.locator('.safari-report-rewards').last()).toContainText('450');
 await expect(page.locator('.safari-report-rewards').last()).toContainText('Ultra Ball');
 await expect(page.locator('.safari-report-rewards img')).toHaveCount(5);
 await expect(page.locator('.safari-report')).toContainText('Lv. 22 · New entry');
 await expect(page.getByRole('heading',{name:'Area sightings',exact:true})).toHaveCount(0);
 for(const [width,height] of [[320,740],[393,852],[852,393]]) {
 await page.setViewportSize({width,height});
 expect(await page.locator('.safari-report').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.locator('.safari-report').screenshot({path:`work/safari-polish/report-${width}.png`});
 }
 const money=(await saved(page)).money;
 await page.getByRole('button',{name:'Done',exact:true}).click();
 expect((await saved(page)).money).toBe(money);
 expect((await saved(page)).safari).toBeFalsy();
});
test("Idle fit badges sit immediately below level in equally compact tiles",async({page})=>{
 await enter(page,fixture(p=>{p.party=p.party.slice(0,4);p.party.forEach((c,i)=>c.species=['Charmander','Pidgey','Rattata','Bulbasaur'][i]);}));
 await nav(page,'Expeditions').click();await page.getByRole('button',{name:/^Kanto .*destinations/}).click();
 await page.getByRole('searchbox',{name:'Find a location'}).fill('Route 1');
 await page.getByRole('button',{name:'Open Route 1',exact:true}).click();
 await page.getByRole('button',{name:'Idle Route 1',exact:true}).click();
 await page.getByRole('button',{name:/Expedition Party/i}).click();
 await page.getByRole('tab',{name:'Collection',exact:true}).click();
 const badges=page.locator('.idle-picker-box-fit');await expect(badges).toHaveCount(2);
 for(const [width,height] of [[320,740],[393,852],[852,393]]) {
 await page.setViewportSize({width,height});
 const metrics=await badges.evaluateAll(els=>els.map(el=>{const level=el.parentElement.querySelector(':scope > small').getBoundingClientRect(),pill=el.getBoundingClientRect(),tile=el.parentElement.getBoundingClientRect();return {gap:pill.top-level.bottom,height:tile.height,bottom:pill.bottom<=tile.bottom}}));
 expect(metrics.every(m=>m.gap>=0&&m.gap<=3&&m.height===76&&m.bottom)).toBe(true);
 const sprites=await page.locator('.idle-storage-picker .box-slot > .sprite').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));expect(sprites.every(h=>h===36)).toBe(true);
 await page.locator('.idle-storage-picker').screenshot({path:`work/safari-polish/idle-${width}.png`});
 }
 await badges.first().click();await expect(badges.first().locator('..')).toHaveAttribute('aria-pressed','true');
});

test('Safari mastery is shown on the location, not during or after a Safari run',async({page})=>{
 await enter(page,fixture());
 const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible()) await close.click();
 await safari(page);
 await expect(page.getByRole('region',{name:'Area mastery'})).toBeVisible();
 await page.getByRole('button',{name:/Start a run/i}).click();
 await expect(page.getByRole('region',{name:'Area mastery'})).toHaveCount(0);
 await page.getByRole('button',{name:'Leave Safari'}).click();
 await expect(page.getByRole('region',{name:'Area mastery'})).toHaveCount(0);
 await page.getByRole('button',{name:'Done',exact:true}).click();
 await expect(page.getByRole('region',{name:'Area mastery'})).toBeVisible();
});

test('new research project badges align with their titles at phone widths',async({page})=>{
 await page.addInitScript(() => localStorage.setItem('rivals.projectsSeen', '[]'));
 await enter(page,fixture(p=>{p.oak={projects:{vitamins:60000},bonuses:{}};p.pokedex.caught=Array(100).fill('bulbasaur');}));
 const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
 await page.getByRole('button',{name:'Open research',exact:true}).click();
 const folds=page.locator('.lab-fold-head button[aria-expanded="false"]');
 while(await folds.count())await folds.first().click();
 const card=page.locator('.lab-project').filter({has:page.locator('.new-quest-badge')}).first();await expect(card).toBeVisible();
 for(const width of [320,393]){
  await page.setViewportSize({width,height:852});
  const boxes=await card.evaluate(el=>{const h=el.querySelector('h4').getBoundingClientRect(), b=el.querySelector('.new-quest-badge').getBoundingClientRect();return {titleY:(h.top+h.bottom)/2,badgeY:(b.top+b.bottom)/2,right:b.right,cardRight:el.getBoundingClientRect().right};});
  expect(Math.abs(boxes.titleY-boxes.badgeY)).toBeLessThan(3);expect(boxes.right).toBeLessThanOrEqual(boxes.cardRight);
 }
});
