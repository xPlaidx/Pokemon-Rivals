import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog } from "../src/changelog.js";

const out = process.env.RIVALS_EVOLUTION_PREVIEWS;
async function openMon(page, species, level, items, extra = {}) {
  const {store} = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, {currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds:["qa-0"]});
  p.trainerBattles.rival.done = [];
  p.pokedex = {seen:[],caught:[],shiny:[]};
  Object.assign(p.party[0],{species,level,heldItem:null,moveIds:["tackle"],learnedMoveIds:["tackle"],...extra});
  p.items = items;
  if (items.thunder_stone === 0) {
    p.badges = ["boulder"];
    p.pokedex.caught = ["bulbasaur","ivysaur","venusaur","charmander","charmeleon","charizard","squirtle","wartortle","blastoise","caterpie","metapod","butterfree","weedle","kakuna","beedrill"];
    p.oak = {...p.oak,projects:{supplies:99999,stones:99999}};
  }
  await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ data,key,version }) => {
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1",version);
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends"]));
  },{data,key:GUEST_KEY,version:changelog[0].version});
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Pokémon",exact:true}).click();
  await page.locator(".pokemon-row").filter({hasText:species}).click();
  await expect(page.getByRole("heading",{name:"Evolution checklist"})).toBeAttached();
  return page.locator(".evolution-checklist");
}
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);

async function rightAligned(row) {
  const box = await row.boundingBox(), button = await row.getByRole("button").boundingBox();
  const target = await row.locator(".evolution-target").boundingBox();
  expect(Math.abs(box.x+box.width - (button.x+button.width) - 11)).toBeLessThan(3);
  expect(button.x).toBeGreaterThanOrEqual(target.x + target.width);
  expect(Math.abs(target.y+target.height/2 - (button.y+button.height/2))).toBeLessThan(2);
  expect(await row.locator(".evolution-copy").evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  expect(button.height).toBeGreaterThanOrEqual(44);
  expect(await row.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
}
async function capture(page,name) {
  if(!out)return;
  await page.getByRole("heading",{name:"Evolution checklist"}).evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-150));
  await page.screenshot({path:`${out}/${name}.png`,animations:"disabled"});
}
for(const [width,height] of [[320,700],[393,852]]) {
  test(`Rare Candy shortcut is right aligned, targeted and never spends on opening at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height});
    const list = await openMon(page,"Dratini",29,{rarecandy:2});
    const row=list.locator(".evolution-checklist-item").first();
    await expect(row).toContainText("Level 30");
    await rightAligned(row);
    if(width===393)await capture(page,"Rare-Candy");
    const candyAction = row.getByRole("button",{name:"Rare Candy for Dragonair"});
    await candyAction.scrollIntoViewIfNeeded();
    const prior = await page.evaluate(() => scrollY);
    await candyAction.click();
    const confirm=page.getByRole("dialog",{name:"Use Rare Candy"});
    await expect(confirm).toContainText("Dratini");
    await expect(confirm).toContainText("Lv. 29");
    expect((await saved(page)).items.rarecandy).toBe(2);
    await confirm.getByRole("button",{name:"Cancel"}).click();
    await expect(list).toBeVisible();
    await expect.poll(() => page.evaluate(previous => Math.abs(scrollY - previous), prior)).toBeLessThan(4);
    await expect(page.locator('.pokemon-detail-page').getByText("Dratini",{exact:true}).first()).toBeAttached();
    expect((await saved(page)).items.rarecandy).toBe(2);
    await list.getByRole("button",{name:"Rare Candy for Dragonair"}).click();
    await confirm.getByRole("button",{name:"Use 1 Rare Candy",exact:true}).click();
    await expect.poll(async () => (await saved(page)).party[0].species).toBe("Dragonair");
    expect((await saved(page)).items.rarecandy).toBe(1);
  });
  test(`No Rare Candy action when the Bag is empty at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height});
    const list=await openMon(page,"Dratini",29,{rarecandy:0});
    await expect(list).toContainText("Level 30");
    await expect(list.getByRole("button",{name:/Rare Candy/})).toHaveCount(0);
    if(width===393) await capture(page,"No-Rare-Candy");
  });
}
test("Stone Find is right aligned and uses the normal purchase UI without buying",async({page})=>{
  const list=await openMon(page,"Eevee",21,{thunder_stone:0});
  const row=list.locator(".evolution-checklist-item").first();
  await expect(row).toContainText("Thunder Stone · 0 in Bag");
  await rightAligned(row);
  await capture(page,"Find-Stone");
  await row.getByRole("button",{name:"Find for Jolteon"}).click();
  await expect(page.getByRole("dialog",{name:/Thunder Stone/})).toBeVisible();
  expect((await saved(page)).items.thunder_stone || 0).toBe(0);
});
test("A ready stone opens a fixed-recipient confirmation and close restores your place",async({page})=>{
  const list=await openMon(page,"Eevee",21,{thunder_stone:1});
  const row=list.locator(".evolution-checklist-item").first();
  await rightAligned(row);
  await capture(page,"Ready-Stone");
  const evolve = row.getByRole("button",{name:"Evolve for Jolteon"});
  await evolve.scrollIntoViewIfNeeded();
  const prior = await page.evaluate(() => scrollY);
  await evolve.click();
  const confirm=page.getByRole("dialog",{name:"Use Thunder Stone"});
  await expect(confirm).toContainText("Eevee");
  expect((await saved(page)).items.thunder_stone).toBe(1);
  await confirm.getByRole("button",{name:"Close item confirmation"}).click();
  await expect(list).toBeVisible();
  await expect.poll(() => page.evaluate(previous => Math.abs(scrollY - previous), prior)).toBeLessThan(4);
  expect((await saved(page)).party[0].species).toBe("Eevee");
  expect((await saved(page)).items.thunder_stone).toBe(1);
  await evolve.click();
  await confirm.getByRole("button",{name:"Use 1 Thunder Stone",exact:true}).click();
  await expect.poll(async()=> (await saved(page)).party[0].species).toBe("Jolteon");
  expect((await saved(page)).items.thunder_stone).toBe(0);
});
test("Linking Cord confirmation still spends one and evolves on confirmation only",async({page})=>{
  const list=await openMon(page,"Machoke",30,{linking_cord:1});
  await expect(list).toContainText("Linking Cord · 1 in Bag");
  await list.getByRole("button",{name:"Evolve for Machamp"}).click();
  const confirm=page.getByRole("dialog",{name:"Use Linking Cord"});
  await expect(confirm).toContainText("Machoke");
  expect((await saved(page)).items.linking_cord).toBe(1);
  await confirm.getByRole("button",{name:"Use 1 Linking Cord",exact:true}).click();
  await expect.poll(async()=> (await saved(page)).party[0].species).toBe("Machamp");
});
test("Lv. 100 blocks a Rare Candy shortcut",async({page})=>{
 const max=await openMon(page,"Dratini",100,{rarecandy:5});
 await expect(max).toContainText("Level cap reached");
 await expect(max.getByRole("button",{name:/Rare Candy/})).toHaveCount(0);
});

test("Treecko Rare Candy compact preview",async({page})=>{
  const list=await openMon(page,"Treecko",15,{rarecandy:3},{shiny:true});
  const row=list.locator(".evolution-checklist-item").first();
  await expect(row).toContainText("Grovyle");
  await rightAligned(row);
  await row.scrollIntoViewIfNeeded();
  await row.screenshot({path:`${out}/Grovyle-right-aligned.png`,animations:"disabled"});
  await page.setViewportSize({width:320,height:700});
  await rightAligned(row);
  await row.screenshot({path:`${out}/Grovyle-narrow.png`,animations:"disabled"});
});
