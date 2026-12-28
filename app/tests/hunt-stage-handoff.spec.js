import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function enterHunt(page, { reduced = false, landscape = false, classic = false } = {}) {
  // Use the real battle engine and intercept only transport so the next
  // encounter can be withheld long enough to catch a transient old control.
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const player = save.player;
  Object.assign(player, {
    name: "Avery", trainerId: "qa-hunt-handoff", currentRegion: "kanto", regionsOpen: [],
    regionChampions: [], badges: [], master: 3, teamIds: ["qa-0"],
  });
  player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const initial = client.api("expedition", { region: "route-1", method: "land" });
  const nonShiny = JSON.parse(store.getItem(GUEST_KEY));
  nonShiny.player.encounter.shiny = false;
  initial.player.encounter.shiny = false;
  store.setItem(GUEST_KEY, JSON.stringify(nonShiny));
  let queued = [], requests = 0;
  if (landscape) await page.setViewportSize({ width: 852, height: 393 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: reduced ? "reduce" : "no-preference" });
  // Isolate the synthetic encounter from live seasonal events.
  await page.clock.install({ time: new Date("2026-12-10T16:00:00Z") });
  await page.addInitScript(classic => {
    localStorage.setItem("rivals.token", "fixture-hunt-token");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.refreshed-motion.v1", classic ? "0" : "1");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    localStorage.setItem("rivals.welcome.v1:qa-hunt-handoff", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "trainers", "battle", "battle-shortcut", "friends"]));
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({
      battleSpeed: 3, textSpeed: "instant", catchShortcut: "master", muteByDefault: true,
    }));
  }, classic);
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.slice(5);
    if (path === "expedition") {
      requests++;
      const allowed = await new Promise(resolve => queued.push(resolve));
      if (!allowed) return route.fulfill({ status: 503, json: { error: "Test connection interrupted." } });
    }
    const wrapped = (obj) => obj && { ...obj, guest: false, simulated: false };
    if (path === "me") return route.fulfill({ json: wrapped(client.api("me")) });
    if (path === "battle") return route.fulfill({ json: initial.battle });
    if (path === "catch" || path === "move" || path === "expedition") {
      const data = client.api(path, req.postDataJSON());
      return route.fulfill({ json: { ...data, player: wrapped(data.player) } });
    }
    if (path === "health") return route.fulfill({ json: { apiVersion: 1 } });
    if (path === "alerts") return route.fulfill({ json: { requests: [], outgoing: [], challenges: [], friends: [] } });
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true");
  await expect(panel(page)).not.toHaveAttribute("inert", "");
  await expect(page.getByRole("button", { name: "Master Ball, 3 remaining", exact: true })).toBeEnabled();
  return {
    get requests() { return requests; },
    release(allowed = true) {
      expect(queued).toHaveLength(1);
      queued.shift()(allowed);
    },
    releaseAll() { queued.splice(0).forEach(resolve => resolve(false)); },
  };
}

const panel = page => page.locator(".battle-controls");
const ball = (page, n) => page.getByRole("button", { name: `Master Ball, ${n} remaining`, exact: true });

test("a slow Hunt keeps the same visible controls and covers the field and dialogue but not the controls", async ({ page }) => {
  const fixture = await enterHunt(page, { classic: true });
  const controls = panel(page);
  const before = await controls.locator(".battle-tabs button").first().evaluate(el => {
    el.dataset.handoffFixture = "original";
    return [el.textContent, getComputedStyle(el).opacity, el.getBoundingClientRect().height];
  });
  try {
    await ball(page, 3).click();
    await expect.poll(() => fixture.requests).toBe(1);
    const shutter = page.locator(".hunt-field-shutter");
    await expect(shutter).toHaveClass(/close/);
    await expect(shutter.locator("i")).toHaveCount(8);
    const field = await page.locator(".battle-field").boundingBox();
    const cover = await shutter.boundingBox();
    const message = await page.locator(".battle-message").boundingBox();
    const tray = await panel(page).boundingBox();
    for (const k of ["x", "y", "width"]) expect(cover[k]).toBeCloseTo(field[k], 0);
    expect(cover.y + cover.height).toBeCloseTo(message.y + message.height, 0);
    expect(cover.x + cover.width <= tray.x + 1 || cover.y + cover.height <= tray.y + 1).toBe(true);
    await expect(page.locator(".battle-swoosh")).toHaveCount(0);
    await expect(shutter).toHaveCSS("pointer-events", "none");
    await expect(controls).toBeVisible();
    await expect(controls).toHaveAttribute("inert", "");
    const fight = controls.locator(".battle-tabs button").first();
    await expect(fight).toHaveAttribute("data-handoff-fixture", "original");
    expect(await fight.evaluate(el => [el.textContent, getComputedStyle(el).opacity, el.getBoundingClientRect().height])).toEqual(before);
    await fight.focus();
    expect(await fight.evaluate(el => el === document.activeElement)).toBe(false);
    // The visible but inert button receives neither taps nor a keyboard action.
    const visibleBall = controls.locator(".battle-shortcut").first();
    const ballBounds = await visibleBall.boundingBox();
    await page.mouse.click(ballBounds.x + ballBounds.width / 2, ballBounds.y + ballBounds.height / 2);
    const capture = process.env.HUNT_STAGE_PREVIEW;
    if (capture) {
      await shutter.evaluate(el => {
        for (const a of el.getAnimations({ subtree: true })) { a.pause(); a.currentTime = 84; }
      });
      await page.screenshot({ path: capture + "/Hunt-Dialogue-Wipe.png", scale:"css" });
      await shutter.evaluate(el => { for (const a of el.getAnimations({ subtree: true })) { a.finish(); } });
    }
    await page.waitForTimeout(3300);
    await expect(controls).toBeVisible();
    await expect(controls).toHaveAttribute("inert", "");
    expect(fixture.requests).toBe(1);
    fixture.release();
    await expect(ball(page, 2)).toBeEnabled({ timeout: 12000 });
    await expect(controls).not.toHaveAttribute("inert", "");
    await expect(shutter).toHaveCount(0);
    await expect(fight).toHaveAttribute("data-handoff-fixture", "original");
    if (capture) await page.screenshot({ path: capture + "/Hunt-Dialogue-Ready.png", scale:"css" });
    // The next rapid catch is an independent handoff with the same mounted tray.
    await ball(page, 2).click();
    await expect.poll(() => fixture.requests).toBe(2);
    fixture.release();
    await expect(ball(page, 1)).toBeEnabled({ timeout: 12000 });
    await expect(fight).toHaveAttribute("data-handoff-fixture", "original");
    await expect(shutter).toHaveCount(0);
    expect(fixture.requests).toBe(2);
  } finally { fixture.releaseAll(); }
});

test("Reduce Motion skips the wipe; failure keeps controls and offers Retry", async ({ page }) => {
  const fixture = await enterHunt(page, { reduced: true });
  try {
    await ball(page, 3).click();
    await expect.poll(() => fixture.requests).toBe(1);
    await expect(page.locator(".hunt-field-shutter, .battle-swoosh")).toHaveCount(0);
    fixture.release(false);
    const retry = page.getByRole("region", { name: "Hunt paused" });
    await expect(retry.getByText("Test connection interrupted.")).toBeVisible();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toHaveAttribute("inert", "");
    await retry.getByRole("button", { name: "Retry encounter" }).click();
    await expect.poll(() => fixture.requests).toBe(2);
    fixture.release();
    await expect(retry).toHaveCount(0);
    await expect(ball(page, 2)).toBeEnabled({ timeout: 12000 });
    await expect(panel(page)).not.toHaveAttribute("inert", "");
    await expect(page.locator(".hunt-field-shutter, .battle-swoosh")).toHaveCount(0);
  } finally { fixture.releaseAll(); }
});

test("landscape shortcuts stay visible and inactive while the field and dialogue wipe", async ({ page }) => {
  const fixture = await enterHunt(page, { landscape: true });
  try {
    const shortcuts = page.locator(".battle-heading-actions .landscape-quick-actions");
    await expect(shortcuts).toBeVisible();
    await ball(page, 3).click();
    await expect.poll(() => fixture.requests).toBe(1);
    await expect(shortcuts).toBeVisible();
    await expect(shortcuts).toHaveAttribute("inert", "");
    await expect(panel(page)).toBeVisible();
    const shutter = page.locator(".hunt-field-shutter");
    const field = await page.locator(".battle-field").boundingBox();
    const cover = await shutter.boundingBox();
    const message = await page.locator(".battle-message").boundingBox();
    const tray = await panel(page).boundingBox();
    for (const k of ["x", "y", "width"]) expect(cover[k]).toBeCloseTo(field[k], 0);
    expect(cover.y + cover.height).toBeCloseTo(message.y + message.height, 0);
    expect(cover.x + cover.width <= tray.x + 1 || cover.y + cover.height <= tray.y + 1).toBe(true);
    fixture.release();
    await expect(ball(page, 2)).toBeEnabled({ timeout: 12000 });
    await expect(shortcuts).not.toHaveAttribute("inert", "");
    await expect(shutter).toHaveCount(0);
  } finally { fixture.releaseAll(); }
});
