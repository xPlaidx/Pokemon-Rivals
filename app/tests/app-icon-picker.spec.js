import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("retired icon preferences become Classic and the Emerald icon options are selectable", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  data.player.trainerBattles.rival.done = [];
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ data, key }) => {
    if (!sessionStorage.getItem("icon-test-seeded")) {
      sessionStorage.setItem("icon-test-seeded", "yes");
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.icon", "rivals-horizon");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "pokemon"]));
    }
    window.iconChanges = [];
    window.webkit = { messageHandlers: { rivalsAppIcon: { postMessage: id => {
      window.iconChanges.push(id);
      return Promise.resolve("ok");
    } } } };
  }, { data, key: GUEST_KEY });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Appearance/ }).click();
  const icons = page.getByRole("group", { name: "App icons", exact: true });
  const buttons = icons.getByRole("button");
  await expect(buttons).toHaveText(["Classic", "Great Ball", "Ultra Ball", "Premier Ball", "Master Ball", "Safari Ball", "Thunder Stone", "Emerald Gem", "Shiny Star", "Twilight Route"]);
  await expect(icons.getByRole("button", { name: "Classic", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rivals.icon"))).toBe("classic");
  await expect.poll(() => icons.locator("img").evaluateAll(imgs => imgs.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
  for (const name of ["Great Ball", "Ultra Ball", "Premier Ball", "Master Ball", "Safari Ball", "Thunder Stone"]) {
    const option = icons.getByRole("button", { name, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
  }
  expect(await page.evaluate(() => window.iconChanges)).toEqual(["great-ball", "ultra-ball", "premier-ball", "master-ball", "safari-ball", "thunder-stone"]);
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rivals.icon"))).toBe("thunder-stone");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/app-icons/thunder-stone.png");
});
