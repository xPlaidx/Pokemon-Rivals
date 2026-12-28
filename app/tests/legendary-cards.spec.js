import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { ensureResearch } from "../shared/research-quests.js";

async function open(page, { introSeen }) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  data.player.regionChampions = []; // skip the region celebration dialog
  ensureResearch(data.player);
  const z = data.player.quests.legends.zapdos;
  Object.assign(z, { discovered: true, firstClaimed: true, caughtCount: 1, chain: 4 });
  data.player.quests.caughtLegends = ["zapdos"];
  data.player.tickets = 5;
  await page.route("**/api/**", (r) => r.abort());
  await page.addInitScript(({ saved, introSeen }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers", "research", "quests", "journal", "pokemon", "oak-lab"]));
    if (introSeen) localStorage.setItem("rivals.legendChainIntroSeen", "1");
  }, { saved: JSON.stringify(data), introSeen });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await page.getByRole("button", { name: "Later", exact: true }).waitFor({ timeout: 3000 }).catch(() => {});
  const gotIt = page.getByRole("button", { name: "Got it", exact: true });
  if (await gotIt.isVisible()) await gotIt.click();
  await toLegendary(page);
}
async function toLegendary(page) {
  const later = page.getByRole("button", { name: "Later", exact: true });
  if (await later.isVisible().catch(() => false)) await later.click();
  await page.getByRole("button", { name: "Open the Journal", exact: true }).click();
  await page.getByRole("button", { name: /^Legendary/ }).click();
}

test("the shiny chain explainer shows once, is remembered, and can be reopened", async ({ page }) => {
  await open(page, { introSeen: false });
  const dialog = page.getByRole("dialog", { name: "How legendary shiny chains work" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("never changes it");
  await page.screenshot({ path: "screenshots/legendary-intro.png" });
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await toLegendary(page);
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "How shiny chains work" }).click();
  await expect(dialog).toBeVisible();
});

test("a caught legendary card shows only the chain and the 1 ticket rematch button", async ({ page }) => {
  await open(page, { introSeen: true });
  const card = page.getByRole("article", { name: "Zapdos research" });
  await expect(card.getByTestId("legend-chain-zapdos")).toHaveText("Shiny Chain: 4");
  await expect(card.getByRole("button", { name: "Rematch Zapdos · 1 ticket" })).toBeVisible();
  for (const gone of [/Caught/, /Only catching/, /Challenge it again/, /Shiny chain:/, /Lv\. \d+/])
    await expect(card).not.toContainText(gone);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "screenshots/legendary-cards.png" });
});

test("Zapdos research uses a short environmental reveal over the existing wild arena", async ({ page }) => {
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await open(page,{introSeen:true});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.getByRole("button",{name:"Rematch Zapdos · 1 ticket"}).click();
  const overlay=page.locator("[data-intro=legendary]");
  await expect(overlay).toContainText("Power Plant");
  const dir=process.env.RIVALS_PRESENTATION_CAPTURES;
  if(dir){
    await page.waitForTimeout(400);
    await page.screenshot({path:dir+"/Legendary-Intro.png",scale:"css"});
  }
  await expect(overlay).toHaveCount(0);
  await expect(page.locator(".move-grid button").first()).toBeEnabled({timeout:12000});
});
