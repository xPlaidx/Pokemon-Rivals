import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const fastPacing = { battleSpeed: 3, textSpeed: "instant" };
const slowPacing = { battleSpeed: 0.5, textSpeed: "slow" };
const friendPacing = { battleSpeed: 1.25, textSpeed: "normal" };

async function effectivePacing(page) {
  return page.evaluate(async () => {
    // Reuse Vite's loaded module URL (which may have a ?t= cache key after edits).
    // Importing the bare path can instantiate a second, unforced copy.
    const moduleURL = performance.getEntriesByType("resource")
      .map(entry => entry.name).find(url => new URL(url).pathname === "/src/game-preferences.jsx");
    if (!moduleURL) throw Error("Vite did not load game-preferences.jsx.");
    const { gamePreferences } = await import(moduleURL);
    const { battleSpeed, textSpeed } = gamePreferences();
    return { battleSpeed, textSpeed };
  });
}

for (const [format, start] of [
  ["Singles", /Start simulated battle/],
  ["Doubles", /Start simulated battle/],
  ["Triples", /Start triples battle/],
  ["Quads", /Start Quads battle/],
]) {
  test(`${format} uses normal text and 1.25× battle speed without saving the override`, async ({ page }) => {
    const savedPacing = format === "Doubles" || format === "Quads" ? slowPacing : fastPacing;
    const { store } = setup();
    const save = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
    save.player.party.slice(1).forEach(mon=>mon.heldItem=null);
    await page.addInitScript(({ save, savedPacing }) => {
      localStorage.setItem("rivals.mode", "simulated");
      localStorage.setItem("rivals.simulated.v1", JSON.stringify(save));
      localStorage.setItem("rivals.whats-changed.v1", "9.9.9");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify(savedPacing));
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests", "friends"]));
    }, { save, savedPacing });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    const close = page.getByRole("button", { name: "Close what's changed" });
    if (await close.isVisible()) await close.click();
    await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles(,|$)/ }).click();
    await expect.poll(() => effectivePacing(page)).toEqual(savedPacing);
    await page.getByRole("button", { name: "Battle", exact: true }).first().click();
    await page.getByRole("button", { name: format, exact: true }).click();
    await page.getByRole("button", { name: start }).click();
    await expect(page.locator(".battle-layout")).toBeVisible();
    await expect.poll(() => effectivePacing(page)).toEqual(friendPacing);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-playback-speed", "1.25");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.game-preferences.v1")))).toEqual(savedPacing);

    if (format === "Singles") {
      await page.getByRole("button", { name: "Forfeit", exact: true }).click();
      await page.getByRole("button", { name: "Leave battle", exact: true }).click();
      await expect.poll(() => effectivePacing(page)).toEqual(savedPacing);
    }
  });
}
