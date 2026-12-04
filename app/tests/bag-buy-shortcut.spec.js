import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";

async function openBag(page, stocked, items = {}) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    ultra: 5,
    currentRegion: "kanto", regionsOpen: [], regionChampions: [],

    money: 5000,
    oak: { projects: { ultra: stocked ? 1000 : 0, orchard: 1500, supplies: 600 }, bonuses: { ultra: true }, trades: {} },
    pokedex: { seen: Object.keys(catalog.pokemon), caught: Object.keys(catalog.pokemon) },
  });
  Object.assign(data.player.items, items);
  data.player.trainerBattles.rival.done = [];
  page.setDefaultTimeout(8000);

  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.motion", "reduced");
  }, { data, key: GUEST_KEY });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
}

const balance = page => page.evaluate(key => {
  const { player: { money, ultra } } = JSON.parse(localStorage.getItem(key));
  return { money, ultra };
}, GUEST_KEY);

test("Bag Buy lines up with the count and opens only that Pokémart listing without spending", async ({ page }) => {
  await openBag(page, true);
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
  const category = page.getByRole("combobox", { name: "Item category" });
  await category.selectOption("held");
  await page.getByRole("tab", { name: /^Bag/ }).click();
  await page.getByRole("combobox", { name: "Sort by" }).selectOption("name");
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="ultra"]');
  await row.getByRole("button", { name: /^Ultra Ball/ }).click();
  const buy = row.getByRole("button", { name: "Buy / Sell Ultra Ball in Pokémart" });
  const [button, count] = await Promise.all([buy.boundingBox(), row.locator(".compact-item-meta").boundingBox()]);
  expect(Math.abs(button.x + button.width - count.x - count.width)).toBeLessThanOrEqual(1);
  expect(button.y).toBeGreaterThan(count.y + count.height - 1);
  const before = await balance(page);
  await buy.click();
  const shop = page.locator(".mart-focused");
  await expect(shop.getByRole("heading", { name: "Pokémart", exact: true })).toBeVisible();
  await expect(shop.locator("li.mart-card")).toHaveCount(1);
  await expect(shop.locator("li.mart-card")).toHaveAttribute("data-item-id", "ultra");
  expect(await balance(page)).toEqual(before);
  await shop.getByRole("button", { name: "Increase Ultra Ball quantity" }).click();
  await shop.getByRole("button", { name: /^Buy 2 now/ }).click();
  await expect.poll(() => balance(page)).toEqual({ money: before.money - 1800, ultra: before.ultra + 2 });
  await shop.getByRole("button", { name: "Back to Bag" }).click();
  await expect(page.getByRole("combobox", { name: "Sort by" })).toHaveValue("name");
  await expect(row).toHaveAttribute("data-expanded", "true");
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
  await expect(category).toHaveValue("held");
});

test("the same listing can sell owned items even when Pokémart does not stock them", async ({ page }) => {
  await openBag(page, false);
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="ultra"]');
  await row.getByRole("button", { name: /^Ultra Ball/ }).click();
  const before = await balance(page);
  await row.getByRole("button", { name: "Buy / Sell Ultra Ball in Pokémart" }).click();
  const shop = page.locator(".mart-focused");
  await expect(shop.getByRole("button", { name: "Buy 1 now" })).toBeDisabled();
  await expect(shop.getByRole("button", { name: /^Sell 1 now/ })).toBeEnabled();
  expect(await balance(page)).toEqual(before);
  await shop.getByRole("button", { name: "Increase Ultra Ball quantity" }).click();
  await shop.getByRole("button", { name: /^Sell 2 now/ }).click();
  await expect.poll(() => balance(page)).toEqual({ money: before.money + 900, ultra: before.ultra - 2 });
  await shop.getByRole("button", { name: "Max", exact: true }).click();
  await shop.getByRole("button", { name: /^Sell 3 now/ }).click();
  await expect.poll(() => balance(page)).toEqual({ money: before.money + 2250, ultra: 0 });
  await expect(shop.getByText("None left to sell.")).toBeVisible();
});

test("Oran Berry Buy and Sell share the same quantity below the picker", async ({ page }) => {
  await openBag(page, true, { oranberry: 4 });
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="oranberry"]');
  await row.getByRole("button", { name: /^Oran Berry/ }).click();
  await expect(row.getByRole("button", { name: "Find Pokémon" })).toBeVisible();
  await row.getByRole("button", { name: "Buy / Sell Oran Berry in Pokémart" }).click();
  const shop = page.locator(".mart-focused");
  const before = (await balance(page)).money;
  const increase = shop.getByRole("button", { name: "Increase Oran Berry quantity" });
  await increase.click();
  const buy = shop.getByRole("button", { name: "Buy 2 now, ₽200" });
  const sell = shop.getByRole("button", { name: "Sell 2 now, ₽40" });
  await expect(buy).toBeEnabled();
  await expect(sell).toBeEnabled();
  const [buyBox, sellBox, picker] = await Promise.all([buy.boundingBox(), sell.boundingBox(), increase.boundingBox()]);
  expect(buyBox.x + buyBox.width).toBeLessThanOrEqual(sellBox.x);
  expect(Math.abs(buyBox.y - sellBox.y)).toBeLessThanOrEqual(1);
  expect(picker.y + picker.height).toBeLessThanOrEqual(buyBox.y);
  if (process.env.RIVALS_TRADE_PREVIEW_PATH) await page.screenshot({ path: process.env.RIVALS_TRADE_PREVIEW_PATH });
  await sell.click();
  await expect.poll(async () => (await balance(page)).money).toBe(before + 40);
  await increase.click();
  await increase.click();
  await expect(shop.getByRole("button", { name: /^Sell 3 now/ })).toBeDisabled();
  await shop.getByRole("button", { name: "Buy 3 now, ₽300" }).click();
  await expect.poll(async () => (await balance(page)).money).toBe(before + 40 - 300);
  await shop.getByRole("button", { name: "Back to Bag" }).click();
  await expect(row).toHaveAttribute("data-expanded", "true");
  await expect(row.locator(".compact-item-meta")).toHaveText("×5");
});
