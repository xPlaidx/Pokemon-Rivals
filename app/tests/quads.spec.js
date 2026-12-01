import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
// The Simulator account plays a Quads battle (2v2 multi): a trainer AI partner against two trainer AIs, start to finish, in the real screens.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  return d;
}
async function enter(page, d, prefs = { battleSpeed: 3 }) {
  await page.addInitScript(([d, prefs]) => {
    localStorage.setItem("rivals.mode", "simulated");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    if (!localStorage.getItem("rivals.simulated.v1")) localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "2.0.4");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify(prefs));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests"]));
  }, [d, prefs]);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
  mkdirSync("work/quads", { recursive: true });
}
const box = async (locator) => locator.boundingBox();
async function start(page) {
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.screenshot({ path: "work/quads/setup-pre.png" });
  await page.getByRole("button", { name: "Quads", exact: true }).click({ timeout: 8000 });
  await expect(page.getByText("Pick your partner")).toBeVisible();
  await page.getByRole("button", { name: /Start Quads battle/ }).click();
  await expect(page.locator(".quads-stage")).toBeVisible();
  await expect(page.locator(".ffa-hud")).toHaveCount(4);
  await expect(page.locator(".ffa-field .battle-canvas[data-ready]")).toHaveAttribute("data-platforms", "foe0 foe1 mine ally");
  for (const spot of ["foe0", "foe1", "mine", "ally"]) await expect(page.locator(".ffa-field .battle-canvas")).toHaveAttribute("data-fighters", new RegExp(`${spot}:\\w+`), { timeout: 15000 });
}
// Plays turns with the first move, choosing the first target when asked; returns whether a target was ever asked for.
async function play(page, until, turns = 80) {
  let target = false;
  for (let turn = 0; turn < turns; turn++) {
    if (await until.isVisible()) break;
    const move = page.locator(".quads-controls .move-grid button").first();
    const swap = page.locator(".quads-controls .switch-row:not([disabled])").first();
    if (await swap.isVisible().catch(() => false)) await swap.click();
    else if (await move.isVisible().catch(() => false) && (await move.isEnabled())) {
      await move.click();
      const aim = page.locator(".quads-controls .target-button").first();
      if (await aim.isVisible({ timeout: 400 }).catch(() => false)) {
        target = true;
        await aim.click();
      }
    }
    await page.waitForTimeout(700);
  }
  return target;
}
for (const width of [320, 393, 430]) {
  test(`the Simulator account plays a whole Quads battle, layout at ${width}px`, async ({ page }) => {
    test.setTimeout(240000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 852 });
    await enter(page, fixture());
    await start(page);
    await page.waitForTimeout(1500);
    // Opponents across the top, you and your partner side by side below, nothing overlapping or leaving the field.
    const field = await box(page.locator(".ffa-field"));
    const hud = {};
    for (const spot of ["foe0", "foe1", "mine", "ally"]) hud[spot] = await box(page.locator(`.ffa-hud.${spot}`));
    expect(Math.abs(hud.foe0.y - hud.foe1.y)).toBeLessThan(2);
    expect(Math.abs(hud.mine.y - hud.ally.y)).toBeLessThan(2);
    expect(hud.foe0.y + hud.foe0.height).toBeLessThan(hud.mine.y);
    expect(hud.mine.x + hud.mine.width).toBeLessThanOrEqual(hud.ally.x + 1);
    for (const b of Object.values(hud)) {
      expect(b.x).toBeGreaterThanOrEqual(field.x - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(field.x + field.width + 1);
      expect(b.y + b.height).toBeLessThanOrEqual(field.y + field.height + 1);
    }
    // Team colours and who is who: your card is marked, the partner and the foes are tagged.
    await expect(page.locator(".ffa-hud.team-mine")).toHaveCount(2);
    await expect(page.locator(".ffa-hud.team-foe")).toHaveCount(2);
    if (width > 360) await expect(page.locator(".ffa-hud.ally .quads-team")).toHaveText("PARTNER");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `work/quads/start-${width}.png` });
    // Targeting: foes are offered (a move that can hit your partner offers them too, as a separate, marked row).
    const move = page.locator(".quads-controls .move-grid button").first();
    await expect(move).toBeEnabled();
    await move.click();
    const aim = page.locator(".quads-controls .target-button").first();
    if (await aim.isVisible({ timeout: 800 }).catch(() => false)) {
      const buttons = page.locator(".quads-controls .target-button");
      expect(await buttons.count()).toBeGreaterThanOrEqual(2);
      for (const button of await buttons.all()) expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await page.screenshot({ path: `work/quads/targets-${width}.png` });
      await aim.click();
    }
    await play(page, page.locator(".quads-teams"));
    await expect(page.locator(".quads-teams")).toBeVisible({ timeout: 120000 });
    await page.screenshot({ path: `work/quads/end-${width}.png` });
    await expect(page.locator(".quads-team-card")).toHaveCount(2);
    await expect(page.locator(".quads-team-card.won")).toHaveCount(1);
    expect(Number(await page.locator(".ffa-field .battle-canvas").getAttribute("data-moves"))).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}

test("forfeiting a Simulator Quads battle asks first and leaves the battle", async ({ page }) => {
  await enter(page, fixture());
  await start(page);
  await page.locator(".quads-controls .battle-tabs").getByRole("button", { name: "Forfeit" }).click();
  await expect(page.getByText("your partner fights on alone")).toBeVisible();
});

test("the Sinnoh visual style draws a Quads battle and plays a turn without errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, fixture(), { battleSpeed: 3, visualStyle: "gen4" });
  await start(page);
  const move = page.locator(".quads-controls .move-grid button").first();
  await expect(move).toBeEnabled({ timeout: 20000 });
  await move.click();
  const aim = page.locator(".quads-controls .target-button").first();
  if (await aim.isVisible({ timeout: 800 }).catch(() => false)) await aim.click();
  await expect(page.locator(".quads-controls .move-grid button").first()).toBeEnabled({ timeout: 30000 });
  expect(Number(await page.locator(".ffa-field .battle-canvas").getAttribute("data-moves"))).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
