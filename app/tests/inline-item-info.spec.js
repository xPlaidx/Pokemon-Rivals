import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const preview of [true, false]) {
  test(`item descriptions open a popup only in classic mode (preview=${preview})`, async ({ page }) => {
    const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
    data.player.trainerBattles.rival.done = [];
    data.player.items.potion = 2;
    await page.addInitScript(({ key, data, preview }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    }, { key: GUEST_KEY, data, preview });
    await page.route("**/api/**", route => route.abort());
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
    const info = page.locator(".item-info");
    if (preview) {
      const bag = page.locator(".items-bag .compact-item-entry[data-item-id=potion]");
      await bag.getByRole("button", { name: /^Potion/ }).click();
      await bag.locator(".item-description").click();
      await expect(info).toHaveCount(0);
      await expect(bag.getByRole("button", { name: "Find Pokémon" })).toBeVisible();
      await expect(bag.locator(".compact-item-summary")).toHaveAttribute("aria-expanded", "true");
    } else {
      await page.locator(".items-bag .inventory-item[data-item-id=potion] p").click();
      await expect(info.getByRole("heading", { name: "Potion", exact: true })).toBeVisible();
      await info.getByRole("button", { name: /^(Close|Done)$/ }).click();
    }
    await page.getByRole("tab", { name: /^Pokémart/ }).click();
    const mart = page.locator(".poke-mart li.mart-card[data-item-id=potion]");
    if (preview) {
      await mart.getByRole("button", { name: "Select Potion" }).click();
      await mart.locator(".compact-item-detail > p").first().click();
      await expect(info).toHaveCount(0);
      await expect(mart.getByRole("button", { name: /Buy 1 now/ })).toBeEnabled();
    } else {
      await mart.locator(".mart-row-text strong").click();
      await expect(info.getByRole("heading", { name: "Potion", exact: true })).toBeVisible();
    }
  });
}
