import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";
import { rodQuestFor } from "../shared/area-quests.js";

for (const [region, name, location, count, champion, noRod] of [
  ["Kanto", "Safari Zone", "safari-zone", 4],
  ["Johto", "Safari Zone", "johto-safari-zone", 4],
  ["Hoenn", "Safari Zone", "hoenn-safari-zone", 4],
  ["Hoenn", "Safari Zone", "hoenn-safari-zone", 6, true],
  ["Hoenn", "Safari Zone", "hoenn-safari-zone", 4, false, true],
  ["Sinnoh", "Great Marsh", "sinnoh-great-marsh", 6],
]) test(`${region} uses the Safari interface and regional run${champion ? " after Champion" : noRod ? " without a rod" : ""}`, async ({ page }) => {
  page.setDefaultTimeout(8000);
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  p.regionsOpen = ["johto", "hoenn", "sinnoh"];
  p.regionChampions = champion ? ["hoenn"] : [];
  p.currentRegion = region.toLowerCase();
  p.trainerBattles.rival.done = ["champion"];
  p.badges = ["boulder", "cascade", "thunder", "rainbow", ...regionBadges(region.toLowerCase()).slice(0, 5).map(b => b.id)];
  p.tickets = 9;
  p.areaQuests ??= { claimed: {} };
  p.areaQuests.claimed ??= {};
  if (!noRod) p.areaQuests.claimed[rodQuestFor("super-rod", region.toLowerCase()).id] = true;
  else delete p.areaQuests.claimed[rodQuestFor("super-rod", region.toLowerCase()).id];
  await page.addInitScript(d => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.5.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["safari", "pokemon", "trainers", "gym"]));
    localStorage.setItem(`rivals.finale.v1:${d.player.trainerId}:${d.player.grandChampionAt || 0}`, "1");
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  const celebration = page.locator(".grand-champion-backdrop");
  if (await celebration.isVisible()) await celebration.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: region }).click();
  await page.getByRole("searchbox", { name: "Find a location" }).fill(name);
  await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
  await page.getByRole("button", { name: /Start a run/ }).click();
  await expect(page.locator(".safari-plan")).toBeVisible();
  await expect(page.locator(".safari-areas button")).toHaveCount(count);
  if (region === "Johto") await expect(page.locator(".safari-time")).toHaveAttribute("title", /time of day/);
  await expect(page.getByRole("status", { name: "Safari run" })).toContainText("23");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player.safari.location)).toBe(location);
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.locator(".safari-plan").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  if (region === "Hoenn") {
    await page.getByRole("button", { name: "Southwest", exact: true }).click();
    if (noRod) {
      await expect(page.getByRole("button", { name: "Super Rod", exact: true })).toHaveCount(0);
      return;
    }
    await page.getByRole("button", { name: "Super Rod", exact: true }).click();
    await page.getByRole("button", { name: "South", exact: true }).click();
    await expect(page.getByRole("button", { name: "Super Rod", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Grass", exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  if (region === "Kanto") {
    await expect(page.getByRole("button", { name: "Super Rod", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Super Rod", exact: true }).click();
    await expect(page.getByRole("button", { name: "Cast the Super Rod", exact: false })).toBeVisible();
  }
});
