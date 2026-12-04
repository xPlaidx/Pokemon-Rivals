import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";

for (const width of [320, 393, 430]) {
  test(`Shiny and Favorites filters show on and off at ${width}px`, async ({ page }) => {
    const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
    await page.addInitScript(({ data, changed }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.guest.v1", JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", changed);
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
    }, { data: d, changed: changelog[0].version });
    await page.route("**/api/**", (r) => r.abort());
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    for (const name of ["Got it", "Later"]) {
      const button = page.getByRole("button", { name, exact: true });
      if (await button.isVisible()) await button.click();
    }
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
    await page.getByRole("tab", { name: "Collection", exact: true }).click();
    const shiny = page.getByRole("button", { name: "Shiny only", exact: true });
    const fav = page.getByRole("button", { name: "Favorites only", exact: true });
    await expect(shiny).toBeVisible();
    const look = (b) => b.evaluate((el) => {
      const s = getComputedStyle(el), g = getComputedStyle(el.querySelector("svg"));
      const r = el.getBoundingClientRect();
      return { shadow: s.boxShadow, glyph: g.color, fill: g.fill, w: Math.round(r.width), h: Math.round(r.height), right: r.right };
    });
    const [s0, f0] = [await look(shiny), await look(fav)];
    await shiny.click(); await fav.click();
    await expect(shiny).toHaveAttribute("aria-pressed", "true");
    await expect(fav).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(600);
    const [s1, f1] = [await look(shiny), await look(fav)];
    expect(s0.shadow).not.toContain("245, 197, 66");
    expect(f0.shadow).not.toContain("245, 197, 66");
    expect(s1.shadow).toMatch(/inset/);
    expect(s1.shadow).not.toBe(s0.shadow);
    expect(f1.shadow).not.toBe(f0.shadow);
    expect(s1.glyph).not.toBe(s0.glyph);
    expect(f1.fill).toBe(f1.glyph);
    expect(f1.glyph).toBe(s1.glyph);
    expect(f0.fill).toBe("none");
    expect([s1.w, s1.h, f1.w, f1.h]).toEqual([s0.w, s0.h, f0.w, f0.h]);
    expect(f1.right).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `/tmp/filters-${width}.png`, clip: { x: 0, y: 0, width, height: 400 } });
  });
}
