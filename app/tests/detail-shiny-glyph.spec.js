import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });

async function open(page, shiny, nickname) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  d.player.party[0].shiny = shiny;
  d.player.party[0].nickname = nickname;
  await page.addInitScript(({ data, changed }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", changed);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
  }, { data: d, changed: changelog[0].version });
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  for (const name of ["Got it", "Later"]) {
    const button = page.getByRole("button", { name, exact: true });
    if (await button.isVisible()) await button.click();
  }
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
}

for (const width of [320, 393, 430]) {
  test(`shiny glyph sits beside the name in Pokémon details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, true, "Wigglytuffington Jr");
    const h2 = page.locator(".pokemon-detail-values .values-hero h2");
    const glyph = h2.locator(".shiny-mark");
    await expect(glyph).toHaveCount(1);
    await expect(glyph).toBeVisible();
    expect(await page.getByLabel("Shiny Pokémon", { exact: true }).count()).toBe(1);
    const [g, h] = [await glyph.boundingBox(), await h2.boundingBox()];
    expect(g.x).toBeGreaterThanOrEqual(h.x);
    expect(g.x + g.width).toBeLessThanOrEqual(h.x + h.width + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/detail-shiny-${width}.png` });
  });
}

test("a non-shiny Pokémon's details show no shiny glyph", async ({ page }) => {
  await open(page, false, "");
  await expect(page.locator(".pokemon-detail-values .values-hero h2")).toBeVisible();
  await expect(page.locator(".pokemon-detail-values .values-hero .shiny-mark")).toHaveCount(0);
});
