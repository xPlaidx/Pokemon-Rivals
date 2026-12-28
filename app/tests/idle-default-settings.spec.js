import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
const balls = ["Poké Ball", "Great Ball", "Ultra Ball"];
const qty = (page, label) => page.getByRole("status", { name: label, exact: true });
async function setupPlayer(page, { coal = 3, stock = [30, 12, 8] } = {}) {
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: ["boulder", "cascade"], rivalPending: false, simulated: true, finiteSupplies: true, balls: stock[0], great: stock[1], ultra: stock[2], tickets: 10 });
  p.trainerBattles.rival.done = [];
  p.party = p.party.map((m,i) => ({...m, species: ["Pidgey","Rattata","Bulbasaur","Charmander","Squirtle","Pikachu"][i%6], level: 20, xp: 0, moveIds: undefined}));
  p.teamIds = p.teamIds.slice(0, 2);
  p.items = { ...(p.items || {}), torkoalcoal: coal, quickball:14, levelball:8, duskball:20, netball:10 };
  p.oak = { ...(p.oak || {}), projects: { ...(p.oak?.projects || {}), cycleworks: 2400 } };
  p.bike = { rides: 2 };
  await page.route("**/api/**", (r)=>r.abort());
  await page.addInitScript(({ key, saved }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem(key)) localStorage.setItem(key, saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym","trainers","research","quests","journal","pokemon","idle","oak-lab","bike"]));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  }, { key: GUEST_KEY, saved: JSON.stringify(data) });
  await page.goto("/");
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
}
async function openSettings(page) {
  await nav(page).getByRole("button", { name: /^Battles/ }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function openIdle(page) {
  await nav(page).getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("searchbox", { name: "Find a location" }).fill("Route 1");
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.getByRole("button", { name: "Idle Route 1", exact: true }).click();
}
async function setQuantities(page, values) {
  for (const [i, label] of balls.entries()) {
    const valueName = `Preferred ${label}s`;
    await page.getByRole("button", { name: new RegExp(`^${valueName}:`) }).click();
    await page.getByRole("textbox", { name: valueName }).fill(String(values[i]));
    await page.getByRole("textbox", { name: valueName }).press("Enter");
    await expect(qty(page, valueName)).toHaveText(String(values[i]));
  }
}
async function checkPacked(page, values) {
  for (const [i, label] of balls.entries()) {
    await expect(qty(page, `${label}s to bring`)).toHaveText(String(values[i]));
  }
}
test("preferred quantities and bike persist after relaunch, clamp to stock and remain editable", async ({ page }) => {
  await setupPlayer(page);
  await openSettings(page);
  const prefer = page.getByRole("switch", { name: "Preferred balls" });
  const bike = page.getByRole("switch", { name: "Ride bike by default" });
  await expect(prefer).not.toBeChecked();
  await expect(bike).not.toBeChecked();
  await prefer.check();
  await setQuantities(page, [15, 25, 8]);
  await bike.check();
  const section = page.locator(".idle-default-settings");
  if (process.env.RIVALS_IDLE_SETTINGS_PREVIEW) {
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.RIVALS_IDLE_SETTINGS_PREVIEW, animations: "disabled" });
  }
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 852 });
    expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.reload();
  await openSettings(page);
  await expect(prefer).toBeChecked();
  await expect(bike).toBeChecked();
  await expect(qty(page, "Preferred Great Balls")).toHaveText("25");
  await openIdle(page);
  await checkPacked(page, [15, 12, 8]);
  await expect(page.getByRole("switch", { name: "Ride the Acro Bike" })).toBeChecked();
  if (process.env.RIVALS_IDLE_PACK_PREVIEW) {
    await page.getByRole("region", { name: "Ride a bike" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.RIVALS_IDLE_PACK_PREVIEW, animations: "disabled" });
  }
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  await page.getByRole("button", { name: "Fewer Poké Balls" }).click();
  await page.getByRole("switch", { name: "Ride the Acro Bike" }).uncheck();
  await checkPacked(page, [14, 12, 8]);
  await page.getByRole("button", { name: "Expedition Party" }).click();
  await page.getByRole("tab", { name: "Party" }).click();
  await page.locator(".idle-picker-party-row").first().click();
  await page.getByRole("button", { name: /^Done/ }).click();
  await page.getByRole("button", { name: "Start expedition" }).click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.idleExpedition?.balls, GUEST_KEY)).toBe(14);
  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  expect(after.idleExpedition.great).toBe(12);
  expect(after.idleExpedition.ultra).toBe(8);
  expect(after.items.torkoalcoal).toBe(before.items.torkoalcoal);
  expect(after.idleExpedition.rules.bike).toBeUndefined();
  const stored = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("rivals.idle.defaults.v1:")).map(key => JSON.parse(localStorage.getItem(key))));
  expect(stored).toHaveLength(1);
  expect(stored[0]).toEqual({ preferredBalls:true, ballTypes:["basic","great","ultra"], balls:15, great:25, ultra:8, bike:true });
});
test("no Coal falls back to walking; disabling preferred balls restores ordinary packing; another trainer inherits neither setting", async ({ page }) => {
  await setupPlayer(page, { coal: 0 });
  await openSettings(page);
  const prefer = page.getByRole("switch", { name: "Preferred balls" });
  const bike = page.getByRole("switch", { name: "Ride bike by default" });
  await prefer.check();
  await setQuantities(page, [0, 5, 4]);
  await bike.check();
  await prefer.uncheck();
  await openIdle(page);
  await checkPacked(page, [10, 0, 0]);
  const ride = page.getByRole("switch", { name: "Ride the Acro Bike" });
  await expect(ride).not.toBeChecked();
  await expect(ride).toBeDisabled();
  await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    saved.player.trainerId = "another-trainer";
    localStorage.setItem(key, JSON.stringify(saved));
  }, GUEST_KEY);
  await page.reload();
  await openSettings(page);
  await expect(prefer).not.toBeChecked();
  await expect(bike).not.toBeChecked();
  await prefer.check();
  await expect(qty(page, "Preferred Poké Balls")).toHaveText("10");
});

test("exactly three interchangeable settings slots, no type edits on expedition, stock clamps per trip", async ({page})=>{
 await setupPlayer(page);
 await openSettings(page);
 await page.getByRole("switch",{name:"Preferred balls"}).check();
 const pickers=page.locator(".idle-ball-slots select");
 await expect(pickers).toHaveCount(3);
 await expect(pickers.first().locator("option[value=master]")).toHaveCount(0);
 await expect(pickers.first().locator("option[value=quickball]")).toHaveCount(1);
 await pickers.nth(0).selectOption("quickball");
 await pickers.nth(1).selectOption("levelball");
 await pickers.nth(2).selectOption("duskball");
 await expect(pickers.nth(1).locator("option[value=quickball]")).toHaveCount(0);
 await expect(pickers.nth(2).locator("option[value=quickball]")).toHaveCount(0);
 for(const [name,count] of [["Quick Ball",25],["Level Ball",12],["Dusk Ball",6]]){
  const label=`Preferred ${name}s`;
  await page.getByRole("button",{name:new RegExp(`^${label}:`)}).click();
  await page.getByRole("textbox",{name:label}).fill(String(count));
  await page.getByRole("textbox",{name:label}).press("Enter");
  await expect(qty(page,label)).toHaveText(String(count));
 }
 await page.getByRole("switch",{name:"Ride bike by default"}).check();
 if(process.env.RIVALS_SPECIAL_QA){
  await page.locator(".idle-default-settings").scrollIntoViewIfNeeded();
  await page.locator(".idle-ball-slots").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await page.screenshot({path:process.env.RIVALS_SPECIAL_QA+"/Specialty ball settings.png",animations:"disabled"});
 }
 await page.reload();await openSettings(page);
 await expect(qty(page,"Preferred Quick Balls")).toHaveText("25");
 await expect(qty(page,"Preferred Level Balls")).toHaveText("12");
 await openIdle(page);
 await expect(qty(page,"Quick Balls to bring")).toHaveText("14");
 await expect(qty(page,"Level Balls to bring")).toHaveText("8");
 await expect(qty(page,"Dusk Balls to bring")).toHaveText("6");
 const packing=page.getByRole("region",{name:"Poké Balls to bring"});
 await expect(packing.locator(".ix-ball")).toHaveCount(3);await expect(packing.locator("select")).toHaveCount(0);await expect(qty(page,"Poké Balls to bring")).toHaveCount(0);
 await expect(page.getByRole("switch",{name:"Ride the Acro Bike"})).toBeChecked();
 if(process.env.RIVALS_SPECIAL_QA){
  await page.getByRole("region",{name:"Poké Balls to bring"}).evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await page.screenshot({path:process.env.RIVALS_SPECIAL_QA+"/Specialty ball expedition packing.png",animations:"disabled"});
 }
 for(const width of [320,393]) {
  await page.setViewportSize({width,height:852});
  expect(await page.locator(".ix-balls").first().evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,overflow:[...el.querySelectorAll("*")].filter(x=>x.getBoundingClientRect().right > el.getBoundingClientRect().right +1).slice(0,10).map(x=>x.className)}))).toMatchObject({overflow:[]});
 }
 await page.getByRole("button",{name:"Fewer Quick Balls"}).click();
 await expect(qty(page,"Quick Balls to bring")).toHaveText("13");
 await page.getByRole("button",{name:"Expedition Party"}).click();
 await page.getByRole("tab",{name:"Party",exact:true}).click();
 await page.locator(".idle-picker-party-row").first().click();
 await page.getByRole("button",{name:/^Done/}).click();
 await page.getByRole("button",{name:"Start expedition"}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.idleExpedition?.specialBalls.quickball,GUEST_KEY)).toBe(13);
 const after=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
 expect(after.idleExpedition.specialBalls).toEqual({quickball:13,levelball:8,duskball:6});
 expect(after.items.quickball).toBe(1);
 const stored=await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith("rivals.idle.defaults.v1:")).map(key=>JSON.parse(localStorage.getItem(key))));
 expect(stored[0].specialBalls.quickball).toBe(25);
});
