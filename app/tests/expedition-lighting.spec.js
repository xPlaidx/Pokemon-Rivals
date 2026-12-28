import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const [hour, light, period, viewport] of [
  [6, "dawn", "Morning", {width: 320, height: 568}],
  [12, "day", "Day", {width: 393, height: 852}],
  [18, "dusk", "Day", {width: 852, height: 393}],
  [22, "night", "Night", {width: 393, height: 852}],
]) {
  test(`route scenery is ${light} without changing the ${period} encounters`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(data.player, { regionChampions: [], tzOffset: 360 });
    for (const mon of data.player.party) mon.level = 48;
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: hour === 6 ? "light" : "dark" });
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 10, 18, hour + 6)));
    await page.route("**/api/**", r => r.abort());
    await page.addInitScript(({ data, key }) => {
      localStorage.setItem(key, JSON.stringify(data));
      Object.assign(localStorage, { "rivals.mode": "guest", "rivals.whats-changed.v1": "999.0.0", "rivals.tipsSeen.v1": JSON.stringify(["items","journal","research","pokemon","quests","explore"]) });
    }, { data, key: GUEST_KEY });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.locator(".expedition-region").filter({ has: page.getByRole("heading", { name: "Johto" }) }).click();
    await page.getByRole("searchbox", {name: "Find a location"}).fill("Route 38");
    await page.getByRole("button", {name: "Open Route 38", exact: true}).first().click();
    const gotIt = page.getByRole("button", {name: "Got it", exact: true});
    if (await gotIt.isVisible()) await gotIt.click();
    const image = page.locator(".location-identity-hero > img");
    await expect(image).toHaveAttribute("data-route-light", light);
    await expect(page.locator(".expedition-light-chip")).toHaveCSS("color", "rgb(245, 251, 255)");
    await expect.poll(() => image.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(page.getByText("Encounter windows",{exact:true})).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Explore Route 38", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (process.env.RIVALS_LIGHTING_CAPTURE && light === "night") {
      await page.screenshot({ path: process.env.RIVALS_LIGHTING_CAPTURE, animations: "disabled" });
    }
  });
}
