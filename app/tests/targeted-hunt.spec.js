import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const [route, hour, species] of [
  ["Route 28", 14, "Sneasel"], ["Mt. Silver", 14, "Sneasel"],
  ["Route 28", 22, "Sneasel"], ["Mt. Silver", 22, "Sneasel"],
  ["Route 28", 14, "Rapidash"], ["Mt. Silver", 14, "Rapidash"],
]) {
  test(`${species} at ${route}, hour ${hour}`, async ({ page }, info) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const dayBlock = hour === 14 && species === "Sneasel";
    Object.assign(data.player, { tzOffset: 360, huntTarget: species,
      huntChain: { species, count: 7 }, regionChampions: ["johto"], regionsOpen: ["johto", "hoenn"] });
    data.player.pokedex.caught = [...new Set([...data.player.pokedex.caught, species.toLowerCase()])];
    for (const mon of data.player.party) mon.level = 48;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 16, hour + 6)));
    await page.route("**/api/**", r => r.abort());
    await page.addInitScript(({ data, key }) => {
      localStorage.setItem(key, JSON.stringify(data));
      Object.assign(localStorage, { "rivals.mode": "guest", "rivals.whats-changed.v1": "999.0.0",
        "rivals.huntMode": "on", "rivals.huntIntroSeen": "1", "rivals.tipsSeen.v1": JSON.stringify(["items","journal","research","pokemon","quests","explore"]) });
    }, { data, key: GUEST_KEY });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.locator(".expedition-region").filter({ has: page.getByRole("heading", { name: "Johto" }) }).click();
    await page.getByRole("searchbox", { name: "Find a location" }).fill(route);
    await page.getByRole("button", { name: `Open ${route}`, exact: true }).first().click();
    const gotIt = page.getByRole("button", {name: "Got it", exact: true});
    if (await gotIt.isVisible()) await gotIt.click();
    const action = page.getByRole("button", { name: `Hunt ${species} at ${route}`, exact: true });
    await action.click();
    if (dayBlock) {
      await expect(page.getByText(/Sneasel can’t be found here right now/).first()).toBeVisible();
      await expect(action).toBeEnabled();
      await expect(page.locator(".battle-canvas")).toHaveCount(0);
      const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
      expect(saved.huntChain).toEqual({ species, count: 7 });
      expect(saved.encounter).toBeFalsy();
      if (route === "Route 28" && process.env.RIVALS_TARGET_HUNT_PREVIEW)
        await page.screenshot({ path: process.env.RIVALS_TARGET_HUNT_PREVIEW, animations: "disabled" });
    } else {
      await expect(page.locator(".battle-canvas")).toBeVisible();
      await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.encounter?.species, GUEST_KEY)).toBe(species);
    }
  });
}
