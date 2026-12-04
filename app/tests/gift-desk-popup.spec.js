import { test, expect } from "@playwright/test";
import { giftArt } from "../server/test-support/gift-art.js";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("a signed-in player sees the actual gift card, then dismisses it durably", async ({ page }) => {
  const { store } = setup();
  const p = JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p, { name:"Rival", currentRegion:"kanto", regionChampions:[], regionsOpen:[], encounter:null });
  p.trainerBattles.rival.done = [];
  p.giftDeskReceipts = { preview: {
    id:"preview", title:"You've been given a gift", message:"Thanks for being part of Rivals. Here’s a little surprise for your next adventure!",
    gift:{kind:"shiny-egg", name:"Guaranteed Shiny Egg", amount:1}, seen:false,
  }};
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token","preview-token");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.palette","canopy");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","journal","research","friends"]));
  });
  await page.route("**/api/**", async route => {
    const pathname = new URL(route.request().url()).pathname;
    if(pathname.endsWith("/gift-desk/seen")) {
      expect(route.request().postDataJSON()).toEqual({id:"preview"});
      p.giftDeskReceipts.preview.seen = true;
      return route.fulfill({json:p});
    }
    const responses = { me:p, battle:null, rooms:[], friends:[], alerts:{requests:[],outgoing:[],challenges:[],friends:[]} };
    const endpoint = pathname.split("/").at(-1);
    return route.fulfill({json: Object.hasOwn(responses, endpoint) ? responses[endpoint] : []});
  });
  await page.goto("/");
  const card = page.getByRole("dialog", {name:"You've been given a gift"});
  await expect(card).toBeVisible();
  await expect(card.getByText("Guaranteed Shiny Egg")).toBeVisible();
  await expect(card.getByText("It will hatch shiny.")).toBeVisible();
  await expect.poll(() => card.locator("img").evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  if (process.env.RIVALS_GIFT_PREVIEW_PNG) {
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.screenshot({path:process.env.RIVALS_GIFT_PREVIEW_PNG,animations:"disabled"});
  }
  await card.getByRole("button",{name:"Got it"}).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(card).toHaveCount(0);
});

test("foreground gift hints use the existing alerts check and open the popup without relaunching", async ({ page }) => {
  const { store } = setup();
  const p = JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p, { name:"Rival", currentRegion:"kanto", regionChampions:[], regionsOpen:[], encounter:null });
  p.trainerBattles.rival.done = [];
  const receipt = { id:"foreground", title:"Surprise gift", message:"A gift arrived while you were playing.",
    gift:{kind:"money", amount:1, name:"Pokédollar"}, hasImage:true, seen:false };
  const image = giftArt();
  let sent = false, meReads = 0, alerts = 0, imageReads = 0;
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>{
    localStorage.setItem("rivals.token","test-account-token");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","friends"]));
  });
  await page.route("**/api/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if(pathname.endsWith("/gift-desk/image/foreground")){
      imageReads++;
      expect(route.request().headers().authorization).toBe("Bearer test-account-token");
      return route.fulfill({json:image});
    }
    const path = pathname.split("/").at(-1);
    if(path==="me"){
      meReads++;
      return route.fulfill({json:sent?{...p,giftDeskReceipts:{foreground:receipt}}:p});
    }
    if(path==="alerts"){
      alerts++;
      return route.fulfill({json:{requests:[],outgoing:[],challenges:[],friends:[],giftPending:sent?"foreground":null}});
    }
    const data={battle:null,rooms:[],friends:[]};
    return route.fulfill({json:Object.hasOwn(data,path)?data[path]:[]});
  });
  await page.goto("/");
  await expect.poll(()=>alerts).toBeGreaterThan(0);
  await expect(page.getByRole("dialog",{name:"Surprise gift"})).toHaveCount(0);
  expect(meReads).toBe(1);
  expect(imageReads).toBe(0);
  sent=true;
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("rivals:gift-hint"));
    window.dispatchEvent(new CustomEvent("rivals:gift-hint"));
  });
  const popup=page.getByRole("dialog",{name:"Surprise gift"});
  await expect(popup).toBeVisible();
  await expect(popup.getByText("Added to your wallet.")).toBeVisible();
  expect(meReads).toBe(2);
  const art = popup.getByRole("img", {name:image.alt});
  await expect(art).toBeVisible();
  await expect.poll(() => art.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(imageReads).toBe(1);
  if (process.env.RIVALS_GIFT_ART_PREVIEW) {
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.screenshot({path:process.env.RIVALS_GIFT_ART_PREVIEW,animations:"disabled"});
  }
});
