import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

function fixture(count, balls = true) {
  const { store, client } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  d.player.trainerBattles.rival.done = [];
  d.player.huntTarget = "Pikachu";
  d.player.huntChain = count ? { species: "Pikachu", count } : null;
  if (!balls) Object.assign(d.player, { great: 0, ultra: 0 });
  store.setItem(GUEST_KEY, JSON.stringify(d));
  client.api("expedition", { region: "forest" });
  return JSON.parse(store.getItem(GUEST_KEY));
}
async function open(page, d) {
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.1.3");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle","gym","trainers","research","quests","journal","pokemon","oak-lab"]));
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
}
const rect = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

for (const count of [7, 77, 777]) {
  test(`landscape chain ${count} sits in the stage's top right and never overlaps the shortcut row`, async ({ page }) => {
    await open(page, fixture(count));
    for (const [width, height] of [[667, 375], [852, 393], [932, 430]]) {
      await page.setViewportSize({ width, height });
      const pill = page.getByLabel(`Shiny chain ${count}`, { exact: true });
      await expect(pill).toBeVisible();
      await page.waitForTimeout(400);
      const pr = await rect(pill);
      const stage = await rect(page.locator(".cartridge-viewport").first());
      expect(pr.r).toBeLessThanOrEqual(stage.r + 1);
      expect(pr.l).toBeGreaterThanOrEqual(stage.l);
      expect(pr.t).toBeLessThan(stage.t + 60);
      const row = page.locator(".battle-heading-actions > :is(.landscape-quick-actions, .hunt-badge, .battle-sound-toggle)");
      for (const r of await row.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }))) expect(overlap(pr, r)).toBe(false);
      const hunt = await rect(page.getByRole("button", { name: "Hunt mode" }));
      const sound = await rect(page.locator(".battle-sound-toggle"));
      expect(hunt.r).toBeLessThanOrEqual(sound.l);
      expect(hunt.r - hunt.l).toBeGreaterThan(50);
      await page.screenshot({ path: `../../work/chain-pill/landscape-${count}-${width}.png` });
    }
  });
}

test("landscape shortcut row is identical with and without a chain, and with no ball shortcuts", async ({ page }) => {
  await open(page, fixture(0));
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForTimeout(400);
  const hunt0 = await rect(page.getByRole("button", { name: "Hunt mode" }));
  expect(await page.getByLabel(/Shiny chain/).count()).toBe(0);
  const ctx = page.context();
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 852, height: 393 });
  await open(p2, fixture(77, false));
  await p2.waitForTimeout(400);
  const hunt1 = await rect(p2.getByRole("button", { name: "Hunt mode" }));
  expect(Math.abs(hunt0.l - hunt1.l)).toBeLessThan(1);
  expect(Math.abs(hunt0.r - hunt1.r)).toBeLessThan(1);
  await expect(p2.getByLabel("Shiny chain 77", { exact: true })).toBeVisible();
});
