import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function delayStartup(page, outcome, pathToDelay = "/api/me") {
  const { store } = setup();
  const { player } = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "startup-fixture");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  });
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  let first = true;
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === pathToDelay && first) {
      first = false;
      await gate;
      if (outcome === "expired") return route.fulfill({ status: 401, json: { error: "Please sign in again." } });
      if (outcome === "malformed") return route.fulfill({ json: {} });
      if (outcome === "unavailable") return route.fulfill({ status: 503, json: { error: "Unavailable" } });
    }
    return route.fulfill({ json: path === "/api/me" ? player : path === "/api/battle" ? null : [] });
  });
  return resume;
}

for (const outcome of ["signed in", "expired"]) {
  const beta = outcome === "signed in";
  test(`one ${beta ? "Refreshed" : "Classic"} intro holds on slow launch, then opens ${outcome === "expired" ? "sign-in" : "Home"}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
    if (beta) {
      await page.addInitScript(() => {
        localStorage.setItem("rivals.update-channel.v1", "beta");
        localStorage.setItem("rivals.beta-access.v1", "fixture");
      });
      await page.route("**/app-update/**", route => route.abort());
    }
    const resume = await delayStartup(page, outcome);
    try {
      await page.goto("/");
      const intro = page.locator(".opening-animation");
      await expect(intro).toBeVisible();
      await expect(intro).toHaveClass(beta ? "opening-animation scene-opening" : "opening-animation");
      await expect(intro).toHaveAttribute("data-phase", "hold");
      await expect(page.locator(".loading-screen, .loading-mark, .opening-status, .pokeball-loading")).toHaveCount(0);
      await expect(intro.getByText("RIVALS", { exact: true })).toBeVisible();
      await expect(page.getByText("Opening Rivals…", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Restoring your game…", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
      resume();
      await expect(intro).toHaveCount(0);
      if (outcome === "expired") await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
      else await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    } finally {
      resume();
    }
  });
}

async function expectNoStartupOverlay(page) {
  // Keep the actual restore request pending long enough for the old 350 ms
  // restore indicator to have appeared.
  await page.waitForTimeout(500);
  await expect(page.getByText("Restoring your game…", { exact: true })).toHaveCount(0);
  await expect(page.locator(".opening-animation, .opening-status, .pokeball-loading, .loading-screen, .loading-mark, .app")).toHaveCount(0);
}

for (const path of ["/api/me", "/api/battle"]) {
  test(`Reduce Motion shows no startup loader while waiting for ${path} resolves`, async ({ page }) => {
    const landscape = path === "/api/battle";
    await page.setViewportSize(landscape ? { width: 568, height: 320 } : { width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: landscape ? "dark" : "light" });
    const resume = await delayStartup(page, "signed in", path);
    try {
      await page.goto("/");
      await expectNoStartupOverlay(page);
      resume();
      await expect(page.locator(".screen-home")).toBeVisible();
      await expect(page.locator(".opening-animation, .opening-status")).toHaveCount(0);
    } finally {
      resume();
    }
  });
}

test("turning on Reduce Motion during a held intro dismisses it without a loader", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const resume = await delayStartup(page, "signed in");
  try {
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveAttribute("data-phase", "hold");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expectNoStartupOverlay(page);
    resume();
    await expect(page.locator(".screen-home")).toBeVisible();
  } finally {
    resume();
  }
});

async function initLocalPlayer(page) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  save.player.trainerBattles.rival.done = [];
  await page.addInitScript(({ key, save }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  }, { key: GUEST_KEY, save });
}

test("a slow local save shows no loader and never contacts the game API", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await initLocalPlayer(page);
  let resume, calls = 0;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/api/**", route => { calls++; return route.abort(); });
  await page.route(/\/(?:src|assets)\/guest(?:-[\w-]+)?\.js(?:\?.*)?$/, async route => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expectNoStartupOverlay(page);
    resume();
    await expect(page.locator(".screen-home")).toBeVisible({ timeout: 10000 });
    await expect(page.locator(".opening-status")).toHaveCount(0);
    expect(calls).toBe(0);
  } finally {
    resume();
  }
});

for (const failure of ["unavailable", "malformed", "timeout"]) {
  test(`a startup ${failure} stops loading and retries without clearing the account`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 568, height: 320 });
    if (failure === "timeout") await page.clock.install();
    const resume = await delayStartup(page, failure);
    try {
      await page.goto("/");
      await expectNoStartupOverlay(page);
      if (failure === "timeout") await page.clock.fastForward(26000);
      else resume();
      await expect(page.getByRole("alert")).toContainText("Couldn’t restore your game");
      await expect(page.locator(".opening-status")).toHaveCount(0);
      const retry = page.getByRole("button", { name: "Try again", exact: true });
      await expect(retry).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".auth-panel")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Back to sign in" })).toBeInViewport({ ratio: 1 });
      await retry.tap();
      await expect(page.locator(".screen-home")).toBeVisible();
      await expect(page.locator(".opening-animation, .opening-status, .restore-failure")).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("rivals.token"))).toBe("startup-fixture");
    } finally {
      resume();
    }
  });
}

test("a failed local restore offers sign-in without overwriting the local save", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(key => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, "invalid-local-save");
  }, GUEST_KEY);
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Couldn’t open your local save");
  await expect(page.locator(".auth-panel")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to sign in" }).tap();
  await expect(page.getByRole("heading", { name: "Welcome back, Trainer." })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), GUEST_KEY)).toBe("invalid-local-save");
  expect(await page.evaluate(() => localStorage.getItem("rivals.mode"))).toBeNull();
});

test("sign-in after a failed account restore is independent of the old session", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const resume = await delayStartup(page, "unavailable", "/api/battle");
  let authorization;
  await page.route("**/api/auth?*", route => {
    authorization = route.request().headers().authorization;
    return route.fulfill({ json: { token: "startup-fixture" } });
  });
  resume();
  await page.goto("/");
  await page.getByRole("button", { name: "Back to sign in" }).tap();
  await page.locator('input[name="email"]').fill("fixture@example.test");
  await page.locator('input[name="password"]').fill("test-fixture-only");
  await page.getByRole("button", { name: "Continue adventure" }).tap();
  await expect(page.locator(".screen-home")).toBeVisible();
  expect(authorization).toBeUndefined();
});

test("Battles tap during the opaque intro cannot navigate away from Home", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await initLocalPlayer(page);
  await page.route("**/api/**", route => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const battles = page.locator('.bottom-nav [data-tab="friends"]');
  await expect(battles).toBeVisible();
  const tab = await battles.boundingBox();
  const point = [tab.x + tab.width / 2, tab.y + tab.height / 2];
  const intro = page.locator(".opening-animation");
  await expect(intro).toHaveAttribute("data-phase", "intro");
  await intro.evaluate(el => {
    window.launchHits = [];
    el.addEventListener("pointerdown", e => {
      window.launchHits.push([e.pointerType, el.dataset.phase, Number(getComputedStyle(el).opacity)]);
    });
  });
  await page.touchscreen.tap(...point);
  await expect(intro).toHaveCSS("opacity", "1");
  await page.screenshot({ path: info.outputPath("opaque.png"), scale: "css" });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement.closest(".app"))).toBe(false);
  await battles.evaluate(el => el.focus());
  await expect(battles).not.toBeFocused();
  await page.waitForFunction(() => {
    const el = document.querySelector('.opening-animation[data-phase="exit"]');
    return el && Number(getComputedStyle(el).opacity) < 1;
  }, null, { timeout: 4000 });
  await page.touchscreen.tap(...point);
  await page.mouse.click(...point);
  await page.screenshot({ path: info.outputPath("fade.png"), scale: "css" });
  await expect(intro).toHaveCount(0);
  const hits = await page.evaluate(() => window.launchHits);
  expect(hits).toEqual([
    ["touch", "intro", 1],
    ["touch", "exit", expect.any(Number)],
    ["mouse", "exit", expect.any(Number)],
  ]);
  expect(hits[2][2]).toBeGreaterThan(0);
  await expect(page.locator(".screen-home")).toBeVisible();
  await page.screenshot({ path: info.outputPath("handoff.png"), scale: "css" });
  await page.touchscreen.tap(...point);
  await expect(battles).toHaveAttribute("aria-current", "page");
});

test("sign-in fields stay out of focus until the intro hands off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 852, height: 393 });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const email = page.locator('.auth-panel input[name="email"]');
  await expect(email).toBeAttached();
  const intro = page.locator(".opening-animation");
  await expect(intro).toBeVisible();
  await email.evaluate(el => el.focus());
  await page.keyboard.type("blocked");
  await expect(email).not.toBeFocused();
  await expect(email).toHaveValue("");
  await expect(intro).toHaveCount(0);
  await email.tap();
  await expect(email).toBeFocused();
  await page.keyboard.type("after");
  await expect(email).toHaveValue("after");
});
