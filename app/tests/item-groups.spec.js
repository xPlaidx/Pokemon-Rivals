import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { PROJECTS } from "../shared/items.js";

for (const preview of [true, false]) {
  test(`limited purchases and collapsible Bag and Mart type groups (${preview ? "compact" : "classic"})`, async ({ page }) => {
    page.setDefaultTimeout(8000);
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player;
    Object.assign(p, { balls: 10, tickets: 0, money: 10000, currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
    p.items = { ...p.items, potion: 2, oranberry: 3, centervoucher: 0 };
    p.pokedex = { seen: Object.keys(catalog.pokemon), caught: Object.keys(catalog.pokemon) };
    p.oak = { projects: Object.fromEntries(PROJECTS.filter(g => g.id !== "logistics").map(g => [g.id, g.cost])), bonuses: {}, trades: {} };
    p.trainerBattles.rival.done = [];
    await page.setViewportSize({ width: preview ? 320 : 393, height: 852 });
    await page.route("**/api/**", r => r.abort());
    await page.addInitScript(({ key, data, preview }) => {
      if (sessionStorage.getItem("groups-seeded")) return;
      sessionStorage.setItem("groups-seeded", "1");
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.motion", "reduced");
    }, { key: GUEST_KEY, data, preview });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
    const bag = page.locator(".items-bag");
    await expect(bag.getByRole("combobox", { name: "Show", exact: true }).locator("option:checked")).toHaveText("All Items");
    const bagHealing = bag.getByRole("button", { name: "Healing", exact: true });
    const bagPotion = bag.locator('section[data-item-id="potion"]');
    await expect(bagHealing).toHaveAttribute("aria-expanded", "true");
    await bagHealing.click();
    await expect(bagHealing).toHaveAttribute("aria-expanded", "false");
    await expect(bagPotion).toBeHidden();
    await expect(bag.locator('section[data-item-id="basic"]')).toBeVisible();
    await bag.getByRole("button", { name: "Search items", exact: true }).click();
    await bag.getByRole("searchbox").fill("potion");
    await expect(bagPotion).toBeVisible();
    await bag.getByRole("button", { name: "Close item search", exact: true }).click();
    await expect(bagPotion).toBeHidden();
    await bagHealing.click();
    await expect(bagPotion).toBeVisible();
    await bag.getByRole("combobox", { name: "Sort by" }).selectOption("name");
    await expect(bagHealing).toHaveCount(0);
    await expect(bagPotion).toBeVisible();

    await page.getByRole("tab", { name: /^Pokémart/ }).click();
    const mart = page.locator(".poke-mart");
    const category = mart.getByRole("combobox", { name: "Item category" });
    const sort = mart.getByRole("combobox", { name: "Sort items" });
    await expect(category.locator("option:checked")).toHaveText("All Items");
    await expect(mart.locator(".mart-list").first().locator(":scope > li").first()).toHaveText("Limited purchases");
    const ticket = mart.locator('li.mart-card[data-item-id="ticket"]');
    await expect(ticket).toHaveAttribute("data-item-group", "special");
    const voucher = mart.locator('li.mart-card[data-item-id="centervoucher"]');
    await expect(voucher).toHaveAttribute("data-item-group", "special");
    await expect(mart.locator('li.mart-card[data-item-id="potion"]')).toHaveAttribute("data-item-group", "rest");
    await sort.selectOption("type");
    const balls = mart.getByRole("button", { name: "Poké Balls", exact: true });
    const ball = mart.locator('li.mart-card[data-item-id="basic"]');
    await expect(balls).toHaveAttribute("aria-expanded", "true");
    await balls.click();
    await expect(balls).toHaveAttribute("aria-expanded", "false");
    await expect(ball).toBeHidden();
    await expect(ticket).toBeVisible();
    await category.selectOption("balls");
    await expect(balls).toHaveCount(0);
    await expect(ball).toBeVisible();
    await category.selectOption("all");
    await expect(ball).toBeHidden();
    if (preview) {
      await voucher.getByRole("button", { name: /^Select .*Center Voucher/ }).click();
      await expect(voucher.getByText(/1\/day/)).toBeVisible();
      await voucher.getByRole("button", { name: /Buy 1 now/ }).click();
      await expect(voucher.getByText(/0 left/)).toBeVisible();
      await expect(voucher).toHaveAttribute("data-item-group", "special");
    } else {
      await expect(voucher.getByRole("button", { name: /^Buy .*Center Voucher/ })).toBeEnabled();
    }
    await page.getByRole("tab", { name: /^Bag/ }).click();
    await page.getByRole("tab", { name: /^Pokémart/ }).click();
    await expect(sort).toHaveValue("type");
    await expect(balls).toBeVisible();
  });
}
