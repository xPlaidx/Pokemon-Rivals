import { test, expect } from "@playwright/test";
import { inspectPaintedIcon } from "./fixtures/measure-item-art.js";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

for (const { width, height } of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
  test(`battle shortcut hold only assigns the selected slot (${width}x${height})`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const player = data.player;
    Object.assign(player, { simulated: true, simRegionLock: true, currentRegion: "kanto", regionsOpen: [], regionChampions: [],
      teamIds: player.party.slice(0, 3).map(pokemon => pokemon.id), balls: 15, great: 10, ultra: 8 });
    player.trainerBattles.rival.done = [];
    await page.setViewportSize({ width, height });
    await page.addInitScript(({ data, key }) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem("rivals.mode", "simulated");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", "1.5.9");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ catchShortcut: "basic", battleShortcut: "" }));
    }, { data, key: SIMULATED_KEY });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    const close = page.getByRole("button", { name: "Close what's changed" });
    if (await close.isVisible()) await close.click();
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
    await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
    await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready", { timeout: 15000 });
    await page.evaluate(() => {
      window.catchAttempts = 0;
      window.addEventListener("rivals:throw-ball", () => window.catchAttempts++);
    });

    const capture = page.getByRole("button", { name: /^Poké Ball, / });
    await expect(capture).toBeEnabled();
    const checkIcon = async (button) => {
      const image = button.locator("img.item-icon");
      const mark = await image.evaluate(inspectPaintedIcon);
      expect(Math.abs(mark.dx)).toBeLessThan(.6);
      expect(Math.abs(mark.dy)).toBeLessThan(.6);
      expect(mark.longSide).toBeGreaterThanOrEqual(23);
      const count = await button.locator(".shortcut-count").boundingBox();
      expect(Math.abs(mark.y - (count.y + count.height / 2))).toBeLessThan(1);
    };
    await checkIcon(capture);
    const rect = await capture.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    const picker = page.getByRole("dialog", { name: "Change catch shortcut" });
    await expect(picker).toBeVisible();
    await page.mouse.up();
    await expect(picker).toBeVisible();
    await picker.getByRole("button", { name: /^Ultra Ball / }).click();
    await expect(picker).toHaveCount(0);
    const replacement = page.getByRole("button", { name: /^Ultra Ball, / });
    await expect(replacement).toBeFocused();
    await checkIcon(replacement);
    expect(await page.evaluate(() => window.catchAttempts)).toBe(0);

    const extra = page.getByRole("button", { name: "Configure battle shortcut" });
    await extra.click();
    const extraPicker = page.getByRole("dialog", { name: "Change battle shortcut" });
    await extraPicker.getByRole("button", { name: /^Great Ball / }).click();
    const great = page.getByRole("button", { name: /^Great Ball, / });
    await great.press("Shift+F10");
    await extraPicker.getByRole("button", { name: "No shortcut" }).click();
    await expect(extra).toBeEnabled();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.game-preferences.v1")));
    expect(saved).toMatchObject({ catchShortcut: "ultra", battleShortcut: "" });
    expect(await page.evaluate(() => window.catchAttempts)).toBe(0);
    await replacement.click();
    await expect.poll(() => page.evaluate(() => window.catchAttempts)).toBe(1);
  });
}
