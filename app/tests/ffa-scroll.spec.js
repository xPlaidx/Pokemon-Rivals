// Triples/Quads in portrait are taller than the screen: the battle screen must scroll by touch (wheel here) so the end of the controls
// is never stuck under the bottom bar. Regression test for the cut-off result screen (Beta 2.0.20).
import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
for (const [w, h] of [[320, 568], [393, 852], [430, 932]]) test(`the Triples result screen scrolls by touch so Back to Battles clears the bottom bar at ${w}px`, async ({ page }) => {
  test.setTimeout(900000);
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  d.player.party.slice(1).forEach(mon=>mon.heldItem=null); // Friend item clause: one copy of Leftovers.
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "simulated");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d)); localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "2.0.20");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests"]));
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Triples", exact: true }).click();
  await page.getByRole("button", { name: /Start triples battle/i }).click();
  await expect(page.locator(".ffa-stage")).toBeVisible();
  await page.waitForTimeout(5000);
  for (let turn = 0; turn < 300; turn++) {
    if (await page.locator(".ffa-podium").isVisible()) break;
    const move = page.locator(".ffa-controls .move-grid button").first();
    const swap = page.locator(".ffa-controls .switch-row:not([disabled])").first();
    if (await swap.isVisible().catch(() => false)) await swap.click();
    else if (await move.isVisible().catch(() => false) && (await move.isEnabled())) {
      await move.click();
      const aim = page.locator(".ffa-controls .target-button").first();
      if (await aim.isVisible({ timeout: 400 }).catch(() => false)) await aim.click();
    }
    await page.waitForTimeout(700);
  }
  await expect(page.locator(".ffa-podium")).toBeVisible({ timeout: 120000 });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.height)]; }; const main = document.querySelector("main"); const back = [...document.querySelectorAll("button")].find((b) => /Back to Battles/.test(b.textContent)); return { vh: innerHeight, layout: r(".battle-layout"), ctl: r(".battle-controls"), nav: r(".bottom-nav"), back: back && [Math.round(back.getBoundingClientRect().top), Math.round(back.getBoundingClientRect().bottom)], main: [main.scrollHeight, main.clientHeight, getComputedStyle(main).overflowY], app: (() => { const a = document.querySelector(".app"); return [a.scrollHeight, a.clientHeight, getComputedStyle(a).overflowY]; })(), doc: [document.documentElement.scrollHeight, getComputedStyle(document.body).overflowY] }; });
  await page.mouse.move(w / 2, h / 2); await page.mouse.wheel(0, 600); await page.waitForTimeout(500);
  const after = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Back to Battles/.test(x.textContent)).getBoundingClientRect(); return { top: document.querySelector("main").scrollTop, backBottom: Math.round(b.bottom), navTop: Math.round(document.querySelector(".bottom-nav").getBoundingClientRect().top) }; });
  // The screen is a scroll container when it is taller than the viewport (single battles stay clipped).
  if (m.main[0] > m.main[1] + 1) expect(m.main[2]).toBe("auto");
  expect(after.backBottom).toBeLessThanOrEqual(after.navTop);
});
