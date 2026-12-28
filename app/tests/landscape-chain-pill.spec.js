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
  Object.assign(d.player, { great: balls ? 12 : 0, ultra: balls ? 8 : 0 });
  store.setItem(GUEST_KEY, JSON.stringify(d));
  client.api("expedition", { region: "forest" });
  return JSON.parse(store.getItem(GUEST_KEY));
}
async function open(page, d) {
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ catchShortcut: "ultra", battleShortcut: "great" }));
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
  test(`landscape chain ${count} sits above the shortcuts and controls fill the right rail`, async ({ page }) => {
    await open(page, fixture(count));
    for (const [width, height] of [[667, 375], [852, 393], [932, 430]]) {
      await page.setViewportSize({ width, height });
      const pill = page.getByLabel(`Shiny chain ${count}`, { exact: true });
      await expect(pill).toBeVisible();
      await page.waitForTimeout(400);
      const pr = await rect(pill);
      const stage = await rect(page.locator(".cartridge-viewport").first());
      expect(pr.l).toBeGreaterThanOrEqual(stage.r - 1);
      expect(pr.t).toBeLessThan(stage.t + 60);
      const tools = page.locator(".battle-utility-row");
      const field = await rect(page.locator(".battle-field").first());
      const hunt = await rect(tools.getByRole("button", { name: "Hunt mode" }));
      const sound = await rect(tools.locator(".battle-sound-toggle"));
      expect(pr.r).toBeLessThanOrEqual(hunt.l);
      expect(hunt.r).toBeLessThanOrEqual(sound.l);
      expect(sound.r).toBeLessThanOrEqual(width);
      expect(Math.abs(hunt.t - sound.t)).toBeLessThan(1);
      expect(hunt.r - hunt.l).toBeGreaterThan(50);
      const rail = page.locator(".battle-heading-actions .landscape-quick-actions");
      const shortcuts = await rail.getByRole("button").evaluateAll(els => els.map(e => {
        const r = e.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom };
      }));
      expect(shortcuts).toHaveLength(2);
      expect(Math.abs(pr.l - shortcuts[0].l)).toBeLessThan(1);
      expect(Math.abs(sound.r - shortcuts[1].r)).toBeLessThan(1);
      const counts = rail.locator(".shortcut-count");
      await expect(counts).toHaveText(["x8", "x12"]);
      for (const count of await counts.all()) await expect(count).toBeVisible();
      const controls = await rect(page.locator(".battle-controls"));
      for (const slot of shortcuts) {
        expect(overlap(slot, field)).toBe(false);
        expect(slot.b - slot.t).toBeGreaterThanOrEqual(56);
        expect(slot.t).toBeGreaterThan(sound.b);
        expect(slot.b).toBeLessThan(controls.t);
      }
      expect(Math.abs((shortcuts[0].r - shortcuts[0].l) - (shortcuts[1].r - shortcuts[1].l))).toBeLessThan(1);
      expect(Math.abs(shortcuts[0].l - controls.l)).toBeLessThan(2);
      expect(Math.abs(shortcuts[1].r - controls.r)).toBeLessThan(2);
      expect(height - controls.b).toBeLessThanOrEqual(10);
      const moves = page.locator(".battle-controls .battle-move");
      await expect(moves).toHaveCount(4);
      const lastMove = await rect(moves.last());
      expect(lastMove.b - lastMove.t).toBeGreaterThanOrEqual(Math.floor(height * 0.20));
      expect(lastMove.b).toBeLessThanOrEqual(controls.b);
      if (count === 77 && width === 852 && process.env.RIVALS_LANDSCAPE_PREVIEW)
        await page.screenshot({ path: process.env.RIVALS_LANDSCAPE_PREVIEW, animations: "disabled" });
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
  const empty = p2.locator(".landscape-quick-actions .battle-shortcut");
  await expect(empty.locator(".shortcut-count")).toHaveText(["x0", "x0"]);
  // Empty shortcuts remain configurable instead of becoming dead controls.
  for (const button of await empty.all()) await expect(button).toBeEnabled();
  await empty.first().click();
  await expect(p2.getByRole("dialog",{name:"Change catch shortcut"})).toBeVisible();
  await p2.getByRole("button",{name:"Close shortcut picker"}).click();
  const sound = p2.locator(".battle-utility-row .battle-sound-toggle");
  const current = await sound.getAttribute("aria-label");
  await sound.click();
  await expect(sound).not.toHaveAttribute("aria-label", current);
  await p2.setViewportSize({ width: 393, height: 852 });
  await expect(p2.locator(".battle-heading-actions .landscape-quick-actions")).toBeHidden();
  await expect(p2.locator(".battle-heading-actions .battle-sound-toggle")).toBeVisible();
  await expect(p2.locator(".battle-command-row .battle-quick-actions")).toBeVisible();
});
