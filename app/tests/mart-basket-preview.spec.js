import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function openMart(page, preview) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { money: 5000, balls: 10, badges: [], currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  data.player.items.potion = 3;
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ data, key, preview }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.motion", "reduced");
    localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
    const vv = new EventTarget();
    vv.scale = 1;
    vv.offsetTop = 0;
    vv.testHeight = undefined;
    Object.defineProperty(vv, "height", { get: () => vv.testHeight ?? innerHeight });
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  }, { data, key: GUEST_KEY, preview });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
}

const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const resizeKeyboard = (page, height) => page.evaluate(height => {
  window.visualViewport.testHeight = height;
  window.visualViewport.dispatchEvent(new Event("resize"));
}, height);

test("preview Mart fits short keyboard, buys inline, and checks out two items together", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openMart(page, true);
  const initial = await saved(page);
  const mart = page.locator(".mart-menu-preview");
  await mart.getByRole("combobox", { name: "Item category" }).selectOption("balls");
  await mart.getByRole("button", { name: "Search items", exact: true }).click();
  const search = mart.getByRole("searchbox", { name: "Filter items" });
  await search.fill("potion");
  const potion = mart.locator('li[data-item-id="potion"]');
  await expect(potion).toBeVisible();
  await resizeKeyboard(page, 260);
  await expect(page.locator("html")).toHaveAttribute("data-keyboard", "up");
  await expect(mart.locator(".items-sticky")).toBeHidden();
  await search.scrollIntoViewIfNeeded();
  for (const loc of [search, potion]) {
    const box = await loc.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(box.y + box.height).toBeLessThanOrEqual(260);
  }
  await potion.getByRole("button", { name: "Select Potion", exact: true }).click();
  await resizeKeyboard(page, null);
  await expect(mart.getByRole("dialog")).toHaveCount(0);
  await potion.getByRole("button", { name: "Buy 1 now" }).click();
  await expect.poll(async () => (await saved(page)).items.potion).toBe(initial.items.potion + 1);
  await potion.getByRole("button", { name: "Select Potion", exact: true }).click();
  await potion.getByRole("button", { name: "Add 1 to basket" }).click();
  await expect(potion.getByText("1 in basket")).toBeVisible();
  await mart.getByRole("button", { name: "Close item search", exact: true }).click();
  const ball = mart.locator('li[data-item-id="basic"]');
  await ball.getByRole("button", { name: "Select Poké Ball", exact: true }).click();
  await ball.getByRole("button", { name: "Increase Poké Ball quantity" }).click();
  await ball.getByRole("button", { name: "Add 2 to basket" }).click();
  await mart.getByRole("button", { name: "Basket · 3 items" }).click();
  await expect(mart.getByRole("heading", { name: "Basket" })).toBeVisible();
  const pending = await saved(page);
  expect(pending.money).toBe(initial.money - 300);
  expect(pending.balls).toBe(initial.balls);
  await expect(mart.getByText("₽700 total · 3 items")).toBeVisible();
  await mart.getByRole("button", { name: "Checkout · ₽700" }).click();
  await expect.poll(async () => (await saved(page)).money).toBe(initial.money - 1000);
  const after = await saved(page);
  expect(after.balls).toBe(initial.balls + 2);
  expect(after.items.potion).toBe(initial.items.potion + 2);
  await expect(mart.getByRole("button", { name: "Basket", exact: true })).toBeVisible();
});

test("classic Mart still opens the purchase popup when preview is off", async ({ page }) => {
  await openMart(page, false);
  await expect(page.locator(".mart-menu-preview")).toHaveCount(0);
  await page.getByRole("button", { name: /^Buy Potion,/ }).click();
  await expect(page.getByRole("dialog", { name: /^Potion/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Basket", exact: true })).toHaveCount(0);
});
