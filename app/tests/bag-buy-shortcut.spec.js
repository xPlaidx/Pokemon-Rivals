import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";

async function openBag(page, stocked) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    ultra: 5,
    currentRegion: "kanto", regionsOpen: [], regionChampions: [],

    money: 5000,
    oak: { projects: { ultra: stocked ? 1000 : 0 }, bonuses: { ultra: true }, trades: {} },
    pokedex: { seen: Object.keys(catalog.pokemon), caught: Object.keys(catalog.pokemon) },
  });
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
  const buy = row.getByRole("button", { name: "Buy Ultra Ball in Pokémart" });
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

test("an owned Ultra Ball has no shortcut when it is not stocked", async ({ page }) => {
  await openBag(page, false);
  const row = page.locator('.items-bag .compact-item-entry[data-item-id="ultra"]');
  await row.getByRole("button", { name: /^Ultra Ball/ }).click();
  await expect(row.locator(".compact-item-detail")).toBeVisible();
  await expect(row.getByRole("button", { name: "Buy Ultra Ball in Pokémart" })).toHaveCount(0);
});
