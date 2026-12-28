import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Bag quantity holds give one haptic per step, not at limits or when off", async ({ page }) => {
  page.setDefaultTimeout(7000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const data = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    currentRegion: "kanto", regionsOpen: [], regionChampions: [], items: { rarecandy: 4 },
  });
  data.player.trainerBattles.rival.done = [];
  data.player.party.forEach(mon => { mon.level = 50; mon.xp = 0; });
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "gym", "idle"]));
    localStorage.setItem("rivals.haptics.v1", "light");
    window.quantityHaptics = [];
    window.webkit = { messageHandlers: { rivalsHaptic: { postMessage: (strength) => window.quantityHaptics.push(strength) } } };
  }, { data, key: GUEST_KEY });
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Items/ }).click();
  const item = page.locator('.compact-item-entry[data-item-id="rarecandy"]');
  await item.getByRole("button", { name: /^Rare Candy/ }).click();
  await item.getByRole("button", { name: "Find Pokémon", exact: true }).click();
  await page.getByRole("region", { name: "Choose an item recipient" }).getByRole("button", { name: /Mewtwo/ }).click();

  const group = page.getByRole("group", { name: "Rare Candy quantity" });
  const plus = group.getByRole("button", { name: "Increase Rare Candy quantity" });
  const minus = group.getByRole("button", { name: "Decrease Rare Candy quantity" });
  const quantity = group.locator("output");
  const pulses = () => page.evaluate(() => window.quantityHaptics);
  const reset = () => page.evaluate(() => { window.quantityHaptics.length = 0; });
  const pointerDown = async (button) => {
    await button.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await button.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
  };

  await expect(quantity).toHaveText("×1");
  await reset();
  await pointerDown(plus);
  await page.clock.runFor(300);
  await expect(quantity).toHaveText("×1");
  expect(await pulses()).toEqual([]);
  await page.clock.runFor(120);
  await expect(quantity).toHaveText("×2");
  await page.mouse.up();
  // Releasing after a repeat doesn't add a step or a pulse.
  await page.clock.runFor(300);
  await expect(quantity).toHaveText("×2");
  expect(await pulses()).toEqual(["light"]);

  for (const [button, limit, expected] of [[plus, 4, 2], [minus, 1, 3]]) {
    await reset();
    await pointerDown(button);
    for (let i = 0; i < expected; i++) {
      await page.clock.runFor(i ? 115 : 420);
      await expect(quantity).toHaveText(`×${limit + (button === plus ? -1 : 1) * (expected - i - 1)}`);
      expect(await pulses()).toEqual(Array(i + 1).fill("light"));
    }
    await page.clock.runFor(400);
    await expect(button).toBeDisabled();
    expect(await pulses()).toEqual(Array(expected).fill("light"));
    await page.mouse.up();
    await page.clock.runFor(300);
    expect(await pulses()).toHaveLength(expected);
  }

  await reset();
  await plus.press("Space");
  await expect(quantity).toHaveText("×2");
  expect(await pulses()).toEqual(["light"]);

  await page.evaluate(() => localStorage.setItem("rivals.haptics.v1", "off"));
  await reset();
  await pointerDown(plus);
  await page.clock.runFor(420);
  await expect(quantity).toHaveText("×3");
  await page.clock.runFor(120);
  await page.mouse.up();
  await expect(quantity).toHaveText("×4");
  expect(await pulses()).toEqual([]);
});
