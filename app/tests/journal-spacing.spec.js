import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Journal keeps all three tabs close to the heading, explanation, and objectives", async ({ page }) => {
  page.setDefaultTimeout(8000);
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.legendChainIntroSeen", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["journal", "quests", "pokemon"]));
  }, { key: GUEST_KEY, data });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("button", { name: "Open the Journal", exact: true }).click();
  const journal = page.locator(".research-journal");
  const tabs = journal.getByRole("group", { name: "Research category" });
  for (const [width, height] of [[320, 740], [393, 852], [852, 393]]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Daily", "Weekly", "Legendary"]) {
      const tab = tabs.getByRole("button", { name: new RegExp(`^${name}`) });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
      const head = await journal.locator(".obj-head").boundingBox();
      const intro = await journal.locator(".obj-intro").boundingBox();
      const segments = await tabs.boundingBox();
      const card = await journal.locator(".quest-card").first().boundingBox();
      for (const gap of [intro.y - (head.y + head.height), segments.y - (intro.y + intro.height), card.y - (segments.y + segments.height)]) {
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(10);
      }
      if (name === "Legendary") {
        const info = journal.getByRole("button", { name: "How shiny chains work" });
        const b = await info.boundingBox();
        expect(Math.round(b.height)).toBeGreaterThanOrEqual(44);
        expect(Math.round(b.width)).toBeGreaterThanOrEqual(44);
      }
    }
  }
  await journal.getByRole("button", { name: "How shiny chains work" }).click();
  await expect(page.getByRole("dialog", { name: "How legendary shiny chains work" })).toBeVisible();
});
