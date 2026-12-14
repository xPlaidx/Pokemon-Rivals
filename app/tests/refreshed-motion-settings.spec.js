import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const nav = page => page.getByRole("navigation", { name: "Main navigation" });
const set = page => page.getByRole("switch", { name: "Refreshed Motion" });

async function seed(page, { beta = true, enabled = null, reduce = false } = {}) {
  page.setDefaultTimeout(8000);
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  await page.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
  await page.addInitScript(({ key, data, beta, enabled, reduce }) => {
    if (sessionStorage.getItem("motion-fixture")) return;
    sessionStorage.setItem("motion-fixture", "1");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","research","journal","friends","goals"]));
    localStorage.setItem("rivals.update-channel.v1", beta ? "beta" : "main");
    if (beta) localStorage.setItem("rivals.beta-access.v1", "fixture");
    if (enabled !== null) localStorage.setItem("rivals.refreshed-motion.v1", enabled ? "1" : "0");
    if (reduce) localStorage.setItem("rivals.motion", "full"); // legacy override must not turn on Refreshed animation
  }, { key: GUEST_KEY, data, beta, enabled, reduce });
  await page.route("**/api/**", route => route.abort());
  await page.route("**/app-update/**", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(nav(page)).toBeVisible();
}
async function appearance(page) {
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Appearance Theme/ }).click();
}
test("Beta defaults to Refreshed and preserves an explicit Classic choice", async ({ page }) => {
  await seed(page);
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "refreshed");
  await appearance(page);
  await expect(set(page)).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "refreshed");
  await nav(page).locator("[data-tab=home]").click();
  await nav(page).locator("[data-tab=collection]").click();
  await expect(page.getByRole("heading", { name: "My Pokémon" })).toBeVisible();
  const active = nav(page).locator('[aria-current="page"]');
  await expect(active).toHaveAttribute("data-tab", "collection");
  await expect.poll(() => page.locator(".tab-lens").evaluate(el => {
    const active = el.parentNode.querySelector('[aria-current="page"]');
    return Math.abs(active.getBoundingClientRect().left - el.getBoundingClientRect().left);
  })).toBeLessThan(1);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "refreshed");
  await appearance(page);
  await expect(set(page)).toBeChecked();
  await set(page).uncheck();
  await expect(page.locator("html")).not.toHaveAttribute("data-rivals-motion");
  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-rivals-motion");
  await appearance(page);
  await expect(set(page)).not.toBeChecked();
  await set(page).check();
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "refreshed");
});

test("Main cannot enable the stored Beta opt-in", async ({ page }) => {
  await seed(page, { beta: false, enabled: true });
  await appearance(page);
  await expect(set(page)).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-rivals-motion");
});

test("Refreshed honors the actual system setting despite a Classic override", async ({ page }) => {
  await seed(page, { reduce: true });
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "reduced");
  await appearance(page);
  await expect(set(page)).toBeChecked();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "refreshed");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-rivals-motion", "reduced");
});
