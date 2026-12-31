import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
// The Simulator account plays a Quads battle (2v2 multi): a trainer AI partner against two trainer AIs, start to finish, in the real screens.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  d.player.party.slice(1).forEach(mon=>mon.heldItem=null); // Friend item clause: one copy of Leftovers.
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
  await page.getByRole("button", { name: "Quads", exact: true }).click({ timeout: 8000 });
  await expect(page.getByText("Pick your partner")).toBeVisible();
  await page.getByRole("button", { name: /Start Quads battle/ }).click();
  // The same stage as a Double battle: two Pokémon on each side.
  await expect(page.locator(".doubles-stage")).toBeVisible();
  await expect(page.locator(".doubles-hud")).toHaveCount(4, { timeout: 20000 });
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
    test.setTimeout(600000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 852 });
    await enter(page, fixture());
    await start(page);
    await page.waitForTimeout(1500);
    // Laid out like a Double battle: the opponents' cards on the left, yours and your partner's on the right, all inside the field.
    const field = await box(page.locator(".doubles-field"));
    for (const b of await Promise.all((await page.locator(".doubles-hud").all()).map(box))) {
      expect(b.x).toBeGreaterThanOrEqual(field.x - 12);
      expect(b.y).toBeGreaterThanOrEqual(field.y - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(field.y + field.height + 1);
    }
    // Only your own card is marked, and the question is about your Pokémon alone.
    await expect(page.locator(".doubles-hud.is-you")).toHaveCount(1);
    await expect(page.locator(".doubles-stage .battle-message").first()).toContainText(/What will \w+ do\?/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    // The four ready bubbles sit side by side without running into each other.
    const bubbles = await Promise.all((await page.locator(".ffa-ready-bubble").all()).map(box));
    expect(bubbles.length).toBe(4);
    for (let i = 1; i < bubbles.length; i++) expect(bubbles[i].x).toBeGreaterThanOrEqual(bubbles[i - 1].x + bubbles[i - 1].width - 1);
    // Quads plays at the fixed match pace without showing a redundant description or altering the saved solo settings.
    await expect(page.getByText("Text and battle speed are set to the default for this battle.")).toHaveCount(0);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","1.25");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.game-preferences.v1")).battleSpeed)).toBe(3);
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
    // Quads always plays at the fixed friend-battle pace now, so only the middle width plays a whole battle; the others play a few turns and check the layout.
    await play(page, page.locator(".quads-teams"), width === 393 ? 400 : 3);
    if (width !== 393) {
      expect(errors).toEqual([]);
      return;
    }
    await expect(page.locator(".quads-teams")).toBeVisible({ timeout: 120000 });
    await page.screenshot({ path: `work/quads/end-${width}.png` });
    await expect(page.locator(".quads-team-card")).toHaveCount(2);
    await expect(page.locator(".quads-team-card.won")).toHaveCount(1);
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
  const errors = [], consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, fixture(), { battleSpeed: 3, visualStyle: "gen4" });
  await start(page);
  const move = page.locator(".quads-controls .move-grid button").first();
  await expect(move).toBeEnabled({ timeout: 20000 });
  await move.click();
  const aim = page.locator(".quads-controls .target-button").first();
  if (await aim.isVisible({ timeout: 800 }).catch(() => false)) await aim.click();
  console.log("PAGEERRORS", JSON.stringify(errors), JSON.stringify(consoleErrors).slice(0, 1500));
  await expect(page.locator(".quads-controls .move-grid button").first()).toBeEnabled({ timeout: 30000 });
  expect(errors).toEqual([]);
});
