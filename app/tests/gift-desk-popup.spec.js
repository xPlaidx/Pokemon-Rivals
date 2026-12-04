import { test, expect } from "@playwright/test";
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
