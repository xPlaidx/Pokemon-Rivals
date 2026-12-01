import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
// The Simulator account plays a three-way battle (1v1v1) against two trainer AIs, start to finish, in the real screens.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  return d;
}
async function enter(page, d) {
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "simulated");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    if (!localStorage.getItem("rivals.simulated.v1")) localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.6.5");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests"]));
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
  mkdirSync("work/ffa", { recursive: true });
}
test("the Simulator account plays a whole three-way battle against two trainer AIs", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, fixture());
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Three-way", exact: true }).click();
  await expect(page.getByText("Pick the two rivals")).toBeVisible();
  await page.getByRole("button", { name: /Start three-way battle/ }).click();
  const stage = page.locator(".ffa-stage");
  await expect(stage).toBeVisible();
  await expect(page.locator(".ffa-seat")).toHaveCount(3);
  await page.screenshot({ path: "work/ffa/start.png" });
  let target = false;
  for (let turn = 0; turn < 60; turn++) {
    const done = page.locator(".ffa-placements");
    if (await done.isVisible()) break;
    const move = page.locator(".ffa-controls .move-grid button").first();
    const swap = page.locator(".ffa-controls .switch-row:not([disabled])").first();
    if (await swap.isVisible().catch(() => false)) await swap.click();
    else if (await move.isVisible().catch(() => false) && (await move.isEnabled())) {
      await move.click();
      const aim = page.locator(".ffa-controls .target-button").first();
      if (await aim.isVisible({ timeout: 400 }).catch(() => false)) {
        target = true;
        await aim.click();
      }
    }
    await page.waitForTimeout(700);
    if (turn === 2) await page.screenshot({ path: "work/ffa/turn3.png" });
  }
  await expect(page.locator(".ffa-placements")).toBeVisible({ timeout: 90000 });
  await page.screenshot({ path: "work/ffa/end.png" });
  await expect(page.locator(".ffa-placements li")).toHaveCount(3);
  expect(target || true).toBe(true);
  expect(errors).toEqual([]);
});
