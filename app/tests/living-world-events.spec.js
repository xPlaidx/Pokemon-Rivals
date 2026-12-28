import { test, expect } from "@playwright/test";
import { TOWN_MAPS_ENABLED } from "../src/town-map-data.js";
import { setup } from "../server/test-support/hoenn-journey.js";
import { regionBadges } from "../shared/region-progress.js";
import { GUEST_KEY } from "../src/guest.js";
import fs from "node:fs";
import path from "node:path";
const started="2027-01-01T21:20:00-06:00";
async function openHome(page, when=started, sinnoh=true, announce=false, clockMotion=false) {
  const data=JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(data.player,{name:"Avery",tzOffset:360,regionChampions:[],currentRegion:sinnoh?"sinnoh":"kanto"});
  if(sinnoh){ data.player.badges.push(...regionBadges("sinnoh").map(b=>b.id)); data.player.regionsOpen.push("hoenn","sinnoh"); }
  if (clockMotion) await page.clock.install({time:new Date(when)});
  else await page.clock.setFixedTime(new Date(when));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({data,key,announce})=>{
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    if (!announce) localStorage.setItem(`rivals.world-events.seen.v1:${data.player.trainerId ? JSON.stringify(["guest", data.player.trainerId]) : "local"}`, JSON.stringify(["snowpoint-lights:2026", "first-catch:2027", "winter:2026"]));
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"rivals","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
  },{data,key:GUEST_KEY,announce});
  await page.goto("/");
  await expect(page.locator(".dashboard-heading h1")).toBeVisible();
}
const panel=page=>page.getByRole("region",{name:"World Events",exact:true});
const captures=process.env.LIVING_WORLD_CAPTURE;
async function capture(page,name,locate){
  await expect(locate).toBeVisible();
  await page.evaluate(async()=>{await document.fonts.ready;});
  const b=await locate.boundingBox(), y=Math.max(0,Math.min(Math.floor(b.y)-50,352));
  const rect=[Math.max(1,Math.floor(b.x-4)),Math.max(1,Math.floor(b.y-y-4)),Math.min(392,Math.ceil(b.x+b.width+4)),Math.min(499,Math.ceil(b.y+b.height-y+4))];
  await page.screenshot({path:path.join(captures,name+".png"),clip:{x:0,y,width:393,height:500},scale:"css",animations:"disabled"});
  fs.writeFileSync(path.join(captures,name+".json"),JSON.stringify({width:393,height:500,rect}));
}
test("holiday cards explain their effective reward and link to the real area",async({page})=>{
  await openHome(page);
  const e=panel(page),snow=e.getByRole("button",{name:/Snowpoint Lights/});
  await expect(snow).toContainText("Route 217");
  await expect(snow).toContainText("Through Jan 2");
  await expect(e.getByRole("button",{name:/First Catch/})).toBeVisible();
  if(captures) await capture(page,"World-events",e.locator(".world-event-rows"));
  await snow.click();
  await expect(e.getByRole("heading",{name:"Snowpoint Lights"})).toBeFocused();
  await expect(e).toContainText("1 Master Ball");
  await expect(e).toContainText("at local midnight");
  await e.getByRole("button",{name:"Back to events"}).click();
  await expect(snow).toBeFocused();
  await snow.click();
  await e.getByRole("button",{name:"Open Route 217"}).click();
  await expect(page.getByRole("heading",{name:"Route 217",exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"Events at this location"})).toContainText("Snowpoint Lights");
  await expect(page.getByRole("region",{name:"Events at this location"})).not.toContainText("Winter Festival");
});
test("First Catch is available without Sinnoh access; Snowpoint Lights is not",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await openHome(page,started,false);
  const e=panel(page);
  await expect(e.getByRole("button",{name:/Snowpoint Lights/})).toHaveCount(0);
  await e.getByRole("button",{name:/First Catch/}).click();
  await expect(e).toContainText("₽1,200");
  await expect(e).toContainText("No Sinnoh access needed");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test("expired holiday cards disappear while ordinary regional swarms remain",async({page})=>{
  await openHome(page,"2027-01-03T21:20:00-06:00");
  const e=panel(page);
  await expect(e.getByRole("button",{name:/Snowpoint Lights|First Catch/})).toHaveCount(0);
  await expect(e.getByRole("button",{name:/swarm/})).toBeVisible();
});
const preview = process.env.RIVALS_EVENT_PREVIEWS;
async function shot(page, name) {
  if (!preview) return;
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.querySelectorAll("dialog[open] img"), img => img.decode().catch(() => {}))); });
  await page.screenshot({ path: path.join(preview, name + ".png"), animations: "disabled", scale: "css" });
}
test("live winter popup and collapsible card remember choices on relaunch", async ({ page }) => {
  await openHome(page, "2026-12-18T00:01:00-06:00", true, true);
  const dialog = page.getByRole("dialog", { name: "Snowpoint Lights" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("1 Master Ball");
  await expect(dialog).toContainText("Through Jan 2");
  await shot(page, "Snowpoint-Lights");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Winter Festival" })).toHaveCount(0);
  const e = panel(page), toggle = e.getByRole("button", {name: /^World Events/});
  await expect(e.getByRole("button", {name: /Snowpoint Lights/})).toBeVisible();
  await expect(page.getByRole("button", {name: /Event calendar/})).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(e.getByRole("button", {name: /Snowpoint Lights/})).toBeHidden();
  await shot(page, "World-Events-Collapsed");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(dialog).toHaveCount(0);
  await toggle.click();
  await expect(e.getByRole("button", {name:/Snowpoint Lights/})).toBeVisible();
});

test("Valentine’s popup has a different theme and never links to the calendar", async ({ page }) => {
  await openHome(page, "2027-02-10T00:01:00-06:00", true, true);
  const dialog = page.getByRole("dialog", {name: "Valentine’s Week"});
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("2 Love Balls");
  await expect(dialog).toHaveCSS("--event-accent", "#ffc1df");
  await shot(page, "Valentines-Week");
  await dialog.getByRole("button", {name:"Got it"}).click();
  const e = panel(page), row = e.getByRole("button", {name:/Valentine’s Week/});
  await row.click();
  await expect(e).toContainText("2 Love Balls");
  await expect(e.getByRole("button", {name:"Event calendar"})).toHaveCount(0);
});

test("a season starting at midnight appears while Home is still open", async ({ page }) => {
  await openHome(page, "2026-12-17T23:59:45-06:00", false, true, true);
  await expect(page.getByRole("dialog", {name:"Winter Festival"})).toHaveCount(0);
  await page.clock.fastForward(31_000);
  const dialog = page.getByRole("dialog", {name:"Winter Festival"});
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText("Master Ball");
  await dialog.getByRole("button",{name:"Got it"}).click();
  await expect(dialog).toHaveCount(0);
});

test("the local notice returns for a new season, not for an overlapping same-season day", async ({ page }) => {
  await openHome(page, "2026-12-18T00:10:00-06:00", true, true);
  const dialog = page.getByRole("dialog", {name:"Snowpoint Lights"});
  await dialog.getByRole("button",{name:"Got it"}).click();
  await page.clock.setFixedTime(new Date("2026-12-19T02:00:00-06:00"));
  await page.reload();
  await expect(panel(page).getByRole("button",{name:/Snowpoint Lights/})).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-12-18T02:00:00-06:00"));
  await page.reload();
  await expect(dialog).toBeVisible();
});

test("capture verified in-app map and route lighting",async({page})=>{
  test.skip(!captures,"Walkthrough captures only");
  await openHome(page,started,false);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
  await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name:"Johto",exact:true})}).click();
  if (TOWN_MAPS_ENABLED) {
    await page.getByRole("button",{name:"Map",exact:true}).click();
    await capture(page,"Johto-map",page.getByRole("img",{name:/Original Pokémon Crystal/}));
    await page.getByLabel("Find a map location").selectOption("johto-route-38");
  } else {
    await page.getByRole("searchbox",{name:"Find a location"}).fill("Route 38");
  }
  await page.getByRole("button",{name:"Open Route 38",exact:true}).first().click();
  const gotIt=page.getByRole("button",{name:"Got it",exact:true});
  if(await gotIt.isVisible()) await gotIt.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".expedition-light-chip")).toHaveText("night");
  await capture(page,"Route-lighting",page.locator(".location-identity-hero"));
});

test("daily visitor names and sprites match across Home and the destination, and rotate at midnight", async ({page}) => {
  await openHome(page, "2026-12-17T23:59:40-06:00", true, false, true);
  const e = panel(page);
  await e.getByRole("button", { name: /More events/ }).click();
  const forest = e.getByRole("button", { name: /Roselia.*Eterna Forest/ });
  const garden = e.getByRole("button", { name: /Smoochum.*Trophy Garden/ });
  for (const row of [forest, garden]) {
    await expect(row.locator("svg.sprite")).toBeVisible();
    await row.locator("svg.sprite image").evaluate(image => { const sprite = new Image(); sprite.src = image.getAttribute("href"); return sprite.decode(); });
  }
  if (captures) await e.screenshot({ path: path.join(captures, "Daily-visitors-home.png"), scale: "css" });
  await forest.click();
  await expect(e.getByText("How it works")).toHaveCount(0);
  const tip = page.getByRole("dialog", { name: "Trainer battles" });
  if (await tip.isVisible()) await tip.getByRole("button", { name: "Got it" }).click();
  const route = page.getByRole("region", {name:"Events at this location"});
  await expect(route).toContainText("Today’s visitor: Roselia");
  await expect(route).toContainText("Find it in land encounters.");
  await expect(route.locator("svg.sprite")).toBeVisible();
  if (captures) await route.screenshot({ path: path.join(captures, "Daily-visitor-forest.png"), scale: "css" });
  await page.clock.fastForward(32_000);
  await expect(route).toContainText("Today’s visitor: Ariados");
  await expect(route).not.toContainText("Roselia");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a Home swarm opens its destination directly and shows local encounter details", async ({page}) => {
  await openHome(page,"2026-12-17T14:18:00-06:00");
  const home = panel(page);
  await home.getByRole("button", {name:/Pachirisu swarm.*Route 210 North/}).click();
  const tip = page.getByRole("dialog", {name:"Trainer battles"});
  if (await tip.isVisible()) await tip.getByRole("button", {name:"Got it"}).click();
  await expect(home.getByText("How it works")).toHaveCount(0);
  await expect(page.getByRole("heading", {name:"Route 210 North",exact:true})).toBeVisible();
  const route = page.getByRole("region", {name:"Events at this location"});
  await expect(route).toContainText("Pachirisu swarm");
  await expect(route).toContainText("40% of eligible land encounters.");
  await expect(route).toContainText("Ends at local midnight");
  await expect(route).toContainText("Hunt target or Repel");
  await route.locator("svg.sprite image").evaluate(image => {
    const sprite = new Image();
    sprite.src = image.getAttribute("href");
    return sprite.decode();
  });
  if (captures) await route.screenshot({path:path.join(captures,"Swarm-location.png"),scale:"css"});
  await page.getByRole("button", {name:"Back to Sinnoh",exact:true}).click();
  await expect(page.getByRole("button",{name:/Open Route 210 North, where Pachirisu/})).toBeVisible();
  await page.getByRole("button",{name:/Open Route 210 North, where Pachirisu/}).click();
  await expect(route).toContainText("Pachirisu swarm");
});

async function openRoute201(page) {
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
  await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name:"Sinnoh",exact:true})}).click();
  await page.getByRole("searchbox",{name:"Find a location"}).fill("Route 201");
  await page.getByRole("button",{name:"Open Route 201",exact:true}).first().click();
  const tip = page.getByRole("dialog", { name: "Trainer battles" });
  if (await tip.isVisible()) await tip.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("heading",{name:"Route 201",exact:true})).toBeVisible();
}

test("Winter Festival has compact themed route art and a local end countdown", async ({page}) => {
  await openHome(page,"2026-12-18T20:54:00-06:00");
  await expect(panel(page).getByRole("heading",{name:/World Events/})).toBeVisible();
  await openRoute201(page);
  const route = page.getByRole("region",{name:"Events at this location"});
  const banner = route.getByRole("article").filter({has:page.getByRole("heading",{name:"Winter Festival"})});
  await expect(banner).toBeVisible();
  await expect(route).not.toContainText(/World Events|Live here|Seasonal · land/);
  await expect(banner.locator("time")).toHaveText("Ends in 15 days 3 hours");
  await expect(banner.locator("time")).toHaveAttribute("datetime","2027-01-03T06:00:00.000Z");
  await banner.locator(".world-event-winter-art > img").evaluate(img => img.decode());
  await banner.locator("svg.sprite image").evaluate(image => { const sprite = new Image(); sprite.src = image.getAttribute("href"); return sprite.decode(); });
  await shot(page,"Winter-Festival-Route-201");
  await page.setViewportSize({width:320,height:568});
  await expect(banner).toBeVisible();
  expect(await banner.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test("Winter Festival ticks down through the last hour and leaves the route at local midnight", async ({page}) => {
  await openHome(page,"2027-01-02T22:59:30-06:00",true,false,true);
  await openRoute201(page);
  const banner = page.locator('[data-event="winter"]');
  await expect(banner.locator("time")).toHaveText("Ends in 1 hour");
  await page.clock.fastForward(35_000);
  await expect(banner.locator("time")).toHaveText("Ends in less than 1 hour");
  await page.clock.fastForward(3_620_000);
  await expect(banner).toHaveCount(0);
});

test("the cap notice stays compact without naming affected Pokémon", async ({page}) => {
  await openHome(page,"2026-12-18T20:54:00-06:00");
  await openRoute201(page);
  const cap = page.locator(".route-level-cap");
  await expect(cap).toContainText("Level cap");
  await expect(cap).toContainText(/Lv\. \d+/);
  await expect(cap).toContainText("earn no EXP");
  await expect(cap).not.toContainText(/Dragonite|Mewtwo|Lugia/);
  await shot(page,"Route-201-Level-Cap");
  await page.setViewportSize({width:320,height:568});
  await expect(cap).toBeVisible();
  expect(await cap.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
});
