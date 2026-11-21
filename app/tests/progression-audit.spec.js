import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";
async function seed(page, region = "kanto") {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    regionsOpen: region === "kanto" ? [] : region === "johto" ? ["johto"] : ["johto", "hoenn"],
    currentRegion: region, regionChampions: [],
    badges: region === "kanto" ? ["boulder", "cascade"] : regionBadges("kanto").map(b => b.id),
    trainer: { ...data.player.trainer, xp: 600 },
    areaQuests: { version: 1, legacyGoodRod: true, catches: [], eeveeExpedition: "earned", claimed: {} },
    trainerBattles: { trainers: {}, rival: { done: region === "kanto" ? ["rival-1", "rival-2"] : ["champion"] } },
  });
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/**", r => { calls.push(r.request().url()); return r.abort(); });
  await page.addInitScript(({ saved }) => {
    localStorage.setItem("rivals.mode", "guest"); localStorage.setItem("rivals.guest.v1", saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers", "research", "quests", "journal", "pokemon"]));
  }, { saved: JSON.stringify(data) });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const gotIt = page.getByRole("button", { name: "Got it", exact: true });
  if (await gotIt.isVisible()) await gotIt.click();
  return { errors, calls };
}
const nav = page => page.getByRole("navigation", { name: "Main navigation" });
test("Trainer ID shows locked field milestones, Celadon gift is claimable once, and ship lists standard trainers", async ({ page }) => {
  const { errors, calls } = await seed(page);
  await page.getByRole("button", { name: /^Trainer ID/ }).click();
  const id = page.getByRole("dialog", { name: "Trainer ID", exact: true });
  await expect(id.getByRole("heading", { name: "Upcoming unlocks", exact: true })).toBeVisible();
  await expect(id.getByText("Super Rod", { exact: true })).toBeVisible();
  await expect(id.getByText(/^Reach Trainer Lv\. 20 and complete the angler/)).toBeVisible();
  await expect(id.getByText("Earn the Soul Badge", { exact: true })).toBeVisible();
  await id.getByRole("heading", { name: "Upcoming unlocks", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "screenshots/progression-trainer-id.png" });
  await page.getByRole("button", { name: "Close Trainer ID", exact: true }).click();
  await nav(page).getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("searchbox", { name: "Find a location" }).fill("Celadon City");
  await page.getByRole("button", { name: "Open Celadon City", exact: true }).click();
  const gift = page.getByRole("article", { name: "Eevee’s expedition" });
  await expect(gift).toContainText("Lv. 25");
  await gift.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "screenshots/progression-eevee-gift.png" });
  await gift.getByRole("button", { name: "Claim reward", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Eevee received", exact: true })).toBeVisible();
  await expect(gift.getByRole("button", { name: "Received", exact: true })).toBeDisabled();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect(saved.party.filter(c => c.id === saved.gifts["celadon-eevee"].pokemonId)).toHaveLength(1);
  expect(saved.party.find(c => c.id === saved.gifts["celadon-eevee"].pokemonId).species).toBe("Eevee");
  // Close the standard reward popup, then inspect the independent route-trainer roster.
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Back to Kanto", exact: true }).click();
  await page.getByRole("searchbox", { name: "Find a location" }).fill("S.S. Anne");
  await page.getByRole("button", { name: "Open S.S. Anne", exact: true }).click();
  await expect(page.locator(".trainer-row")).toHaveCount(17);
  await expect(page.locator(".trainer-battles")).toContainText("Sailor Phillip");
  await page.screenshot({ path: "screenshots/progression-ss-anne.png", fullPage: true });
  for (const size of [{ width: 852, height: 393 }, { width: 393, height: 852 }]) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]); expect(calls).toEqual([]);
});
for (const region of ["johto", "hoenn"]) test(`${region} Legendary tab appears immediately with region-correct investigations`, async ({ page }) => {
  const { errors, calls } = await seed(page, region);
  await page.getByRole("button", { name: "Open the Journal", exact: true }).click();
  await page.getByRole("button", { name: /^Legendary/ }).click();
  await expect(page.getByRole("article", { name: "Raikou research", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Celebi research", exact: true })).toBeVisible();
  if (region === "johto") await expect(page.getByRole("article", { name: "Jirachi research", exact: true })).toHaveCount(0);
  else {
    await expect(page.getByRole("article", { name: "Jirachi research", exact: true })).toBeVisible();
    await expect(page.getByRole("article", { name: "Deoxys research", exact: true })).toBeVisible();
    await expect(page.getByRole("article", { name: "Jirachi research", exact: true })).toContainText("Rivals event research");
  }
  await page.getByRole("article", { name: region === "johto" ? "Raikou research" : "Jirachi research", exact: true }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `screenshots/progression-legends-${region}.png` });
  expect(errors).toEqual([]); expect(calls).toEqual([]);
});
