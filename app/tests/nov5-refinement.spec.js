import { test, expect } from "@playwright/test";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });
async function login(page) {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function area(page) {
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
}
async function wild(page) {
  await area(page);
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-entry-self",
    "ready",
    { timeout: 15000 },
  );
  await expect(
    page.getByRole("button", { name: "Catch · Throw Poké Ball", exact: true }),
  ).toBeEnabled();
}
test("known sightings open their Dex entry and return to the same location; regional cards are compact", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.pokedex.seen.push("rattata");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  const card = page.locator(".expedition-region").first();
  await expect(card).toContainText("Where the first 151 began");
  expect((await card.boundingBox()).height).toBeLessThan(150);
  for (const sprite of await card.locator(".region-starters img").all()) {
    let s = await sprite.boundingBox(),
      footer = await card.locator(".region-card-footer").boundingBox();
    expect(s.y + s.height).toBeLessThanOrEqual(footer.y);
    expect(s.width).toBeGreaterThan(60);
  }
  await page.screenshot({ path: "screenshots/nov5-regions.png" });
  await card.click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.locator(".area-sighting").filter({ hasText: "Rattata" }).click();
  await expect(page.locator(".dex-record")).toContainText("Rattata");
  await page
    .getByRole("button", { name: "Back to location", exact: true })
    .click();
  await expect(page.locator(".expedition-area-page")).toContainText("Route 1");
  await expect(page.locator(".area-sighting.undiscovered")).toBeDisabled();
});
test("Favorites edit lives in Bag and aligned Home supplies persist", async ({
  page,
}) => {
  await login(page);
  await expect(
    page.getByRole("button", { name: "Customize Bag counters" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await page.getByLabel("Supply slot 2", { exact: true }).selectOption("ultra");
  await page
    .getByRole("button", { name: "Close Favorites", exact: true })
    .click();
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await expect(page.locator(".home-supplies")).toContainText("Ultra Balls");
  const rows = await page
    .locator(".bag-item > b")
    .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().top));
  expect(Math.max(...rows) - Math.min(...rows)).toBeLessThan(1);
  await page.reload();
  await expect(page.locator(".home-supplies")).toContainText("Ultra Balls");
  await page.screenshot({ path: "screenshots/nov5-home.png" });
});
test("native audio route starts real playback requests, loops music and honors mute", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.nativeSounds = [];
    window.webkit = {
      messageHandlers: {
        rivalsAudio: {
          postMessage: async (d) => {
            window.nativeSounds.push(d);
            return { ok: true, duration: 0.1, outputVolume: 0.7 };
          },
        },
      },
    };
  });
  await login(page);
  await wild(page);
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.nativeSounds.some(
          (s) =>
            s.action === "play" &&
            s.path === "battle/mus_vs_wild.wav" &&
            s.loop,
        ),
      ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.nativeSounds.some(
          (s) => s.action === "play" && s.path.startsWith("cries/"),
        ),
      ),
    )
    .toBe(true);
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("button", { name: "Battle Settings", exact: true })
    .click();
  await page.getByRole("switch", { name: "Battle audio", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.nativeSounds.at(-1)?.action))
    .toBe("stopAll");
  await page.getByRole("switch", { name: "Battle audio", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.nativeSounds.some(
          (s) => s.action === "play" && s.path === "battle/se_ball_open.wav",
        ),
      ),
    )
    .toBe(true);
});
test("trainer precedes the Pokemon; successful duplicate catches rock then show stats without a toast", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    window.crypto.getRandomValues = (a) => {
      a.fill(10);
      return a;
    };
  });
  await area(page);
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-trainer-sendout",
    "self",
    { timeout: 15000 },
  );
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-entry-self",
    "ready",
  );
  await expect(
    page.getByRole("button", { name: "Catch · Throw Poké Ball", exact: true }),
  ).toBeEnabled();
  await page.evaluate(() => {
    window.crypto.getRandomValues = (a) => {
      a.fill(10);
      return a;
    };
  });
  await page
    .getByRole("button", { name: "Catch · Throw Poké Ball", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-capture-phase",
    "rocking",
  );
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-capture-rocks",
    "3",
  );
  await expect(
    page.getByRole("dialog", { name: "Pokémon caught", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".catch-stats")).toContainText("Sp. Defense");
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(page.locator(".catch-summary")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: "screenshots/nov5-caught.png" });
  await page
    .getByRole("button", { name: "Close catch summary", exact: true })
    .click();
  // Start a second encounter of the now-known species, guaranteeing a duplicate.
  const caught = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.guest.v1")).player.pokedex.caught,
  );
  expect(caught.length).toBeGreaterThan(1);
  await wild(page);
  await page
    .getByRole("button", { name: "Catch · Throw Poké Ball", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Pokémon caught", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".catch-summary")).toContainText("candy");
});
test("failed captures restore the Pokemon and use a top notification with a smooth exit", async ({
  page,
}) => {
  await login(page);
  await wild(page);
  await page.evaluate(() => {
    window.crypto.getRandomValues = (a) => {
      a.fill(99999);
      return a;
    };
  });
  await page
    .getByRole("button", { name: "Catch · Throw Poké Ball", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-capture-phase",
    "breakout",
  );
  await expect(page.locator(".toast")).toContainText("broke free");
  expect((await page.locator(".toast").boundingBox()).y).toBeLessThan(120);
  await expect(
    page.getByRole("dialog", { name: "Pokémon caught" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Dismiss notification", exact: true })
    .click();
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Catch · Throw Poké Ball", exact: true }),
  ).toBeEnabled();
});
test("landscape battle hides chrome, puts tabs below the fixed field and scrolls only controls", async ({
  page,
}) => {
  await login(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await wild(page);
  await expect(page.locator(".topbar")).toBeHidden();
  await expect(page.locator("main > .section-heading")).toBeHidden();
  const field = await page.locator(".battle-stage").boundingBox(),
    bar = await nav(page).boundingBox(),
    controls = await page.locator(".battle-controls").boundingBox();
  expect(bar.x).toBeLessThan(controls.x);
  expect(bar.x + bar.width).toBeLessThanOrEqual(controls.x);
  expect(bar.y).toBeGreaterThanOrEqual(field.y + field.height);
  expect(bar.y + bar.height).toBeLessThanOrEqual(393);
  await page.locator(".battle-controls").evaluate((n) => {
    n.scrollTop = 200;
  });
  expect((await page.locator(".battle-stage").boundingBox()).y).toBe(field.y);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: "screenshots/nov5-landscape.png" });
  await page.setViewportSize({ width: 393, height: 852 });
  await expect(page.locator("main > .section-heading")).toBeVisible();
});

test("back drag reveals inert parent, reverses without navigation, then completes cleanly", async ({
  page,
}) => {
  await login(page);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 130, y: 420 }],
  });
  for (const x of [150, 180, 210])
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: 421 }],
    });
  await expect(page.locator(".swipe-backdrop")).toHaveCount(1);
  await expect(page.locator(".swipe-backdrop")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  for (const x of [190, 160, 130])
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: 421 }],
    });
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".swipe-backdrop")).toHaveCount(0);
  await expect(page.locator(".values-hero")).toBeVisible();
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 130, y: 420 }],
  });
  for (const x of [160, 190, 220, 250, 290, 330])
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: 421 }],
    });
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
  await expect(page.locator(".pokemon-list")).toBeVisible();
  await expect(page.locator(".swipe-backdrop")).toHaveCount(0);
  await expect(page.locator("main")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, 0)",
  );
});

test("idle countdown keeps its original deadline during same-location active play", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.idleExpedition = {
      id: "concurrent-clock",
      region: "route-1",
      method: "land",
      startedAt: Date.now(),
      endsAt: Date.now() + 14400000,
      balls: 0,
      great: 0,
      ultra: 0,
      seed: 1234,
      team: d.player.party,
      conditions: {},
    };
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  // Close the automatic progress sheet by swiping its back action.
  const close = page
    .getByRole("button", {
      name: /Close expedition|Close summary|Close idle|Close progress|Close/i,
    })
    .first();
  await expect(close).toBeVisible();
  await close.click();
  await expect(page.locator(".modal-backdrop")).toHaveCount(0);
  const deadline = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.guest.v1")).player.idleExpedition
        .endsAt,
  );
  await wild(page);
  const clock = page.getByRole("timer", {
    name: "Idle time remaining",
    exact: true,
  });
  await expect(clock).toBeVisible();
  const first = await clock.textContent();
  await expect.poll(() => clock.textContent()).not.toBe(first);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.guest.v1")).player
          .idleExpedition.endsAt,
    ),
  ).toBe(deadline);
});
