import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function scene(page, { main = false, reduced = false, retry = false, hunt = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  if (hunt) save.player.teamIds = ["qa-0"];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const result = client.api("expedition", { region: "route-1", method: "land" });
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.addInitScript(({ main, guest, key }) => {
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
    localStorage.setItem("rivals.refreshed-motion.v1", "1");
    localStorage.setItem("rivals.motion", "full");
    window.sceneAnimations = [];
    document.addEventListener("animationstart", event => {
      if (/^(scene-|shutter-|hunt-shutter-|rivals-ball-)/.test(event.animationName)) window.sceneAnimations.push(event.animationName);
    });
  }, { main, guest: hunt ? save : null, key: GUEST_KEY });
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

test("Refreshed launch keeps classic wild shutters and starts them before the encounter returns", async ({ page }) => {
  const fixture = await scene(page);
  const intro = page.locator(".scene-opening");
  await expect(intro).toHaveAttribute("data-phase", "hold", { timeout: 15000 });
  await expect(intro).toContainText("Restoring your game");
  await expect(intro.locator(".capture-seal")).toBeVisible();
  await expect(intro.locator(".seal-blade-left, .seal-blade-right")).toHaveCount(2);
  await expect(intro.locator(".seal-blade-right")).toHaveCSS("opacity", "1");
  await expect(intro).toHaveCSS("transition-duration", "0.27s");
  await page.keyboard.press("Escape");
  expect(await intro.evaluate(el => el.matches(":modal"))).toBe(true);
  fixture.start();
  await openRoute(page);
  const shutter = page.locator(".battle-swoosh.close");
  await expect(shutter.locator("i")).toHaveCount(8);
  await expect(shutter.locator("i").first()).toHaveCSS("background-color", "rgb(11, 15, 16)");
  await expect(page.locator(".expedition-title-row")).toContainText("Route 1");
  await expect(page.locator(".scene-wait, .page-battle, html[data-route-sweep]")).toHaveCount(0);
  await page.touchscreen.tap(30, 30);
  expect(fixture.count()).toBe(1);
  fixture.enter();
  await destination(page);
  const played = await animations(page);
  expect(played.filter(x => x === "scene-arrive")).toHaveLength(1);
  expect(played).toEqual(expect.arrayContaining(["shutter-close", "shutter-open"]));
  expect(played).not.toContain("scene-sweep");
  expect(fixture.count()).toBe(1);
});

test("Refreshed: failure releases the route for a retry without snapshot support", async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  const fixture = await scene(page, { retry: true });
  fixture.start();
  const explore = await openRoute(page);
  fixture.enter();
  await expect(page.getByText("Retry this route.", { exact: true }).first()).toBeVisible();
  await expect(explore).toBeEnabled();
  await expect(page.locator(".scene-wait, html[data-route-sweep]")).toHaveCount(0);
  await page.evaluate(() => { document.startViewTransition = undefined; });
  await explore.tap();
  await destination(page);
  expect(await animations(page)).not.toContain("scene-sweep");
  expect(fixture.count()).toBe(2);
});

test("Real Reduce Motion takes priority over the legacy full-motion override", async ({ page }) => {
  const fixture = await scene(page, { reduced: true });
  await expect(page.locator(".opening-status")).toContainText("Restoring your game", { timeout: 15000 });
  fixture.start();
  await openRoute(page);
  await expect(page.locator(".scene-wait, .battle-swoosh")).toHaveCount(0);
  await expect(page.getByText("Preparing battle…", {exact:true})).toHaveCount(0);
  fixture.enter();
  await destination(page);
  expect(await animations(page)).toEqual([]);
});

test("Main remains Classic even when a Beta opt-in has been stored", async ({ page }) => {
  const fixture = await scene(page, { main: true });
  await expect(page.locator(".opening-animation img")).toBeVisible({ timeout: 15000 });
  fixture.start();
  fixture.enter();
  await openRoute(page);
  await destination(page);
  const played = await animations(page);
  expect(played).toEqual(expect.arrayContaining(["rivals-ball-refined", "shutter-close", "shutter-open"]));
  expect(played.some(x => x.startsWith("scene-"))).toBe(false);
});

test("An on-device Hunt uses the full shutter only on the first wild battle", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T16:00:00Z"));
  const fixture = await scene(page, { hunt: true });
  await openRoute(page);
  await destination(page);
  const id = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.encounter?.id, GUEST_KEY);
  const previous = await id();
  await page.locator(".move-grid").getByRole("button", { name: /Psychic/ }).tap();
  await expect.poll(async () => {
    const next = await id();
    return !!next && next !== previous;
  }, { timeout: 20000 }).toBe(true);
  await expect(page.locator("html")).not.toHaveAttribute("data-hunt-switch", /./);
  await destination(page);
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready", { timeout: 15000 });
  await expect(page.locator(".hunt-field-shutter")).toHaveCount(0);
  const played = await animations(page);
  expect(played).not.toContain("scene-sweep");
  expect(played.filter(x => x === "shutter-close")).toHaveLength(8);
  expect(played.filter(x => x === "shutter-open")).toHaveLength(8);
  expect(played.filter(x => x === "hunt-shutter-close")).toHaveLength(8);
  expect(played.filter(x => x === "hunt-shutter-open")).toHaveLength(8);
  expect(fixture.count()).toBe(0);
});

test("Shield Crest mirrors shell and sword movement and settles on its icon pose", async ({ page }) => {
  const fixture = await scene(page);
  const seal = page.locator(".capture-seal");
  await expect(seal).toBeVisible();
  const frames = await seal.evaluate(async logo => {
    const players = logo.getAnimations({ subtree: true });
    players.forEach(animation => animation.pause());
    await Promise.all(players.map(animation => animation.ready));
    const read = el => {
      const { transform, opacity } = getComputedStyle(el);
      const { a, b, c, d, e, f } = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      return { a, b, c, d, e, f, opacity: +opacity };
    };
    return [0, 130, 285, 407, 477, 550, 800].map(ms => {
      players.forEach(animation => { animation.currentTime = ms; });
      const { x, y, width, height } = logo.getBoundingClientRect();
      const logoCenter = { x: x + width / 2, y: y + height / 2 };
      const pivots = [".crest-button", ".crest-pulse", ".seal-blade-left", ".seal-blade-right"].map(selector => {
        const el = logo.querySelector(selector);
        const { x, y } = new DOMPoint(0, 0).matrixTransform(el.getScreenCTM());
        return { x, y };
      });
      return [
        read(logo), read(logo.querySelector(".seal-cover-top")), read(logo.querySelector(".seal-cover-bottom")),
        read(logo.querySelector(".seal-blade-left")), read(logo.querySelector(".seal-blade-right")), { logoCenter, pivots },
      ];
    });
  });
  for (const [logo, top, bottom, left, right, { logoCenter, pivots }] of frames) {
    const [button, pulse, leftPivot, rightPivot] = pivots;
    for (const pivot of [button, pulse]) {
      expect(pivot.x).toBeCloseTo(logoCenter.x, 1);
      expect(pivot.y).toBeCloseTo(logoCenter.y, 1);
    }
    expect((leftPivot.x + rightPivot.x) / 2).toBeCloseTo(logoCenter.x, 1);
    expect(leftPivot.y).toBeCloseTo(rightPivot.y, 1);
    expect(logo.e).toBeCloseTo(0);
    expect(logo.f).toBeCloseTo(0);
    expect(top.f).toBeCloseTo(-bottom.f);
    expect(top.e).toBeCloseTo(0);
    expect(bottom.e).toBeCloseTo(0);
    expect(top.opacity).toBeCloseTo(bottom.opacity);
    for (const axis of ["b", "c", "e"]) expect(left[axis]).toBeCloseTo(-right[axis]);
    for (const axis of ["a", "d", "f", "opacity"]) expect(left[axis]).toBeCloseTo(right[axis]);
  }
  expect(frames[1][1].f).toBeLessThan(-.3);
  expect(Math.abs(frames[2][3].b)).toBeGreaterThan(.02);
  expect(frames[6][3].e).toBeCloseTo(0);
  fixture.start();
});
