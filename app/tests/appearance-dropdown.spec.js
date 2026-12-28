import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Appearance menus paint and receive taps above neighboring settings controls", async ({ page }) => {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  await page.setViewportSize({ width: 393, height: 1000 });
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research"]));
  }, { key: GUEST_KEY, data });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Appearance Theme/ }).click();

  for (const label of ["Color theme", "Symbol tint", "Background color"]) {
    const toggle = page.getByRole("button", { name: label, exact: true });
    await toggle.click();
    const menu = page.getByRole("listbox", { name: label, exact: true });
    await expect(menu).toBeVisible();
    const hits = await menu.evaluate(list => {
      const bounds = list.getBoundingClientRect();
      const toggle = list.parentElement.querySelector(".color-select-button");
      const buttons = [...document.querySelectorAll(".sx-row .color-select-button, .sx-row.sx-toggle input")].filter(el => el !== toggle);
      return buttons.flatMap(el => {
        const b = el.getBoundingClientRect();
        const l = Math.max(b.left, bounds.left), r = Math.min(b.right, bounds.right);
        const t = Math.max(b.top, bounds.top, 0), d = Math.min(b.bottom, bounds.bottom, innerHeight);
        if (r - l < 6 || d - t < 6) return [];
        return [list.contains(document.elementFromPoint((l + r) / 2, (t + d) / 2))];
      });
    });
    if (label === "Color theme") expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(hits).not.toContain(false);
    await menu.getByRole("button").nth(1).click();
    await expect(menu).toHaveCount(0);
  }
});
