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
    if (!sessionStorage.getItem("mart-preview-seeded")) {
      sessionStorage.setItem("mart-preview-seeded", "yes");
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.motion", "reduced");
      localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
    }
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

test("preview Mart fits a short keyboard and buys exact quantities inline without a basket", async ({ page }) => {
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
  await mart.getByRole("button", { name: "Close item search", exact: true }).click();
  const ball = mart.locator('li[data-item-id="basic"]');
  const selectBall = ball.getByRole("button", { name: "Select Poké Ball", exact: true });
  const row = await selectBall.boundingBox();
  expect(row.height).toBeGreaterThanOrEqual(44);
  expect(row.height).toBeLessThanOrEqual(56);
  expect(row.width).toBeGreaterThan(250);
  await expect(selectBall.locator(".compact-item-meta")).toHaveText("₽200");
  await expect(selectBall.locator(".compact-item-caption")).toHaveText("×10 owned");
  await expect(ball.getByRole("group", { name: "Poké Ball quantity" })).toHaveCount(0);
  await selectBall.click();
  await ball.getByRole("button", { name: "Increase Poké Ball quantity" }).click();
  const buy = ball.getByRole("button", { name: /^Buy 2 now/ });
  await expect(buy.locator("span")).toHaveText("₽400");
  const stepper = ball.getByRole("group", { name: "Poké Ball quantity" });
  const plus = stepper.getByRole("button", { name: "Increase Poké Ball quantity" });
  const minus = stepper.getByRole("button", { name: "Decrease Poké Ball quantity" });
  const max = ball.getByRole("button", { name: "Max", exact: true });
  const buttons = await ball.locator(".mart-preview-quantity").boundingBox();
  const plusBox = await plus.boundingBox();
  const maxBox = await max.boundingBox();
  const buyBox = await buy.boundingBox();
  const detail = await ball.locator(".compact-item-detail").boundingBox();
  expect(maxBox.x).toBeGreaterThan(plusBox.x + plusBox.width);
  expect(maxBox.y + maxBox.height / 2).toBeCloseTo(plusBox.y + plusBox.height / 2, 0);
  expect(buyBox.y).toBeGreaterThan(buttons.y + buttons.height);
  expect(buttons.x + buttons.width / 2).toBeCloseTo(detail.x + detail.width / 2, 0);
  expect(buyBox.x + buyBox.width / 2).toBeCloseTo(detail.x + detail.width / 2, 0);
  for (const button of [minus, plus]) {
    await expect(button).toHaveCSS("border-radius", "50%");
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await expect(ball.getByText("left after buying", { exact: false })).toHaveCount(0);
  await minus.click();
  await expect(ball.getByRole("button", { name: /^Buy 1 now/ })).toBeVisible();
  await max.click();
  await expect(max).toBeDisabled();
  await stepper.locator(".qty-value").click();
  await stepper.locator(".qty-input").fill("2");
  await stepper.locator(".qty-input").press("Enter");
  await expect(buy.locator("span")).toHaveText("₽400");
  await expect(mart.getByRole("button", { name: /basket|checkout/i })).toHaveCount(0);
  await buy.click();
  await expect.poll(async () => (await saved(page)).money).toBe(initial.money - 700);
  const after = await saved(page);
  expect(after.balls).toBe(initial.balls + 2);
  expect(after.items.potion).toBe(initial.items.potion + 1);

});

test("Pokémart groups compact rows, keeps purchases separate, and fits landscape", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await openMart(page, true);
  const mart = page.locator(".mart-menu-preview");
  const list = mart.locator(".compact-item-list");
  const potion = list.locator('li[data-item-id="potion"]');
  const ball = list.locator('li[data-item-id="basic"]');
  const first = list.locator(".compact-item-summary").first();
  await expect(first).toBeVisible();
  await expect(list.locator(".item-group-heading").first()).toHaveCSS("border-top-left-radius", "17px");
  const rows = await list.locator('[data-item-group="rest"] > .compact-item-summary').evaluateAll(els => els.slice(0, 4).map(el => {
    const rect = el.getBoundingClientRect();
    return { y: rect.y, height: rect.height };
  }));
  expect(rows.length).toBe(4);
  rows.forEach((row, i) => {
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(row.height).toBeLessThanOrEqual(56);
    if (i) expect(row.y - rows[i - 1].y - rows[i - 1].height).toBeLessThanOrEqual(1);
  });
  const before = await saved(page);
  const screenshot = process.env.RIVALS_MART_SCREENSHOT;
  if (screenshot) {
    await list.getByRole("button", { name: "Select Antidote" }).click();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: screenshot });
  }
  await potion.getByRole("button", { name: "Select Potion" }).click();
  await expect(potion.getByRole("region", { name: "Buy Potion" })).toBeVisible();
  await ball.getByRole("button", { name: "Select Poké Ball" }).click();
  await expect(potion.getByRole("region", { name: "Buy Potion" })).toHaveCount(0);
  expect((await saved(page)).money).toBe(before.money);
  await page.setViewportSize({ width: 852, height: 393 });
  await expect(ball.getByRole("button", { name: /^Buy 1 now/ })).toBeVisible();
  const row = await ball.getByRole("button", { name: "Close Poké Ball" }).boundingBox();
  const price = await ball.locator(".compact-item-meta").boundingBox();
  expect(price.x + price.width).toBeLessThanOrEqual(row.x + row.width);
});

test("preview Mart remembers category and sort across reopening and reload without leaving Sell on", async ({ page }) => {
  await openMart(page, true);
  const mart = page.locator(".mart-menu-preview");
  const category = mart.getByRole("combobox", { name: "Item category" });
  const sort = mart.getByRole("combobox", { name: "Sort items" });
  await category.selectOption("balls");
  await sort.selectOption("price-high");
  await mart.getByRole("button", { name: "Sell items", exact: true }).click();
  await expect(category).toBeDisabled();
  await page.getByRole("tab", { name: /^Bag/ }).click();
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
  await expect(category).toBeEnabled();
  await expect(category).toHaveValue("balls");
  await expect(sort).toHaveValue("price-high");
  await expect(mart.getByRole("button", { name: "Sell items", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
  await expect(category).toHaveValue("balls");
  await expect(sort).toHaveValue("price-high");
});

test("classic Mart still opens the purchase popup when preview is off", async ({ page }) => {
  await openMart(page, false);
  await expect(page.locator(".mart-menu-preview")).toHaveCount(0);
  await page.getByRole("button", { name: /^Buy Potion,/ }).click();
  await expect(page.getByRole("dialog", { name: /^Potion/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Basket", exact: true })).toHaveCount(0);
});
