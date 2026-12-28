import { test, expect } from "@playwright/test";
import { inspectPaintedIcon } from "./fixtures/measure-item-art.js";
import { setup } from "../server/test-support/hoenn-journey.js";

// Measure Bag UI in isolation from date-triggered Home announcements.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z")); });

const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
async function open(page, preview, customize = () => {}, visualStyle = null) {
  const { store } = setup();
  const save = JSON.parse(store.getItem("rivals.guest.v1"));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.items.oranberry = 3;
  save.player.party[3].nickname = "Nightwatch";
  customize(save.player);
  await page.route("**/api/**", (r) => r.abort());
  await page.addInitScript(({ save, preview, visualStyle }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem("rivals.guest.v1")) {
      localStorage.setItem("rivals.guest.v1", JSON.stringify(save));
      localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
    }
    if (visualStyle) localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ visualStyle }));
    localStorage.setItem("rivals.motion", "reduced");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  }, { save, preview, visualStyle });
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function bag(page) {
  await nav(page).getByRole("button", { name: /^Items/ }).click();
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible();
}
test("preview is opt-in, persists, and restores the original Bag when turned off", async ({ page }) => {
  await open(page, false);
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toHaveCount(0);
  const settings = async () => {
    await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    return page.getByRole("switch", { name: "New menus" });
  };
  const change = await settings();
  await expect(change).not.toBeChecked();
  await change.check();
  await page.reload();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toBeVisible();
  const undo = await settings();
  await expect(undo).toBeChecked();
  await undo.uncheck();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toHaveCount(0);
});
test("Bag and Pokémart share the compact rows and full-width tabs", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, true);
  await bag(page);
  const tabs = page.getByRole("tablist", { name: "Items" });
  const styles = [];
  for (const route of [".items-bag", ".poke-mart"]) {
    const frame = await page.locator(`${route} > .items-sticky`).boundingBox();
    const bar = await tabs.boundingBox();
    expect(Math.abs(frame.width - bar.width)).toBeLessThanOrEqual(1);
    const widths = await tabs.getByRole("tab").evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().width));
    expect(Math.abs(widths[0] - widths[1])).toBeLessThanOrEqual(1);
    const list = page.locator(`${route} .compact-item-list`);
    const summary = list.locator(".compact-item-summary").first();
    styles.push(await summary.evaluate(el => {
      const listStyle = getComputedStyle(el.closest(".compact-item-list"));
      const row = getComputedStyle(el);
      const meta = getComputedStyle(el.querySelector(".compact-item-meta"));
      const icon = getComputedStyle(el.querySelector(".compact-item-icon"));
      return [listStyle.borderRadius, listStyle.gap, row.minHeight, row.padding,
        row.backgroundColor, meta.borderRadius, icon.width, icon.height];
    }));
    // Device scaling can report 53.99998 for a 54px CSS row.
    expect(Math.round((await summary.boundingBox()).height)).toBeGreaterThanOrEqual(54);
    if (route === ".items-bag") await tabs.getByRole("tab", { name: /Pokémart/ }).click();
  }
  expect(styles[0]).toEqual(styles[1]);
  await tabs.getByRole("tab", { name: /Bag/ }).click();
  const row = page.getByRole("button", { name: /^Oran Berry/ });
  const arrow = row.locator("svg.bag-preview-chevron");
  const closed = await arrow.locator("path").getAttribute("d");
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await expect(arrow).toHaveAttribute("width", "14");
  await expect(arrow.locator("path")).not.toHaveAttribute("d", closed);
  await expect(row.locator(".compact-item-meta")).toHaveText("×3");
  await expect(page.locator(".compact-item-entry[data-item-id='oranberry'] .compact-item-detail")).toBeVisible();
  await page.locator(".bag-preview-row").filter({ hasNotText: "Oran Berry" }).first().click();
  await expect(row).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".compact-item-entry[data-expanded='true']")).toHaveCount(1);
});

test("Rare Candy puts the stepper in the Pokémon row and doesn’t repeat its description", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await open(page, true, p => {
    p.items.rarecandy = 80;
    Object.assign(p.party[0], { species: "Staryu", nickname: "Staryu", level: 20, xp: 0, moveIds: ["watergun"] });
  });
  await bag(page);
  const item = page.locator('.compact-item-entry[data-item-id="rarecandy"]');
  await item.getByRole("button", { name: /^Rare Candy/ }).click();
  const pick = async () => {
    await item.getByRole("button", { name: "Find Pokémon", exact: true }).click();
    await page.getByRole("region", { name: "Choose an item recipient" }).getByRole("button", { name: /Staryu/ }).click();
  };
  await pick();
  await item.getByRole("button", { name: /^Rare Candy quantity: 1[.]/ }).click();
  const input = item.getByRole("textbox", { name: "Rare Candy quantity" });
  await input.fill("50");
  await input.press("Enter");
  const panel = item.locator(".inventory-action");
  const recipient = panel.locator(".bag-selected-recipient");
  const label = recipient.getByText("Quantity", { exact: true });
  const stepper = recipient.getByRole("group", { name: "Rare Candy quantity", exact: true });
  const name = recipient.getByText("Staryu", { exact: true });
  await expect(item.getByText("Raises an owned Pokémon by one level. Cannot exceed level 100.", { exact: true })).toHaveCount(1);
  await expect(panel.locator(":scope > p")).toHaveText("Regional battle caps still apply.");
  const cancel = panel.getByRole("button", { name: "Cancel", exact: true });
  const use = panel.getByRole("button", { name: "Use 50 Rare Candies", exact: true });
  const rects = await Promise.all([panel, recipient, label, stepper, cancel, use, name].map(el => el.boundingBox()));
  const [frame, selected, quantity, controls, left, right, mon] = rects;
  expect(Math.abs(selected.x - frame.x)).toBeLessThan(1);
  expect(Math.abs(selected.width - frame.width)).toBeLessThan(1);
  expect(quantity.y).toBeLessThan(controls.y);
  expect(mon.height).toBeLessThan(25);
  expect(mon.x + mon.width).toBeLessThanOrEqual(controls.x);
  expect(controls.x + controls.width).toBeLessThanOrEqual(selected.x + selected.width);
  expect(controls.y + controls.height).toBeLessThanOrEqual(selected.y + selected.height);
  for (const control of await stepper.getByRole("button").all()) {
    const box = await control.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await expect(recipient.getByRole("button", { name: "Change Pokémon" })).toBeVisible();
  expect(Math.abs(left.y - right.y)).toBeLessThan(1);
  expect(Math.abs(left.height - right.height)).toBeLessThan(1);
  expect(left.height).toBeGreaterThanOrEqual(44);
  expect(right.x + right.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
  if (process.env.RIVALS_BAG_CONFIRM_PREVIEW)
    await item.screenshot({ path: process.env.RIVALS_BAG_CONFIRM_PREVIEW, animations: "disabled" });
  const count = () => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player.items.rarecandy);
  await cancel.click();
  expect(await count()).toBe(80);
  await pick();
  await item.getByRole("button", { name: "Increase Rare Candy quantity" }).click();
  await item.getByRole("button", { name: "Use 2 Rare Candies", exact: true }).click();
  await expect.poll(count).toBe(78);
});

test("Pokémon detail Bag keeps Berry quantity and Max in the selected Pokémon row", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await open(page, true, p => {
    p.items.pomegberry = 10;
    Object.assign(p.party[0], { species: "Dratini", nickname: "Long Named Dratini", level: 20, friendship: 255, evs: { hp: 217 } });
  });
  await page.locator(".home-party-sprites button").first().click();
  await page.locator(".held-item-link:not(.moves-link)").click();
  const item = page.locator('.compact-item-entry[data-item-id="pomegberry"]');
  await item.getByRole("button", { name: /^Pomeg Berry/ }).click();
  await item.getByRole("button", { name: "Use Pomeg Berry", exact: true }).click();
  const recipient = item.locator(".bag-selected-recipient");
  await expect(recipient.getByText("Long Named Dratini")).toBeVisible();
  await expect(recipient.getByRole("button", { name: "Change Pokémon" })).toHaveCount(0);
  await recipient.getByRole("button", { name: "Max", exact: true }).click();
  await expect(recipient.getByRole("group", { name: "Pomeg Berry quantity" })).toContainText("×4");
  await expect(item.getByRole("button", { name: "Use 4 Pomeg Berries", exact: true })).toBeVisible();
  await expect(item.getByText("HP: 217 → 252 EVs")).toBeVisible();
  await expect(item.locator(".inventory-action > p")).toHaveCount(1);
  const frame = await recipient.boundingBox();
  const max = await recipient.getByRole("button", { name: "Max", exact: true }).boundingBox();
  expect(max.x + max.width).toBeLessThanOrEqual(frame.x + frame.width);
});

test("Find Pokémon opens Party and Collection, and a boxed choice changes nothing until Give", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, true, (p) => { p.teamIds = p.teamIds.filter(id => id !== p.party[3].id); });
  await bag(page);
  const item = page.getByRole("button", { name: /^Oran Berry/ });
  await item.click();
  const find = page.getByRole("button", { name: "Find Pokémon", exact: true });
  const detailBox = await page.locator(".compact-item-entry[data-expanded='true'] .compact-item-detail").boundingBox();
  const findBox = await find.boundingBox();
  expect(Math.abs(findBox.x + findBox.width / 2 - detailBox.x - detailBox.width / 2)).toBeLessThan(1);
  await expect(page.getByRole("searchbox", { name: "Search Pokémon" })).toHaveCount(0);
  await find.click();
  const picker = page.getByRole("region", { name: "Choose an item recipient" });
  await expect(picker.getByRole("heading", { name: "Find Pokémon" })).toBeVisible();
  await expect(picker.getByRole("tab", { name: "Party" })).toHaveAttribute("aria-selected", "true");
  await expect(picker.getByRole("button", { name: /Nightwatch/ })).toHaveCount(0);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 45, y: 180 }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 45 + i * 25, y: 180 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await expect(picker).toHaveCount(0);
  await expect(item).toHaveAttribute("aria-expanded", "true");
  const player = () => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect((await player()).items.oranberry).toBe(3);

  await find.click();
  await picker.getByRole("tab", { name: "Collection" }).click();
  await expect(picker.getByRole("button", { name: "Next box" })).toBeVisible();
  await picker.getByRole("searchbox", { name: "Search Pokémon" }).fill("nightwatch");
  await picker.getByRole("button", { name: /^Nightwatch/ }).click();
  await expect(picker).toHaveCount(0);
  await expect(page.locator(".bag-selected-recipient")).toContainText("Nightwatch");
  expect((await player()).party.find((p) => p.nickname === "Nightwatch").heldItem).toBe("leftovers");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Change Pokémon", exact: true }).click();
  await picker.getByRole("button", { name: "Back to Bag" }).click();
  await expect(page.locator(".bag-selected-recipient")).toContainText("Nightwatch");
  await page.getByRole("button", { name: "Give item", exact: true }).click();
  await expect.poll(async () => (await player()).party.find((p) => p.nickname === "Nightwatch").heldItem).toBe("oranberry");
  expect((await player()).items.oranberry).toBe(2);
});

test("direct Use buttons share the Find Pokémon alignment without moving Buy / Sell", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await open(page, true, p => { p.items.repel = 2; p.items.escaperope = 2; });
  await bag(page);
  for (const [id, name] of [["repel", "Repel"], ["escaperope", "Escape Rope"]]) {
    const item = page.locator(`.compact-item-entry[data-item-id="${id}"]`);
    await item.locator(".compact-item-summary").click();
    const detail = item.locator(".compact-item-detail");
    const use = item.getByRole("button", { name: `Use ${name}`, exact: true });
    await expect(use).toBeVisible();
    const frame = await detail.boundingBox(), action = await use.boundingBox();
    expect(Math.abs(action.x + action.width / 2 - frame.x - frame.width / 2)).toBeLessThan(1);
    const shop = item.getByRole("button", { name: `Buy / Sell ${name} in Pokémart` });
    await expect(shop).toBeVisible();
    const shortcut = await shop.boundingBox();
    expect(frame.x + frame.width - shortcut.x - shortcut.width).toBeLessThanOrEqual(12);
    expect(shortcut.y + shortcut.height).toBeLessThanOrEqual(action.y);
  }
});

test("Potion picker disables healthy party members and applying it needs confirmation", async ({ page }) => {
  await open(page, true, (p) => {
    p.items.potion = 2;
    p.party[2].cond = { hp: 1, maxhp: 200, pp: {}, at: Date.now() };
  });
  await bag(page);
  await page.getByRole("button", { name: /^Potion/ }).click();
  await page.getByRole("button", { name: "Find Pokémon", exact: true }).click();
  const picker = page.getByRole("region", { name: "Choose an item recipient" });
  await expect(picker.getByRole("button", { name: /Mewtwo/ })).toBeDisabled();
  await picker.getByRole("button", { name: /Tyranitar/ }).click();
  const amount = () => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player.items.potion);
  expect(await amount()).toBe(2);
  await expect(page.locator(".bag-selected-recipient")).toContainText("Tyranitar");
  await page.getByRole("button", { name: "Use Potion", exact: true }).click();
  await expect.poll(amount).toBe(1);
});

test("intentional touch holds pin and unpin without opening; taps and scrolling do not pin", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    window.pinHaptics = [];
    window.webkit = { messageHandlers: { rivalsHaptic: { postMessage: strength => window.pinHaptics.push(strength) } } };
    localStorage.setItem("rivals.haptics.v1", "light");
  });
  await open(page, true);
  await bag(page);
  const item = page.getByRole("button", { name: /^Oran Berry/ });
  await item.tap();
  await expect(item).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: /^(Un)?Pin$/i })).toHaveCount(0);
  await item.tap();
  const touch = await page.context().newCDPSession(page);
  const confirmationCount = () => page.evaluate(() => window.pinHaptics.filter(s => s === "medium").length);
  const hold = async (drag = false) => {
    await item.scrollIntoViewIfNeeded();
    const b = await item.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    if (drag) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - 34 }] });
    }
    await page.waitForTimeout(760);
    if (!drag) {
      await expect(item).toHaveAttribute("data-press", "true");
      const face = item.locator("[data-press-content]");
      expect(Number(await face.evaluate(el => getComputedStyle(el).scale))).toBeLessThan(1);
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    if (!drag) await expect(item.locator("[data-press-content]")).toHaveCSS("scale", "none");
  };
  await hold(true);
  expect(await confirmationCount()).toBe(0);
  await expect(item.locator(".bag-preview-pin")).toHaveCount(0);
  await hold();
  await expect(item).toHaveAttribute("aria-expanded", "false");
  await expect(item.locator(".bag-preview-pin")).toHaveCount(1);
  await expect(page.locator(".compact-item-entry[data-item-id='oranberry']")).toHaveAttribute("data-bag-group", "pinned");
  expect(await confirmationCount()).toBe(1);
  await expect(page.getByRole("status").filter({ hasText: /^Oran Berry pinned$/ })).toBeAttached();
  await hold();
  await expect(item.locator(".bag-preview-pin")).toHaveCount(0);
  await expect(item).toHaveAttribute("aria-expanded", "false");
  expect(await confirmationCount()).toBe(2);
  await page.evaluate(() => localStorage.setItem("rivals.haptics.v1", "off"));
  await item.press("Shift+P");
  expect(await confirmationCount()).toBe(2);
  await expect(item.locator(".bag-preview-pin")).toHaveCount(1);
  await touch.detach();

  const tabs = page.getByRole("tablist", { name: "Items", exact: true });
  const shop = tabs.getByRole("tab", { name: /^Pokémart/ });
  expect((await shop.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await shop.tap();
  const select = page.getByRole("button", { name: "Select Potion", exact: true });
  expect((await select.boundingBox()).width).toBeGreaterThanOrEqual(44);
  expect((await select.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test("Recent brings newly acquired items forward and Bag remembers its pocket and sort", async ({ page }) => {
  await open(page, true);
  await bag(page);
  const sort = page.getByRole("combobox", { name: "Sort by", exact: true });
  const filter = page.getByRole("combobox", { name: "Show", exact: true });
  await sort.selectOption("recent");
  const openShop = () => page.getByRole("tab", { name: /^Pokémart/ }).click();
  const openBagTab = () => page.getByRole("tab", { name: /^Bag/ }).click();
  await openShop();
  async function buy(item, id) {
    const action = page.getByRole("button", { name: `Select ${item}`, exact: true });
    await action.click();
    await page.locator(`.mart-card[data-item-id="${id}"]`).getByRole("button", { name: "Buy 1 now" }).click();
    await expect(action).toBeVisible();
  }
  await buy("Antidote", "antidote");
  await buy("Potion", "potion");
  await openBagTab();
  await expect(sort).toHaveValue("recent");
  const names = await page.locator(".bag-preview-row .compact-item-name strong").allTextContents();
  expect(names).toContain("Antidote");
  expect(names).toContain("Potion");
  expect(names.indexOf("Potion")).toBeLessThan(names.indexOf("Antidote"));

  await filter.selectOption("Battle");
  await openShop();
  await openBagTab();
  await expect(filter).toHaveValue("Battle");
  await expect(sort).toHaveValue("recent");
  await page.reload();
  await bag(page);
  await expect(filter).toHaveValue("Battle");
  await expect(sort).toHaveValue("recent");
  await filter.selectOption("All");
  const after = await page.locator(".bag-preview-row .compact-item-name strong").allTextContents();
  expect(after.indexOf("Potion")).toBeLessThan(after.indexOf("Antidote"));
});

test("compact Bag search leaves only matching items and still opens the action inline", async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await open(page, true);
  await bag(page);
  await page.getByRole("button", { name: "Search items", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search Bag items" });
  await search.fill("orAn");
  const row = page.getByRole("button", { name: /^Oran Berry/ });
  await expect(page.locator(".bag-preview-row")).toHaveCount(1);
  await row.click();
  await expect(page.getByRole("button", { name: "Find Pokémon", exact: true })).toBeVisible();
  await search.fill("no-such-item");
  await expect(page.getByRole("button", { name: "Clear search", exact: true })).toBeVisible();
  await expect(page.locator(".bag-preview-row")).toHaveCount(0);
  await page.getByRole("button", { name: "Close item search" }).click();
  expect(await page.locator(".bag-preview-row").count()).toBeGreaterThan(1);
});

test("Bag and Pokémart item contents spring without shifting the row or flashing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await open(page, true);
  await bag(page);
  const touch = await page.context().newCDPSession(page);
  const tabs = page.getByRole("tablist", { name: "Items" });
  try {
    for (const route of [".items-bag", ".poke-mart"]) {
      const list = page.locator(`${route} .compact-item-list`);
      const row = list.locator("button.compact-item-summary").first();
      await row.scrollIntoViewIfNeeded();
      const idleColor = await row.evaluate(el => getComputedStyle(el).backgroundColor);
      const box = await row.boundingBox();
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
      await expect(row).toHaveAttribute("data-press", "true");
      await expect(row).toHaveCSS("background-color", idleColor);
      // Sample after the global spring would have had time to change the row's scale.
      const { scale, contentScale, transform, leftInset, rightInset } = await row.evaluate(async el => {
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const entry = el.parentElement.getBoundingClientRect();
        const borders = getComputedStyle(el.parentElement);
        return {
          scale: style.scale, contentScale: getComputedStyle(el.querySelector("[data-press-content]") || el).scale, transform: style.transform,
          leftInset: Math.abs(rect.left - entry.left - parseFloat(borders.borderLeftWidth)),
          rightInset: Math.abs(entry.right - rect.right - parseFloat(borders.borderRightWidth)),
        };
      });
      expect(scale).toBe("none");
      expect(Number(contentScale)).toBeLessThan(1);
      expect(transform).toBe("none");
      expect(leftInset).toBeLessThan(0.5);
      expect(rightInset).toBeLessThan(0.5);
      await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
      await expect(row).not.toHaveAttribute("data-press", "true");
      await expect(row.locator("[data-press-content]")).toHaveCSS("scale", "none");
      await expect(row).toHaveCSS("background-color", idleColor);
      await expect(row).toHaveAttribute("aria-expanded", "false");
      await row.tap();
      await expect(row).toHaveAttribute("aria-expanded", "true");
      await expect(row).toHaveCSS("background-color", idleColor);
      if (route === ".items-bag") await tabs.getByRole("tab", { name: /^Pokémart/ }).click();
    }
  } finally {
    await touch.detach();
  }
});

test("Bag toolbar aligns with Pokémart and pins have their own rounded card", async ({ page }) => {
  await open(page, true);
  await bag(page);
  const tabs = page.getByRole("tablist", { name: "Items" });
  const geometry = async () => {
    const bar = page.locator(".items-toolbar");
    const sort = await bar.getByRole("combobox", { name: /Sort/ }).boundingBox();
    const category = await bar.getByRole("combobox", { name: /Show|Item category/ }).boundingBox();
    const search = await bar.getByRole("button", { name: "Search items", exact: true }).boundingBox();
    return [sort.x, sort.y, sort.width, sort.height, category.x, category.y, category.height,
      search.x, search.y, search.width, search.height];
  };
  for (const width of [320, 393, 852]) {
    await page.setViewportSize({ width, height: width === 852 ? 393 : 852 });
    const bagGeometry = await geometry();
    await tabs.getByRole("tab", { name: /^Pokémart/ }).click();
    const martGeometry = await geometry();
    for (const [i, actual] of bagGeometry.entries()) expect(Math.abs(actual - martGeometry[i])).toBeLessThan(0.75);
    await tabs.getByRole("tab", { name: /^Bag/ }).click();
  }
  const pins = page.locator('.compact-item-entry[data-bag-group="pinned"]');
  const regular = page.locator('.compact-item-entry[data-bag-group="items"]');
  await expect(pins.last()).toHaveCSS("border-bottom-left-radius", "17px");
  const firstGroup = page.locator(".item-group-heading").filter({ has: page.getByRole("button", { name: /^(Poké Balls|Travel|Battle items|Healing|Held items|Growth|Vitamins|HMs|TMs|Charms|Other items)$/ }) }).first();
  await expect(firstGroup).toHaveCSS("border-top-left-radius", "17px");
  const last = await pins.last().boundingBox(), first = await firstGroup.boundingBox();
  expect(first.y - last.y - last.height).toBeGreaterThanOrEqual(7);
  await page.getByRole("combobox", { name: "Show", exact: true }).selectOption("Held");
  await expect(pins).toHaveCount(0);
  await expect(regular.first()).toHaveCSS("margin-top", "0px");
});

test("only expanded Bag and Pokémart descriptions change tint", async ({ page }) => {
  await open(page, true, player => { player.items.potion = 2; });
  await bag(page);
  const tabs = page.getByRole("tablist", { name: "Items" });
  const color = (locator) => locator.evaluate(el => getComputedStyle(el).backgroundColor);
  const themes = [];
  for (const theme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const tint = [];
    for (const panel of [".items-bag", ".poke-mart"]) {
      const targetTab = tabs.getByRole("tab", { name: panel === ".items-bag" ? /^Bag/ : /^Pokémart/ });
      if (await targetTab.getAttribute("aria-selected") !== "true") await targetTab.click();
      if (panel === ".poke-mart") await page.getByRole("combobox", { name: "Sort items" }).selectOption("type");
      const section = page.locator(panel);
      const row = section.locator('.compact-item-entry[data-item-id="potion"]');
      const header = section.locator(".item-group-heading").filter({ has: page.getByRole("button", { name: "Healing", exact: true }) });
      const summary = row.locator(".compact-item-summary");
      const detail = row.locator(".compact-item-detail");
      await expect(header).toBeVisible();
      if (await summary.getAttribute("aria-expanded") === "true") await summary.click();
      const headerBefore = await color(header);
      const closed = await color(summary);
      const listColor = await color(row.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' compact-item-list ')][1]"));
      await summary.click();
      await expect(summary).toHaveAttribute("aria-expanded", "true");
      await expect(detail).toBeVisible();
      const opened = await color(detail);
      await expect(summary).toHaveCSS("background-color", closed);
      expect(opened).not.toBe(closed);
      expect(opened).not.toBe(listColor);
      expect(opened).not.toBe(headerBefore);
      expect(await color(header)).toBe(headerBefore);
      tint.push(opened);
      await summary.click();
      await expect(detail).toHaveCount(0);
    }
    expect(tint[0]).toBe(tint[1]);
    themes.push(tint[0]);
  }
  expect(themes[0]).not.toBe(themes[1]);
});

test("Liquid Glass off keeps flat tab outlines and Bag and Pokémart separators", async ({ page }) => {
  await open(page, true, p => { p.items.potion = 2; p.items.antidote = 2; });
  const root = page.locator("html");
  const assertTabs = async (group) => {
    const selected = group.getByRole("tab", { selected: true });
    await expect(selected).toHaveCount(1);
    // The color transitions during selection; assert the settled appearance.
    const accent = await selected.evaluate(el => {
      const swatch = document.createElement("span");
      swatch.style.color = "var(--accent)";
      el.append(swatch);
      const color = getComputedStyle(swatch).color;
      swatch.remove();
      return color;
    });
    await expect(selected).toHaveCSS("background-color", accent);
    const tabs = await group.getByRole("tab").evaluateAll(buttons => buttons.map(button => {
      const s = getComputedStyle(button);
      return { selected: button.getAttribute("aria-selected") === "true",
        color: s.borderTopColor, width: s.borderTopWidth, fill: s.backgroundColor,
        filter: s.backdropFilter, image: s.backgroundImage, shadow: s.boxShadow };
    }));
    const active = tabs.find(tab => tab.selected);
    expect(active).toBeTruthy();
    for (const tab of tabs) {
      expect(tab.color).not.toBe("rgba(0, 0, 0, 0)");
      expect(parseFloat(tab.width)).toBeGreaterThan(0);
      expect(tab.filter).toBe("none");
      expect(tab.image).toBe("none");
      expect(tab.shadow).toBe("none");
      if (!tab.selected) expect(tab.fill).not.toBe(active.fill);
    }
  };
  for (const mode of ["Dark", "Light"]) {
    await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: /^Appearance Theme/ }).click();
    const glass = page.getByRole("switch", { name: "Liquid Glass" });
    await page.getByRole("button", { name: mode, exact: true }).click();
    if (!(await glass.isChecked())) await glass.click();
    await expect(root).toHaveAttribute("data-glass", "on");
    await glass.click();
    await expect(root).toHaveAttribute("data-glass", "off");
    await expect(root).toHaveAttribute("data-theme", mode.toLowerCase());

    await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
    const pokemonTabs = page.getByRole("tablist", { name: "My Pokémon" });
    await expect(pokemonTabs.getByRole("tab")).toHaveCount(3);
    await pokemonTabs.getByRole("tab", { name: "Collection" }).click();
    await assertTabs(pokemonTabs);
    await bag(page);
    const itemTabs = page.getByRole("tablist", { name: "Items" });
    for (const [label, panel] of [[/^Bag/, ".items-bag"], [/^Pokémart/, ".poke-mart"]]) {
      const targetTab = itemTabs.getByRole("tab", { name: label });
      if (await targetTab.getAttribute("aria-selected") !== "true") await targetTab.click();
      await assertTabs(itemTabs);
      const divider = page.locator(`${panel} .compact-item-entry + .compact-item-entry`).first();
      await expect(divider).toHaveCSS("border-top-width", "1px");
      await expect(divider).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
    }
  }
});

test("retapping Bag or Pokémart toggles all visible sections without resetting filters", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await open(page, true, p => {
    p.items.potion = 3;
    p.items.rarecandy = 2;
  });
  await bag(page);
  const tabs = page.getByRole("tablist", { name: "Items" });
  const bagTab = tabs.getByRole("tab", { name: /^Bag/ });
  const martTab = tabs.getByRole("tab", { name: /^Pokémart/ });
  const bagSort = page.getByRole("combobox", { name: "Sort by" });
  const martSort = page.getByRole("combobox", { name: "Sort items" });
  await bagSort.selectOption("type");
  const font = control => control.evaluate(el => {
    const displayed = el.parentElement.querySelector(".app-select-compact-display");
    const style = getComputedStyle(displayed && getComputedStyle(displayed).display !== "none" ? displayed : el);
    return [style.fontFamily, style.fontSize, style.fontWeight];
  });
  const bagFont = await font(bagSort);
  await expect(page.getByRole("button", { name: "Favorites", exact: true })).toBeVisible();
  const groups = page.locator(".item-group-toggle:visible");
  const checkAll = async (expanded) => {
    expect(await groups.count()).toBeGreaterThan(1);
    await expect(groups.locator(`xpath=self::*[@aria-expanded="${expanded}"]`)).toHaveCount(await groups.count());
  };
  await groups.first().click();
  await expect(groups.first()).toHaveAttribute("aria-expanded", "false");
  await bagTab.click();
  await checkAll("true");
  await bagTab.click();
  await checkAll("false");
  await martTab.click();
  await martSort.selectOption("type");
  expect(await font(martSort)).toEqual(bagFont);
  await checkAll("true");
  await martTab.click();
  await checkAll("false");
  await bagTab.click();
  await expect(bagSort).toHaveValue("type");
  await checkAll("false");
  await bagTab.click();
  await checkAll("true");
  await martTab.click();
  await expect(martSort).toHaveValue("type");
  await checkAll("false");
  await martTab.click();
  await checkAll("true");
});

test("Beta always uses the new Bag, Pokémart, and Move Learner without changing Main's saved setting", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded-beta-menus")) return;
    sessionStorage.setItem("seeded-beta-menus", "1");
    localStorage.setItem("rivals.update-channel.v1", "beta");
    localStorage.setItem("rivals.beta-access.v1", "fixture-beta-access");
  });
  // Old installs that had previews disabled should still get all three new menus.
  await open(page, false);
  const settings = async () => {
    await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  };
  const branch = page.getByRole("combobox", { name: "Update branch" });
  const toggle = page.getByRole("switch", { name: "New menus" });
  await settings();
  await expect(branch).toHaveValue("beta");
  await expect(toggle).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Beta previews" })).toHaveCount(0);

  await page.reload();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toBeVisible();
  await page.getByRole("tab", { name: /Pokémart/ }).click();
  await expect(page.locator(".mart-menu-preview")).toBeVisible();
  await nav(page).getByRole("button", { name: /^Home/ }).click();
  await page.locator(".home-party-sprites button").first().click();
  await page.getByRole("button", { name: "Moves", exact: true }).click();
  const learner = page.getByRole("dialog", { name: "Learn a move" });
  await expect(learner.getByRole("searchbox", { name: "Search moves" })).toBeVisible();
  await learner.getByRole("button", { name: /^Back/ }).click();

  await settings();
  await branch.selectOption("main");
  await expect(toggle).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toHaveCount(0);
});

test("Bag uses several EV berries for friendship when the stat is already capped", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await open(page, true, p => {
    p.items.pomegberry = 10;
    Object.assign(p.party[0], { species: "Dratini", nickname: "Berries QA", level: 20, friendship: 249, evs: { hp: 252 } });
  });
  await page.locator(".home-party-sprites button").first().click();
  await page.locator(".held-item-link:not(.moves-link)").click();
  const item = page.locator('.compact-item-entry[data-item-id="pomegberry"]');
  await item.getByRole("button", { name: /^Pomeg Berry/ }).click();
  await item.getByRole("button", { name: "Use Pomeg Berry", exact: true }).click();
  await expect(item.getByText("HP: EV limit reached")).toBeVisible();
  await item.getByRole("button", { name: "Max", exact: true }).click();
  await item.getByRole("button", { name: "Use 3 Pomeg Berries", exact: true }).click();
  const read = () => page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("rivals.guest.v1")).player;
    return [p.items.pomegberry, p.party[0].friendship, p.party[0].evs.hp];
  });
  await expect.poll(read).toEqual([7, 255, 252]);
});


for (const visualStyle of ["gen3", "gen4"]) test(`Bag and Pokémart center the painted pixels: ${visualStyle}`, async ({ page }) => {
  await open(page, true, p => { p.items.potion = 2; p.items.leftovers = 1; p.balls = 12; }, visualStyle);
  await bag(page);
  for (const [surface, items] of [[".items-bag", ["basic", "potion", "leftovers"]], [".poke-mart", ["basic", "potion"]]]) {
    for (const id of items) {
      const image = page.locator(`${surface} .compact-item-summary img.item-icon[data-item-id="${id}"]`).first();
      const result = await image.evaluate(inspectPaintedIcon);
      expect(result.src).toContain(visualStyle === "gen4" ? "/platinum/" : "/emerald/");
      expect(Math.abs(result.dx)).toBeLessThan(.6);
      expect(Math.abs(result.dy)).toBeLessThan(.6);
      expect(result.longSide).toBeGreaterThan(21);
      expect(result.longSide).toBeLessThan(23);
    }
    if (surface === ".items-bag") await page.getByRole("tab", { name: /^Pokémart/ }).click();
  }
});
