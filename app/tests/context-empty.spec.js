import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";

async function open(page, edit = () => {}) {
  page.setDefaultTimeout(7000);
  const data = JSON.parse(setup().store.getItem("rivals.guest.v1"));
  Object.assign(data.player, {
    regionChampions: [], regionsOpen: [], currentRegion: "kanto", badges: [],
    items: { potion: 2 },
  });
  data.player.trainerBattles.rival.done = [];

  edit(data.player);
  await page.clock.setFixedTime(new Date("2026-12-08T16:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", (request) => request.abort());
  await page.addInitScript(d => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "items", "explore"]));
    // Intentionally stale for a Bag search of a battle item.
    localStorage.setItem(`rivals.martPreferences.v1:guest:${d.player.trainerId || d.player.name}`, '{"category":"held"}');
  }, data);
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();
  return nav;
}

test("Bag empty search clears in place and carries the term to Pokémart without buying", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Search items", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search Bag items" });
  await search.fill("Thunder Stone");
  await expect(page.getByText("No Thunder Stone in your Bag")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator(".context-empty")).toHaveCount(0);
  await search.fill("Antidote");
  const before = await page.evaluate(() => localStorage.getItem("rivals.guest.v1"));
  await page.getByRole("button", { name: "Search Pokémart" }).click();
  await expect(page.getByRole("searchbox", { name: "Filter items" })).toHaveValue("Antidote");
  await expect(page.getByRole("list", { name: "Shop search results" }).getByRole("button", { name: /Buy Antidote/ })).toBeVisible();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  const saved = JSON.parse(before).player;
  expect(after.items).toEqual(saved.items);
  expect(after.money).toBe(saved.money);
});

test("Collection resets an empty filter without altering Pokémon", async ({ page }) => {
  const nav = await open(page);
  await nav.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await page.getByRole("button", { name: "Favorites only" }).click();
  await expect(page.getByText("No Pokémon match your filters")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.getByRole("button", { name: "Favorites only" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("No Pokémon match your filters")).toHaveCount(0);
});

test("Expedition search distinguishes locked results from no matches", async ({ page }) => {
  const nav = await open(page);
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ has: page.getByRole("heading", { name: "Kanto", exact: true }) }).click();
  const input = page.getByRole("searchbox", { name: "Find a location" });
  await input.fill("an unknown place");
  await expect(page.getByText("No matching locations", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(input).toHaveValue("");
  await input.fill("Mt. Moon");
  await expect(page.getByText("Matching locations are locked", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show locked locations", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open Mt. Moon", exact: true })).toBeVisible();
});
