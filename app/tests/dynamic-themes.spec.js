import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const contrast = (a, b) => {
  const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const channels = (s) => s.match(/[0-9.]+/g).slice(0, 3).map(v => {
    const n = Number(v) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  const [hi, lo] = [luminance(channels(a)), luminance(channels(b))].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
};

test("Appearance themes vary the page, cards and highlights in light and dark modes", async ({ page }) => {
  page.setDefaultTimeout(8000);
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(({ key, data }) => {
    if (sessionStorage.getItem("themes-seeded")) return;
    sessionStorage.setItem("themes-seeded", "1");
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
  const menu = page.getByRole("button", { name: "Color theme", exact: true });
  const preferred = ["Foundry", "Frostlight", "Canopy", "Nightbloom", "Tidepool", "Sunstone", "Stormglass"];
  const list = page.getByRole("listbox", { name: "Color theme" });
  await menu.click();
  expect((await list.getByRole("button").allTextContents()).slice(0, preferred.length)).toEqual(preferred);
  await menu.click();
  const roots = new Set();
  for (const mode of ["Dark", "Light"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    for (const theme of preferred) {
      await menu.click();
      await page.getByRole("listbox", { name: "Color theme" }).getByRole("button", { name: theme, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-palette", theme.toLowerCase());
      await expect(page.locator("html")).toHaveAttribute("data-theme", mode.toLowerCase());
      const values = await page.evaluate(() => {
        const el = document.createElement("span");
        document.body.append(el);
        const result = Object.fromEntries(["bg", "surface", "well", "sheet", "accent", "ink", "text", "muted"].map(key => {
          el.style.color = `var(--${key})`;
          return [key, getComputedStyle(el).color];
        }));
        el.remove();
        return result;
      });
      const { bg, surface, well, sheet, accent, ink, text, muted } = values;
      expect(new Set([bg, surface, well, sheet, accent]).size).toBe(5);
      expect(contrast(ink, accent)).toBeGreaterThanOrEqual(4.5);
      for (const layer of [bg, surface, well, sheet]) {
        expect(contrast(text, layer)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(muted, layer)).toBeGreaterThanOrEqual(4.5);
      }
      roots.add(bg);
    }
  }
  expect(roots.size).toBe(14);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "stormglass");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
