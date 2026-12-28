import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";


// These flows are unrelated to seasonal announcements.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
});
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

test("Bag Buy lines up with the count and opens a modal without spending or leaving the Bag", async ({ page }) => {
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
  const shop = page.getByRole("dialog", { name: "Ultra Ball" });
  await expect(shop).toBeVisible();
  await expect(shop.getByRole("tab", { name: "Buy" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".items-bag")).toHaveCount(1);
  expect(await balance(page)).toEqual(before);
  await shop.getByRole("button", { name: "Increase Ultra Ball quantity" }).click();
  await shop.getByRole("button", { name: /^Buy 2 now/ }).click();
  await expect.poll(() => balance(page)).toEqual({ money: before.money - 1800, ultra: before.ultra + 2 });
  await shop.getByRole("button", { name: "Close Buy / Sell" }).click();
  await expect(shop).toHaveCount(0);
  await expect(buy).toBeFocused();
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
  const shop = page.getByRole("dialog", { name: "Ultra Ball" });
  await expect(shop.getByRole("tab", { name: "Sell" })).toHaveAttribute("aria-selected", "true");
  await shop.getByRole("tab", { name: "Buy" }).click();
  await expect(shop.getByRole("button", { name: "Buy 1 now" })).toBeDisabled();
  await shop.getByRole("tab", { name: "Sell" }).click();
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

test("Buy and Sell tabs give Max independent limits and reset quantity on switch", async ({ page }) => {
  await openBag(page, true, { oranberry: 4 });
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="oranberry"]');
  await row.getByRole("button", { name: /^Oran Berry/ }).click();
  await expect(row.getByRole("button", { name: "Find Pokémon" })).toBeVisible();
  await row.getByRole("button", { name: "Buy / Sell Oran Berry in Pokémart" }).click();
  const shop = page.getByRole("dialog", { name: "Oran Berry" });
  const before = (await balance(page)).money;
  const buy = shop.getByRole("tab", { name: "Buy" });
  const sell = shop.getByRole("tab", { name: "Sell" });
  const max = shop.getByRole("button", { name: "Max", exact: true });
  await max.click();
  await expect(shop.getByRole("button", { name: "Buy 50 now, ₽5,000" })).toBeEnabled();
  await buy.focus();
  await buy.press("ArrowRight");
  await expect(sell).toBeFocused();
  await expect(sell).toHaveAttribute("aria-selected", "true");
  await expect(shop.getByRole("button", { name: "Sell 1 now, ₽20" })).toBeEnabled();
  await max.click();
  await expect(shop.getByRole("button", { name: "Sell 4 now, ₽80" })).toBeEnabled();
  expect((await balance(page)).money).toBe(before);
  await page.setViewportSize({ width: 740, height: 320 });
  const sellNow = shop.getByRole("button", { name: "Sell 4 now, ₽80" });
  await expect(sellNow).toBeInViewport({ ratio: 1 });
  if (process.env.RIVALS_TRADE_PREVIEW_PATH) await page.screenshot({ path: process.env.RIVALS_TRADE_PREVIEW_PATH });
  await sellNow.click();
  await expect.poll(async () => (await balance(page)).money).toBe(before + 80);
  await buy.click();
  await expect(shop.getByRole("button", { name: "Buy 1 now, ₽100" })).toBeEnabled();
  await shop.getByRole("button", { name: "Increase Oran Berry quantity" }).click();
  await shop.getByRole("button", { name: "Buy 2 now, ₽200" }).click();
  await expect.poll(async () => (await balance(page)).money).toBe(before + 80 - 200);
  await page.keyboard.press("Escape");
  await expect(shop).toHaveCount(0);
  await expect(row).toHaveAttribute("data-expanded", "true");
  await expect(row.locator(".compact-item-meta")).toHaveText("×2");
});

test("Buy / Sell opens on Cancel, and keyboard or button dismissal never spends", async ({ page }) => {
  await openBag(page, true);
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="ultra"]');
  await row.getByRole("button", { name: /^Ultra Ball/ }).click();
  const open = row.getByRole("button", { name: "Buy / Sell Ultra Ball in Pokémart" });
  const before = await balance(page);
  const shop = page.getByRole("dialog", { name: "Ultra Ball" });
  for (const dismiss of [
    () => page.keyboard.press("Enter"),
    () => page.keyboard.press("Escape"),
    () => shop.getByRole("button", { name: "Cancel", exact: true }).click(),
  ]) {
    await open.click();
    await expect(shop.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
    await expect(shop.getByRole("button", { name: "Buy 1 now, ₽900" })).toBeEnabled();
    await dismiss();
    await expect(shop).toHaveCount(0);
    expect(await balance(page)).toEqual(before);
  }
  await open.click();
  await shop.getByRole("button", { name: "Buy 1 now, ₽900" }).click();
  await expect(shop.getByRole("button", { name: "Done", exact: true })).toBeEnabled();
  await shop.getByRole("button", { name: "Done", exact: true }).click();
  expect(await balance(page)).toEqual({ money: before.money - 900, ultra: before.ultra + 1 });
});
