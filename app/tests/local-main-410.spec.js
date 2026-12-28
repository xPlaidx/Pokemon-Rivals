import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function scene(page, { main = false, reduced = false, retry = false, hunt = false, classic = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  if (hunt) save.player.teamIds = ["qa-0"];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const result = client.api("expedition", { region: "route-1", method: "land" });
  await page.clock.setFixedTime(new Date("2026-12-14T15:00:00Z"));
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.addInitScript(({ main, guest, key, classic }) => {
    if (guest) {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(guest));
      localStorage.setItem("rivals.huntMode", "on");
      localStorage.setItem("rivals.huntIntroSeen", "1");
    } else {
      localStorage.setItem("rivals.token", "scene-fixture");
      localStorage.setItem("rivals.token.server", "");
    }
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.update-channel.v1", main ? "main" : "beta");
    localStorage.setItem("rivals.beta-access.v1", "fixture");
    localStorage.setItem("rivals.refreshed-motion.v1", classic ? "0" : "1");
    localStorage.setItem("rivals.motion", "full");
    window.sceneAnimations = [];
    document.addEventListener("animationstart", event => {
      if (/^(scene-|shutter-|rivals-ball-)/.test(event.animationName)) window.sceneAnimations.push(event.animationName);
    });
  }, { main, guest: hunt ? save : null, key: GUEST_KEY, classic });
  let start, enter, count = 0;
  const launch = new Promise(resolve => { start = resolve; });
  const expedition = new Promise(resolve => { enter = resolve; });
  await page.route("**/api/**", async route => {
    if (hunt) { count++; return route.abort(); }
    const api = new URL(route.request().url()).pathname.slice(5);
    if (api === "me") await launch;
    if (api === "expedition") {
      count++;
      await expedition;
      if (retry && count === 1) return route.fulfill({ status: 503, json: { error: "Retry this route." } });
      return route.fulfill({ json: result });
    }
    const data = { me: save.player, "locations/seen": save.player, battle: null, rooms: [], friends: {}, alerts: { requests: [], challenges: [] } };
    return route.fulfill({ json: Object.hasOwn(data, api) ? data[api] : [] });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  return { start, enter, count: () => count };
}

async function openRoute(page) {
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).tap();
  await page.getByRole("button", { name: /^Kanto/ }).tap();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).tap();
  const explore = page.getByRole("button", { name: /Explore Route 1/ }).first();
  await explore.tap();
  return explore;
}
const animations = page => page.evaluate(() => window.sceneAnimations);
const destination = async page => {
  await expect(page.locator(".page-battle .battle-canvas")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".scene-wait, .battle-swoosh, html[data-route-sweep]")).toHaveCount(0);
};

test("Main shows the simplified crest and keeps classic wild shutters", async ({ page }) => {
  const fixture = await scene(page, { main: true });
  const intro = page.locator(".scene-opening");
  await expect(intro).toHaveAttribute("data-phase", "hold", { timeout: 15000 });
  await expect(intro).not.toContainText("Restoring your game");
  await expect(intro.locator(".seal-cover-top > path")).toHaveCount(1);
  await expect(intro.locator(".seal-cover-bottom > path")).toHaveCount(1);
  await expect(intro.locator(".seal-blade-left, .seal-blade-right")).toHaveCount(2);
  fixture.start();
  await openRoute(page);
  await expect(page.locator(".battle-swoosh.close i")).toHaveCount(8);
  fixture.enter();
  await destination(page);
});

test("Main still honors an explicit Classic motion preference", async ({ page }) => {
  const f = await scene(page, { main: true, classic: true });
  await expect(page.locator(".opening-animation img")).toBeVisible();
  await expect(page.locator(".capture-seal")).toHaveCount(0);
  f.start();
});
