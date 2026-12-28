import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { addEgg, hatchEgg } from "../shared/eggs.js";

async function openHatches(page, { reducedMotion = "no-preference", stall = false } = {}) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  const p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  for (const [tier, species] of [["rare", "Pichu"], ["common", "Caterpie"]]) {
    hatchEgg(p, addEgg(p, { species, tier }));
    Object.assign(p.eggs.hatched.at(-1), { tier, shiny: tier === "rare" });
  }
  await page.emulateMedia({ reducedMotion });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ save, stall, key }) => {
    Object.assign(localStorage, {
      "rivals.mode": "guest", "rivals.whats-changed.v1": "999.9.9",
      "rivals.update-channel.v1": "beta", "rivals.beta-access.v1": "synthetic",
      [key]: JSON.stringify(save),
    });
    window.hatchCalls = { decoded: [], celebrations: [], underCover: [] };
    const original = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      window.hatchCalls.decoded.push(this.src);
      if (stall && this.src.includes("tall-egg")) return new Promise(() => {});
      return original.call(this);
    };
    window.addEventListener("rivals:celebrate", e => window.hatchCalls.celebrations.push(e.detail.kind));
    const measure = () => {
      const intro = document.querySelector(".opening-animation[open]");
      const camera = document.querySelector(".hx-camera");
      if (intro && camera) window.hatchCalls.underCover.push(camera.getAnimations()[0]?.currentTime || 0);
      if (intro || !camera) requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  }, { save, key: GUEST_KEY, stall });
  await page.goto("/");
  await expect(page.locator('.hx-stage[data-tier="rare"]')).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const finish = page => page.locator(".hatch-popup").getByRole("button", { name: "Continue", exact: true }).click();
const readQueue = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).player.eggs.hatched.map(e => e.species), GUEST_KEY);

test("Cold shiny hatch: no hidden playback, filter animation, burst-time DOM insert or duplicate celebration; queued hatch can be skipped", async ({ page }) => {
  await openHatches(page);
  const calls = await page.evaluate(() => window.hatchCalls);
  expect(calls.underCover.length).toBeGreaterThan(0);
  expect(Math.max(...calls.underCover)).toBeLessThan(1);
  expect(calls.decoded.filter(src => src.includes("tall-egg"))).toHaveLength(4);
  expect(calls.decoded.some(src => src.includes("shiny") && src.includes("pichu"))).toBe(true);
  const stage = page.locator(".hx-stage");
  await expect(stage.locator(".hx-star")).toHaveCount(20);
  expect(await stage.evaluate(el => {
    window.mutations = 0;
    new MutationObserver(list => window.mutations += list.length).observe(el, { childList:true, subtree:true });
    return el.getAnimations({ subtree:true }).filter(a => a.effect.getKeyframes().some(k => "filter" in k)).map(a => a.animationName);
  })).toEqual([]);
  await expect(page.locator(".hx-continue")).toBeVisible({ timeout: 9000 });
  expect(await page.evaluate(() => window.mutations)).toBe(0);
  expect(await page.evaluate(() => window.hatchCalls.celebrations)).toEqual([]);
  expect(await readQueue(page)).toEqual(["Pichu", "Caterpie"]);
  await finish(page);
  await expect(page.locator('.hx-stage[data-tier="common"]')).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(stage.locator(".hx-mon")).toHaveCSS("opacity", "1");
  await finish(page);
  await expect(stage).toHaveCount(0);
  expect(await readQueue(page)).toEqual([]);
});

test("A decode that never completes cannot block playback; switching Reduce Motion on cancels the current hatch", async ({ page }) => {
  await openHatches(page, { stall: true });
  await expect.poll(() => page.locator(".hx-camera").evaluate(c => c.getAnimations()[0]?.currentTime || 0)).toBeGreaterThan(50);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".hx-continue")).toBeVisible({ timeout: 1000 });
  await expect(page.locator(".hx-stage")).toHaveAttribute("data-skip","true");
  expect(await page.locator(".hx-stage").evaluate(s => s.getAnimations({ subtree:true }).length)).toBe(0);
  await finish(page);
  await expect(page.locator('.hx-stage[data-tier="common"]')).toHaveAttribute("data-skip","true");
  await finish(page);
  await expect(page.locator(".hx-stage")).toHaveCount(0);
  expect(await readQueue(page)).toEqual([]);
});

test("Reduce Motion starts with the revealed Pokémon and no loop or late confetti", async ({ page }) => {
  await openHatches(page, { reducedMotion:"reduce" });
  await expect(page.locator(".hx-continue")).toBeVisible();
  await expect(page.locator(".hx-mon")).toHaveCSS("opacity", "1");
  await expect(page.locator(".hx-egg")).toHaveCSS("opacity", "0");
  expect(await page.locator(".hx-stage").evaluate(s => s.getAnimations({ subtree:true }).length)).toBe(0);
  expect(await page.evaluate(() => window.hatchCalls.celebrations)).toEqual([]);
});
