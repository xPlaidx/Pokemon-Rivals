import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {changelog} from "../src/changelog.js";
async function open(page,when="2026-12-25T16:00:00Z"){
 const {store}=setup(); const data=JSON.parse(store.getItem(GUEST_KEY));data.player.money=450000;data.player.regionsOpen=["johto","hoenn"];data.player.regionChampions=[];data.player.trainerBattles.rival.done=[];data.player.badges=[];
 await page.clock.setFixedTime(new Date(when));
 await page.emulateMedia({colorScheme:"dark"});
 await page.route("**/api/**",route=>route.abort());
 await page.addInitScript(({data,key,version})=>{localStorage.setItem("rivals.mode","guest");if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.whats-changed.v1",version);localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["items","journal","research","pokemon","quests"]));}, {data,key:GUEST_KEY,version:changelog[0].version});
 await page.goto("/");await expect(page.locator("dialog.opening-animation")).not.toBeVisible();
}
test("real Home shows festive present, Later returns to themed Home, claim once",async({page})=>{
 await open(page);
 const d=page.getByRole("dialog",{name:"Delibird Special Delivery"});
 await expect(d).toBeVisible();await expect.poll(()=>d.locator(".christmas-meme img").evaluate(img=>img.complete&&img.naturalWidth===517&&img.naturalHeight===674)).toBe(true);await expect(d).toContainText("100,000");await expect(d).toContainText("Master Training Candy");await expect(d).not.toContainText("ticket");
 await expect(d).not.toContainText("From one Trainer");await expect(d.locator('img[src*="delibird"]')).toHaveCount(0);await expect(d.locator(".christmas-heading")).toHaveCSS("text-align","center");await expect(d).toContainText("Guaranteed Shiny Rare Egg");await expect(d.locator(".christmas-egg img")).toHaveAttribute("src",/tall-egg-rare.png$/);await expect(d.locator(".christmas-snow-card")).toHaveCSS("z-index","2");await expect(d.locator(".christmas-snow-card i").first()).toHaveCSS("animation-name","christmas-card-fall");
 expect(await d.evaluate(el=>el.scrollHeight<=el.clientHeight+2)).toBe(true);
 if(process.env.RIVALS_CHRISTMAS_PREVIEW){await page.waitForTimeout(500);await page.screenshot({path:process.env.RIVALS_CHRISTMAS_PREVIEW+"/Christmas present.png",animations:"allow"});}
 await d.getByRole("button",{name:"Later"}).click();await expect(d).toHaveCount(0);
 const season=page.getByRole("button",{name:"Continue",exact:true});if(await season.isVisible())await season.click();
 await expect(page.locator(".christmas-home-card")).toBeVisible();
 if(process.env.RIVALS_CHRISTMAS_PREVIEW)await page.screenshot({path:process.env.RIVALS_CHRISTMAS_PREVIEW+"/Christmas home.png",animations:"allow"});
 await page.locator(".christmas-home-card").click();await d.getByRole("button",{name:"Open present"}).click();
 await expect(d).toContainText("Gift received!");await d.getByRole("button",{name:"Done"}).click();await expect(page.locator(".christmas-home-card")).toHaveCount(0);
 await page.reload();await expect(page.locator(".christmas-season")).toBeVisible();await expect(d).toHaveCount(0);
});
test("winter effects and claims expire automatically",async({page})=>{await open(page,"2027-01-02T06:00:00Z");await expect(page.locator(".iphone-home")).toBeVisible();await expect(page.locator(".christmas-season")).toHaveCount(0);await expect(page.locator(".christmas-home-card")).toHaveCount(0)});

test("small iPhone gift remains scrollable; snow is noninteractive and static under reduced motion",async({page})=>{await page.setViewportSize({width:320,height:568});await page.emulateMedia({reducedMotion:"reduce"});await open(page);const d=page.getByRole("dialog",{name:"Delibird Special Delivery"});await expect(d).toBeVisible();await expect.poll(()=>d.locator(".christmas-meme img").evaluate(img=>img.complete&&img.naturalWidth===517)).toBe(true);expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await d.getByRole("button",{name:"Open present"}).scrollIntoViewIfNeeded();await expect(d.getByRole("button",{name:"Open present"})).toBeInViewport();await expect(page.locator(".christmas-snow").first()).toHaveCSS("pointer-events","none");await expect(page.locator(".christmas-snow i").first()).toHaveCSS("animation-name","none");});

test("Monday after midnight Central removes app-wide winter effects but gift is still claimable",async({page})=>{await open(page,"2026-12-28T06:00:00Z");const d=page.getByRole("dialog",{name:"Delibird Special Delivery"});await expect(d).toBeVisible();await expect(page.locator(".christmas-season")).toHaveCount(0);await expect(page.locator(".christmas-snow:not(.christmas-snow-card)")).toHaveCount(0);await d.getByRole("button",{name:"Open present"}).click();await expect(d).toContainText("Gift received!")});
