import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog, releaseLabel } from "../src/changelog.js";

test("grouped release notes use title-and-description cards in the update prompt and Settings", async ({ page }) => {
  page.setDefaultTimeout(8000);
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionChampions: [], regionsOpen: [] });
  data.player.trainerBattles.rival.done = [];
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(({ key, data, seen }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", seen);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "journal", "quests"]));
  }, { key: GUEST_KEY, data, seen: changelog[1].version });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  const latest = changelog[0];
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await expect(dialog.getByRole("heading", { name: releaseLabel(latest.version) })).toBeVisible();
  await expect(dialog.locator(".rn-item")).toHaveCount(latest.items.length);
  expect(await dialog.locator(".rn-item").first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Got it", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^What's New/ }).click();
  const entries = page.locator(".whats-new-entry");
  await expect(entries.first().locator(".rn-item")).toHaveCount(latest.items.length);
  const itemRelease = entries.filter({ has: page.getByRole("heading", { name: /^Version 2\.0\.31(?: Latest)?$/ }) });
  // Historic entries beyond the eight most recent are intentionally not on this page.
  if (changelog.slice(0, 8).some(e => e.version === "2.0.31")) {
    const card = itemRelease.locator(".rn-item");
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("data-tone", "shop");
    await expect(card.locator("strong")).toHaveText("Bag & Pokémart");
    await expect(card).toContainText("limited purchases");
    await expect(card).toContainText("All Items + Type");
  }
});
