import { test, expect } from "@playwright/test";
const user = () => `Trainer${Date.now().toString(36)}`;
async function openArea(page, name = "Viridian Forest") {
  const region = page
    .locator(".expedition-region")
    .filter({ hasText: "Kanto" });
  if (await region.isVisible()) await region.click();
  const back = page.getByRole("button", { name: "Back to Kanto", exact: true });
  if (await back.isVisible()) await back.click();
  await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
}
async function openSettings(page) {
  if (
    !(await page
      .getByRole("button", { name: "Settings", exact: true })
      .isVisible())
  )
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Battles", exact: true })
      .click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function register(page, name) {
  await page.goto("/");
  await page.getByLabel("Trainer name", { exact: true }).fill(name);
  await page.getByLabel("Password", { exact: true }).fill("test-password-1234");
  await page.getByRole("button", { name: "Begin your adventure" }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
}
async function noOverflow(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("phone flow: account, saved party, expedition, wild turn, bag and portrait/landscape", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 393, height: 852 });
  const name = user();
  await register(page, name);
  await noOverflow(page);
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/home-phone.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: "Pokémon", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "My Pokémon", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.locator(".pokemon-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.getByText("Overgrow", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Manage moves", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Tackle");
  await page.getByRole("button", { name: "Close details" }).click();
  await page.getByRole("button", { name: "Train", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("25 XP");
  await page.getByRole("button", { name: "Close details" }).click();
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/collection-phone.png",
    fullPage: false,
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/expeditions-phone.png",
    fullPage: false,
  });
  await page
    .getByRole("button", { name: /^Explore .* · 1 ticket$/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Into the tall grass." }),
  ).toBeVisible();
  await expect(page.locator(".battle-canvas canvas")).toBeVisible();
  await page.getByRole("button", { name: /^Tackle Normal PP/ }).click();
  await expect(page.locator(".turn-badge")).toHaveText("TURN 2");
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await expect(page.getByRole("button", { name: /Basic ball/ })).toBeVisible();
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/battle-phone.png",
    fullPage: false,
  });
  await noOverflow(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/battle-landscape.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: "Run" }).click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("two iPhone players, rental consent, sprite switching and rewards", async ({
  browser,
}) => {
  const ctx1 = await browser.newContext({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    }),
    ctx2 = await browser.newContext({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    });
  const a = await ctx1.newPage(),
    b = await ctx2.newPage();
  const host = user() + "A",
    guest = user() + "B";
  await register(a, host);
  await a.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/home-iphone.png",
    fullPage: false,
  });
  await a.getByRole("button", { name: "Battles", exact: true }).click();
  await a.getByRole("button", { name: /Rental battle Equal/ }).click();
  await a.getByRole("button", { name: "Create challenge" }).click();
  const code = await a.locator(".room-card code").textContent();
  await a.getByRole("button", { name: "Agree to rentals" }).click();
  await expect(
    a.getByText("1/2 trainers accepted the rental rules."),
  ).toBeVisible();
  await register(b, guest);
  await b
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Battles" })
    .click();
  await b.getByLabel("Challenge code").fill(code);
  await b.getByRole("button", { name: "Join challenge" }).click();
  await expect(
    b.getByText("1/2 trainers accepted the rental rules."),
  ).toBeVisible();
  await b.getByRole("button", { name: "Agree to rentals" }).click();
  await expect(
    b.getByRole("heading", { name: "Friend battle", exact: true }),
  ).toBeVisible();
  await a.getByRole("button", { name: "Enter battle" }).click();
  await expect(a.locator(".hp-panel.ally")).toContainText("50");
  await a.getByRole("button", { name: /^Growth PP/ }).click();
  await expect(a.getByText("Your move is locked.")).toBeVisible();
  await b.getByRole("button", { name: /^Growth PP/ }).click();
  await expect(a.locator(".turn-badge")).toHaveText("TURN 2");
  const backLoaded = a.waitForResponse(
    (r) =>
      r.url().endsWith("/sprites/gen3-back/charmander.png") &&
      r.status() === 200,
  );
  await a
    .locator(".battle-tabs")
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await a.getByRole("button", { name: /^Charmander/ }).click();
  await b.getByRole("button", { name: /^Growth PP/ }).click();
  await expect(a.locator(".hp-panel.ally")).toContainText("Charmander");
  await backLoaded;
  await a.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/battle-iphone.png",
    fullPage: false,
  });
  await a.getByRole("button", { name: "Forfeit battle" }).click();
  await a.getByRole("button", { name: "Leave battle", exact: true }).click();
  await expect(
    b.getByRole("heading", { name: "A well-earned victory." }),
  ).toBeVisible();
  await ctx1.close();
  await ctx2.close();
});

test("guest needs no account or API and resumes local progress and battles", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (req) => {
    if (new URL(req.url()).pathname.startsWith("/api/"))
      requests.push(req.url());
  });
  await page.route("**/api/**", (route) => route.abort());
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await expect(page.getByLabel("Trainer name", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  await page.locator(".starter").filter({ hasText: "Bulbasaur" }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page
    .getByRole("button", { name: /^Explore .* · 1 ticket$/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Into the tall grass." }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Growl PP/ }).click();
  await expect(page.locator(".turn-badge")).toHaveText("TURN 2");
  await expect(page.getByRole("button", { name: /^Growl PP/ })).toBeEnabled();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rivals.guest.v1")),
  );
  expect(saved.player.tickets).toBe(6);
  expect(saved.player.party[0].species).toBe("Bulbasaur");
  expect(saved.battle.state.turn).toBe(2);
  // The turn badge updates before the HP impact animation completes.
  const mon = saved.battle.state.sides[0].pokemon[0];
  const hp = `${mon.status ? `${mon.status.toUpperCase()} · ` : ""}${mon.hp} / ${mon.maxhp}`;
  await expect(page.locator(".hp-panel.ally footer")).toHaveText(hp);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(".turn-badge")).toHaveText("TURN 2");
  await expect(page.locator(".hp-panel.ally footer")).toHaveText(hp);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Battles", exact: true })
    .click();
  await expect(
    page.getByText("Guest mode is solo and stays on this device.", {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Use an account", exact: true })
    .click();
  await expect(page.getByLabel("Trainer name", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page.getByRole("button", { name: "Continue guest adventure" }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player.tickets,
    ),
  ).toBe(6);
  await page.getByRole("button", { name: "Trainer account" }).click();
  await expect(page.locator(".trainer-id")).toContainText("On this device");
  await expect(page.locator(".trainer-id")).toContainText("Local");
  await page.screenshot({
    path: "../../outputs/pokemon-rivals/screenshots/guest-account-phone.png",
    fullPage: false,
  });
  expect(requests).toEqual([]);
});

test("local dashboard and box party transfers persist", async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("timer", { name: /Tickets refresh/ }),
  ).toBeVisible();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key));
    data.player.party.push({
      ...data.player.party[0],
      id: "box-test-pidgey",
      species: "Pidgey",
    });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await page.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await expect(page.locator(".box-slot")).toHaveCount(30);
  await page
    .getByRole("button", { name: "Pidgey, level 5, stored", exact: true })
    .click();
  await page.getByRole("button", { name: "Add to party", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Select party Pidgey", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Move to box", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pidgey, level 5, stored", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Select party Bulbasaur", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Move to box", exact: true }),
  ).toBeDisabled();
  await noOverflow(page);
  await page.screenshot({ path: "screenshots/box-phone.png", fullPage: false });
  await page.reload();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.guest.v1")).player.teamIds
          .length,
    ),
  ).toBe(1);
});

test("accessible presentation keeps navigation usable with larger text and reduced effects", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page.evaluate(() => (document.documentElement.style.fontSize = "20px"));
  await noOverflow(page);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  for (const button of await nav.getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page);
  await expect(
    page.getByRole("heading", { name: "Expeditions", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await expect(
    page.getByRole("timer", { name: /Tickets refresh/ }),
  ).toBeVisible();
  await noOverflow(page);
});

test("appearance persists and map routes use the real expedition flow", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page.getByRole("button", { name: /App Theme/ }).click();
  await page
    .getByRole("group", { name: "Appearance", exact: true })
    .getByRole("button", { name: "Dark", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await openArea(page, "Mt. Moon");
  await page
    .getByRole("button", { name: "Explore Mt. Moon · 1 ticket", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Into the tall grass." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.guest.v1")).player
          .expeditionLocation,
    ),
  ).toBe("cave");
});

test("full Pokémon values, native haptic dispatch and both attack animations", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.hapticCalls = 0;
    window.webkit = {
      messageHandlers: {
        rivalsHaptic: { postMessage: () => window.hapticCalls++ },
      },
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await page.getByRole("button", { name: "Pokémon", exact: true }).click();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.locator(".pokemon-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "IV", exact: true }),
  ).toBeVisible();
  const hp = await page
    .locator(".pokemon-values tbody tr")
    .first()
    .locator("td")
    .first()
    .innerText();
  const expectedHP = await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("rivals.guest.v1")).player
      .party[0];
    return (
      Math.floor(
        ((90 + c.ivs.hp + Math.floor((c.evs.hp || 0) / 4)) * c.level) / 100,
      ) +
      c.level +
      10
    );
  });
  expect(Number(hp)).toBe(expectedHP);
  await expect(
    page.getByRole("heading", { name: "Evolution requirements" }),
  ).toBeVisible();
  await expect(page.getByText("Ivysaur", { exact: true })).toBeVisible();
  await page.locator(".species-learnset summary").click();
  await expect(page.locator(".species-learnset")).toContainText("Solar Beam");
  await expect(
    page.getByRole("link", { name: "Gen III moves" }),
  ).toHaveAttribute("href", "https://pokemondb.net/pokedex/bulbasaur/moves/3");
  await noOverflow(page);
  await page.screenshot({
    path: "screenshots/pokemon-full-values.png",
    fullPage: false,
  });
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Explore Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.locator(".battle-canvas canvas")).toBeVisible();
  await page.getByRole("button", { name: /^Tackle Normal PP/ }).click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-animation-count",
    "2",
    { timeout: 10000 },
  );
  expect(await page.evaluate(() => window.hapticCalls)).toBeGreaterThan(3);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(".battle-canvas canvas")).toBeVisible();
  await expect(page.locator(".battle-canvas")).not.toHaveAttribute(
    "data-animation-count",
    /./,
  );
});

test("compact Home, palette persistence, owned-species tracking and research work offline", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key));
    data.player.party.push({
      id: "tracked-pika",
      species: "Pikachu",
      level: 5,
      xp: 0,
      shiny: false,
    });
    data.player.teamIds.push("tracked-pika");
    data.player.research = 20;
    data.player.huntCatches = { Pikachu: 15 };
    data.player.huntChain = { species: "Pikachu", count: 20 };
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(
    page.locator(".ticket-summary,.location-summary,.home-shortcuts"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "My Pokémon", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("timer", { name: /Tickets refresh/ }),
  ).toBeVisible();
  await expect(
    page.locator(".tracked-hunt select,.research-summary select"),
  ).toHaveCount(0);
  await expect(page.locator(".tracked-hunt button")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Pokemon Chain", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Collection", exact: true }),
  ).toHaveClass("active");
  // The seeded Pokémon is in the party; collection exposes both storage areas.
  const tracked = page.getByRole("button", {
    name: "Select party Pikachu",
    exact: true,
  });
  await tracked.click();
  await tracked.click();
  await page.getByRole("button", { name: "Track", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Track", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Train", exact: true }).click();
  await page
    .getByRole("button", { name: "Train · 10 points", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "10 research points available",
  );
  await page
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Home", exact: true })
    .click();
  await expect(page.locator(".chain-count b")).toHaveText("0");
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key));
    data.player.huntChain = { species: "Pikachu", count: 20 };
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(page.locator(".chain-count b")).toHaveText("20");
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key));
    data.player.huntChain.count = 40;
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(page.locator(".chain-count b")).toHaveText("40");
  await page
    .getByRole("button", { name: "Pokemon Chain", exact: true })
    .click();
  const chainDialog = page.getByRole("dialog", {
    name: "Pokemon Chain",
    exact: true,
  });
  await expect(chainDialog).toContainText("Pikachu");
  await expect(chainDialog).toContainText("40 Pokémon caught in this chain");
  await expect(chainDialog).not.toContainText(/1\/|48\.7|odds|formula/i);
  await page.screenshot({
    path: "screenshots/pokemon-chain-details.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(chainDialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Pokemon Chain", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Pokemon Chain", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Change tracked Pokémon", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Collection", exact: true }),
  ).toHaveClass("active");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Home", exact: true })
    .click();
  await expect(page.locator(".chain-count b")).toHaveText("40");

  await expect(page.locator(".research-summary")).toContainText("10 points");
  expect(
    (await page.locator(".chain-card-v2").boundingBox()).height,
  ).toBeLessThan(260);
  expect(
    (await page.locator(".research-summary").boundingBox()).height,
  ).toBeLessThan(180);
  const p = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(p.party.find((c) => c.id === "tracked-pika").xp).toBe(25);
  expect(p.huntTarget).toBe("Pikachu");
  await openSettings(page);
  await page.getByRole("button", { name: "App Theme", exact: false }).click();
  for (const mode of ["Dark", "Light"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    for (const palette of ["Emerald", "Ocean", "Amethyst", "Sunset"]) {
      await page.getByRole("button", { name: palette, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-palette",
        palette.toLowerCase(),
      );
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("button", { name: "Home", exact: true })
        .click();
      await noOverflow(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.screenshot({
        path: `screenshots/home-${palette.toLowerCase()}-${mode.toLowerCase()}.png`,
      });
      await openSettings(page);
      await page
        .getByRole("button", { name: "App Theme", exact: false })
        .click();
    }
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "sunset");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Battles", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Practice battle", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Explore Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.locator(".hp-panel.enemy")).toContainText("Pikachu");
});

test("private hunt odds, tap-through party details, compact expeditions and battle dialogue/audio", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.cries = [];
    window.addEventListener("rivals:cry", (e) =>
      window.cries.push(e.detail.species),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText(
    /shiny odds|1\/2,?048|1\/100|48\.7|bonus rolls/i,
  );
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await expect(page.locator(".pokemon-detail-page")).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.locator(".pokemon-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.locator(".pokemon-detail-page")).not.toContainText(
    /odds|1\/2,?048|1\/100|bonus rolls/i,
  );
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await expect(page.locator(".pokemon-detail-page")).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  await expect(page.locator(".kanto-location")).toHaveCount(53);
  await expect(page.locator(".journey-encounters")).toHaveCount(0);
  await expect(page.locator(".kanto-locations")).not.toContainText(
    /Pikachu|Caterpie|Poliwag|Zubat|Clefairy/,
  );
  for (const card of await page.locator(".kanto-location").all())
    expect((await card.boundingBox()).height).toBeLessThan(160);
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Explore Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.locator(".battle-canvas canvas")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.cries.includes("bulbasaur")))
    .toBe(true);
  await expect(
    page.getByRole("button", { name: "Battle audio", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^Tackle Normal PP/ }).click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-animation-count",
    /^[12]$/,
  );
  for (const viewport of [
    { width: 393, height: 852 },
    { width: 852, height: 393 },
  ]) {
    await page.setViewportSize(viewport);
    await noOverflow(page);
    const message = await page.locator(".battle-message").boundingBox(),
      field = await page.locator(".battle-field").boundingBox();
    expect(message.y).toBeGreaterThanOrEqual(field.y + field.height - 1);
    for (const panel of await page.locator(".hp-panel").all()) {
      const b = await panel.boundingBox();
      expect(b.y + b.height).toBeLessThanOrEqual(message.y + 1);
    }
    await page.screenshot({
      path: `screenshots/emerald-battle-${viewport.width}.png`,
      fullPage: false,
    });
  }
  await openSettings(page);
  await page
    .getByRole("switch", { name: "Battle audio", exact: true })
    .uncheck();
  await expect(
    page.getByRole("switch", { name: "Battle audio", exact: true }),
  ).not.toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem("rivals.battleAudio")),
  ).toBe("off");
  expect(errors).toEqual([]);
});

test("Home header, full-page details and two-tap touch drag/drop storage", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start expedition", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".mobile-brand .trainer-name")).toHaveText(
    "Guest · Lv. 1",
  );
  const brand = await page.locator(".mobile-brand strong").boundingBox(),
    name = await page.locator(".brand-trainer-name").boundingBox();
  expect(name.y).toBeGreaterThanOrEqual(brand.y + brand.height);
  const ticket = await page
      .locator(".header-tickets .ticket-pill")
      .boundingBox(),
    timer = await page
      .getByRole("timer", { name: /Tickets refresh/ })
      .boundingBox();
  expect(
    Math.abs(ticket.x + ticket.width / 2 - (timer.x + timer.width / 2)),
  ).toBeLessThan(2);
  await page.screenshot({ path: "screenshots/header-home-iphone.png" });
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key));
    d.player.party.push(
      { id: "drag-pika", species: "Pikachu", level: 5, xp: 0, shiny: false },
      { id: "drag-pidgey", species: "Pidgey", level: 5, xp: 0, shiny: false },
    );
    d.player.teamIds.push("drag-pidgey");
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await page.locator(".pokemon-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.locator(".pokemon-detail-page")).toBeVisible();
  await expect(page.locator(".pokemon-list")).toHaveCount(0);
  expect(
    await page
      .locator(".pokemon-detail-page")
      .evaluate((el) => getComputedStyle(el).position),
  ).toBe("static");
  await page.screenshot({ path: "screenshots/pokemon-detail-full-page.png" });
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await expect(page.locator(".pokemon-list")).toBeVisible();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  const pika = page.getByRole("button", {
    name: "Pikachu, level 5, stored",
    exact: true,
  });
  await pika.tap();
  await expect(pika).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("table")).toHaveCount(0);
  await pika.tap();
  await expect(page.locator(".pokemon-detail-page")).toBeVisible();
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await expect(pika).toHaveAttribute("aria-pressed", "true");
  const session = await page.context().newCDPSession(page);
  async function touchDrag(source, target) {
    await source.scrollIntoViewIfNeeded();
    const a = await source.boundingBox(),
      b = await target.boundingBox();
    const from = { x: a.x + a.width / 2, y: a.y + a.height / 2 },
      to = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [from],
    });
    for (let i = 1; i <= 12; i++)
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          {
            x: from.x + ((to.x - from.x) * i) / 12,
            y: from.y + ((to.y - from.y) * i) / 12,
          },
        ],
      });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  await touchDrag(
    pika,
    page.locator('[data-storage-zone="party"][data-storage-index="2"]'),
  );
  const partyPika = page.getByRole("button", {
    name: "Select party Pikachu",
    exact: true,
  });
  await expect(partyPika).toBeVisible();
  await expect(page.locator(".pokemon-detail-page")).toHaveCount(0);
  await touchDrag(
    partyPika,
    page.locator('[data-storage-zone="box"][data-storage-index="12"]'),
  );
  await expect(
    page.locator('[data-storage-zone="box"][data-storage-index="12"]'),
  ).toHaveAttribute("aria-label", "Pikachu, level 5, stored");
  await expect(page.locator(".storage-drag-ghost")).toHaveCount(0);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await expect(
    page.locator('[data-storage-zone="box"][data-storage-index="12"]'),
  ).toHaveAttribute("aria-label", "Pikachu, level 5, stored");
  await noOverflow(page);
  await page.screenshot({ path: "screenshots/box-touch-drag-iphone.png" });
});

test("idle expedition progress, same-location active play, completion and summary persistence stay offline", async ({
  page,
}) => {
  const requests = [];
  await page.route("**/api/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Idle Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  const setup = page.getByRole("dialog", {
    name: "Plan idle expedition",
    exact: true,
  });
  await expect(setup).toContainText("Your chain is at risk");
  await setup.getByLabel("Poké Balls", { exact: true }).fill("5");
  await setup
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  const progress = page.getByRole("dialog", {
    name: "Progress Summary",
    exact: true,
  });
  await expect(progress).toContainText("Results are calculated");
  await page.screenshot({
    path: "screenshots/idle-progress-portrait.png",
    animations: "disabled",
  });
  await noOverflow(page);
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(before.tickets).toBe(6);
  expect(before.balls).toBe(5);
  await page
    .getByRole("button", { name: "Close expedition summary", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Explore Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Into the tall grass.", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  let current = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(current.tickets).toBe(5);
  expect(current.idleExpedition.endsAt).toBe(before.idleExpedition.endsAt);
  await page.reload();
  await expect(progress).toBeVisible();
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
  await page.screenshot({
    path: "screenshots/idle-progress-landscape.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Close expedition summary", exact: true })
    .click();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      save = JSON.parse(localStorage.getItem(key));
    save.player.idleExpedition.startedAt -= 14400001;
    save.player.idleExpedition.endsAt -= 14400001;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.reload();
  const summary = page.getByRole("dialog", {
    name: "Expedition Summary",
    exact: true,
  });
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("Research earned");
  await expect(summary).not.toContainText(/1\/2048|48\.7|shiny odds/i);
  await page.screenshot({
    path: "screenshots/idle-completed-portrait.png",
    animations: "disabled",
  });
  current = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(current.idleExpedition).toBeNull();
  expect(current.idleSummary.encounters.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(summary).toHaveCount(0);
  await page.reload();
  await expect(summary).toHaveCount(0);
  expect(
    (
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
      )
    ).research,
  ).toBe(current.research);
  expect(requests).toEqual([]);
});

test("resolved idle shiny catches are highlighted on reopening without a notification permission prompt", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Idle Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Progress Summary", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key)),
      p = data.player,
      s = p.idleExpedition;
    p.huntTarget = "Pikachu";
    p.huntChain = { species: "Pikachu", count: 40 };
    s.id = "shiny-fixture";
    s.seed = 4710;
    s.team[0].xp = 0;
    s.team[0].ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    s.team[0].nature = "Serious";
    s.startedAt -= 14400001;
    s.endsAt -= 14400001;
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  const summary = page.getByRole("dialog", {
    name: "Expedition Summary",
    exact: true,
  });
  await expect(
    summary.getByRole("heading", { name: "Shiny caught!", exact: true }),
  ).toBeVisible();
  await expect(summary.locator(".idle-shinies")).toContainText("Pikachu");
  const encountered = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.guest.v1")).player.idleSummary
        .encounters,
  );
  await expect(summary.locator(".idle-encounters li")).toHaveCount(
    encountered.length,
  );
  await expect(summary.locator(".idle-encounters svg[role=img]")).toHaveCount(
    encountered.length,
  );
  await expect(
    summary
      .locator(".idle-encounters")
      .getByRole("img", { name: "Shiny Pikachu", exact: true }),
  ).toBeVisible();
  for (let i = 0; i < encountered.length; i++) {
    await expect(summary.locator(".idle-encounters li").nth(i)).toContainText(
      `Lv. ${encountered[i].level}`,
    );
    await expect(summary.locator(".idle-encounters li").nth(i)).toContainText(
      encountered[i].result,
    );
  }

  await summary.locator(".idle-encounter-history").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "screenshots/idle-encounter-sprites.png",
    animations: "disabled",
  });
  await page.screenshot({
    path: "screenshots/idle-shiny-summary.png",
    animations: "disabled",
  });
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(saved.party.some((c) => c.species === "Pikachu" && c.shiny)).toBe(
    true,
  );
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.reload();
  await expect(summary).toHaveCount(0);
});

test("Settings drills into ten themes and six icons; Simulated supplies and instant idle stay isolated", async ({
  page,
}) => {
  const requests = [];
  await page.route("**/api/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Simulated", exact: true }).click();
  await expect(page.getByLabel("Trainer name", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Play simulated", exact: true })
    .click();
  await expect(page.locator(".ticket-pill").first()).toContainText("∞");
  await openSettings(page);
  await expect(
    page.getByRole("heading", { name: "Trainer ID", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".trainer-id")).toContainText("Simulated");
  await expect(
    page.getByRole("group", { name: "Appearance", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /App Theme/ }).click();
  const colors = page.getByRole("group", { name: "Color theme", exact: true }),
    icons = page.getByRole("group", { name: "App icons", exact: true });
  await expect(colors.getByRole("button")).toHaveCount(10);
  await expect(icons.getByRole("button")).toHaveCount(6);
  for (const mode of ["Light", "Dark"]) {
    await page
      .getByRole("group", { name: "Appearance", exact: true })
      .getByRole("button", { name: mode, exact: true })
      .click();
    for (const name of [
      "Emerald",
      "Ocean",
      "Amethyst",
      "Sunset",
      "Ruby",
      "Rose",
      "Amber",
      "Mint",
      "Slate",
      "Midnight",
    ]) {
      await colors.getByRole("button", { name, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-palette",
        name.toLowerCase(),
      );
    }
  }
  await icons.getByRole("button", { name: "Squirtle", exact: true }).click();
  await expect(
    icons.getByRole("button", { name: "Squirtle", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    /app-icons\/squirtle.png/,
  );
  await page.screenshot({
    path: "screenshots/settings-app-theme.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Back to Settings", exact: true })
    .click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  const detail = page.getByRole("region", {
    name: "Pokémon details page",
    exact: true,
  });
  await expect(
    detail.getByRole("heading", { name: "Stats", exact: true }),
  ).toBeVisible();
  await expect(detail).not.toContainText(
    /Shiny tracking|Emerald species data|Requirements are reference information|Untrained Pokémon currently/i,
  );
  const train = await detail
      .getByRole("button", { name: "Train", exact: true })
      .boundingBox(),
    track = await detail
      .getByRole("button", { name: "Track", exact: true })
      .boundingBox();
  expect(Math.abs(train.x - track.x)).toBeLessThan(2);
  expect(train.y).toBeGreaterThan(track.y);
  await page.screenshot({
    path: "screenshots/pokemon-stats-streamlined.png",
    animations: "disabled",
  });
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Idle Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Finish 4 hours now", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Expedition Summary", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const data = await page.evaluate(() => ({
    sim: JSON.parse(localStorage.getItem("rivals.simulated.v1")),
    guest: localStorage.getItem("rivals.guest.v1"),
  }));
  expect(data.guest).toBeNull();
  expect(data.sim.player.balls).toBeGreaterThan(1000);
  expect(data.sim.player.tickets).toBeGreaterThan(1000);
  expect(data.sim.player.idleExpedition).toBeNull();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute(
    "data-palette",
    "midnight",
  );
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    /squirtle.png/,
  );
  expect(requests).toEqual([]);
});

test("region browser covers Kanto, empty landmarks, habitat difficulty and six-member high-level wild play", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Simulated", exact: true }).click();
  await page
    .getByRole("button", { name: "Play simulated", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/, exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const key = "rivals.simulated.v1",
      data = JSON.parse(localStorage.getItem(key)),
      p = data.player;
    for (let i = 1; i < 6; i++)
      p.party.push({
        id: "wild-six-" + i,
        species: "Pidgey",
        level: 65,
        xp: 0,
      });
    p.teamIds = p.party.map((c) => c.id);
    p.party.at(-1).species = "Chansey";
    p.huntTarget = "Chansey";
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await expect(page.locator(".expedition-region")).toHaveCount(3);
  await expect(
    page.locator(".expedition-region").filter({ hasText: "Johto" }),
  ).toBeDisabled();
  await expect(
    page.locator(".expedition-region").filter({ hasText: "Hoenn" }),
  ).toContainText("Coming soon");
  await page.screenshot({
    path: "screenshots/expedition-regions.png",
    animations: "disabled",
  });
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await expect(page.locator(".kanto-location")).toHaveCount(53);
  await page.screenshot({
    path: "screenshots/kanto-locations.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Open Pewter Gym", exact: true })
    .click();
  // Gyms show their leader and badge instead of a "no Pokémon" note.
  await expect(page.locator(".gym-banner")).toContainText("Brock");
  await expect(page.locator(".gym-banner")).toContainText("Boulder Badge");
  await expect(
    page.getByRole("button", { name: /Explore .*ticket/ }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  await page
    .getByLabel("Find a location", { exact: true })
    .fill("Cerulean Cave");
  await expect(page.locator(".kanto-location")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Open Cerulean Cave", exact: true })
    .click();
  await expect(page.locator(".location-expedition-facts")).toContainText("67");
  await page.screenshot({
    path: "screenshots/cerulean-cave-area.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", {
      name: "Explore Cerulean Cave · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.locator(".battle-stage")).toBeVisible();
  const p = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.simulated.v1")).player,
  );
  expect(p.encounter.level).toBeGreaterThan(50);
  await page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await expect(page.locator(".battle-controls .move-grid button")).toHaveCount(
    6,
  );
  await noOverflow(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
});

test("offline research claims daily rewards once and legendary permits start retained capture encounters", async ({
  page,
}) => {
  const requests = [];
  await page.route("**/api/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.addInitScript(() => {
    crypto.getRandomValues = (a) => a.fill(0);
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/, exact: true }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page, "Route 1");
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.getByRole("button", { name: /Basic ball/ }).click();
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  const assignment = page
    .locator(".research-assignment")
    .filter({ hasText: "Field observations" });
  await assignment
    .getByRole("button", { name: "Claim reward", exact: true })
    .click();
  await expect(
    assignment.getByRole("button", { name: "Claimed", exact: true }),
  ).toBeDisabled();
  const claimed = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(claimed.research).toBe(20);
  await page.screenshot({
    path: "screenshots/research-daily.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Legendary", exact: true }).click();
  await expect(
    page.getByRole("article", { name: "Zapdos research", exact: true }),
  ).toContainText("discover this investigation");
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      data = JSON.parse(localStorage.getItem(key));
    const s = data.player.quests.legends.zapdos;
    s.discovered = true;
    s.progress = {
      typedDefeats: 15,
      visits: 3,
      activeClears: 1,
      lastExpedition: "qa",
    };
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  await page.getByRole("button", { name: "Legendary", exact: true }).click();
  const zapdos = page.getByRole("article", {
    name: "Zapdos research",
    exact: true,
  });
  await zapdos
    .getByRole("button", { name: "Earn permit", exact: true })
    .click();
  await expect(zapdos).toContainText("Permits: 1/2");
  await zapdos.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "screenshots/research-zapdos.png",
    animations: "disabled",
  });
  await zapdos
    .getByRole("button", {
      name: "Challenge Zapdos · 1 permit + 1 ticket",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Legendary encounter", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".hp-panel.enemy")).toContainText("Zapdos");
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.getByRole("button", { name: /Basic ball/ }).click();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(
    saved.party.some(
      (c) => c.species === "Zapdos" && c.legendaryQuest === "zapdos",
    ),
  ).toBe(true);
  expect(saved.quests.legends.zapdos.permits).toBe(0);
  expect(saved.quests.legends.zapdos.caughtCount).toBe(1);
  expect(saved.tickets).toBe(5);
  await page.reload();
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  await expect(
    page
      .locator(".research-assignment")
      .filter({ hasText: "Field observations" })
      .getByRole("button", { name: "Claimed", exact: true }),
  ).toBeDisabled();
  expect(requests).toEqual([]);
});

test("Simulated research controls complete objectives locally and finishing an investigation unlocks permit research", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Simulated", exact: true }).click();
  await page
    .getByRole("button", { name: "Play simulated", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  await page.getByRole("button", { name: "Weekly", exact: true }).click();
  await page
    .getByRole("button", { name: "Complete objectives (test)", exact: true })
    .click();
  await page
    .locator(".research-assignment")
    .filter({ hasText: "Across Kanto" })
    .getByRole("button", { name: "Claim reward", exact: true })
    .click();
  await page.getByRole("button", { name: "Legendary", exact: true }).click();
  const articuno = page.getByRole("article", {
    name: "Articuno research",
    exact: true,
  });
  await articuno
    .getByRole("button", { name: "Complete objectives (test)", exact: true })
    .click();
  await expect(articuno).toContainText("Permit research");
  await expect(articuno).toContainText("Permits: 0/2");
  await articuno
    .getByRole("button", { name: "Complete objectives (test)", exact: true })
    .click();
  await articuno
    .getByRole("button", { name: "Earn permit", exact: true })
    .click();
  await expect(articuno).toContainText("Permits: 1/2");
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
  await articuno.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "screenshots/research-landscape.png",
    animations: "disabled",
  });
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.simulated.v1")).player,
  );
  expect(saved.quests.legends.articuno.permits).toBe(1);
});

test("Trainer levels, permanent Pokédex, approach unlocks and expedition back gestures", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("button")).toHaveCount(5);
  await expect(page.locator(".brand-trainer-name")).toContainText("Lv. 1");
  await nav.getByRole("button", { name: "Pokédex", exact: true }).click();
  await expect(page.locator(".dex-row")).toHaveCount(151);
  await expect(page.locator(".dex-counts")).toContainText("1 / 151");
  await page
    .getByRole("button", { name: "Pokédex 001 Bulbasaur", exact: true })
    .click();
  await expect(page.locator(".dex-description")).toContainText("seed");
  await expect(page.locator(".dex-measures")).toContainText("6.9 kg");
  await page
    .getByRole("button", { name: "Back to Pokédex", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pokédex 002 unknown", exact: true }),
  ).toBeDisabled();
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await expect(page.locator(".region-avatar")).toHaveCount(3);
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await expect(page.locator(".kanto-location .location-avatar")).toHaveCount(
    77,
  );
  await expect(page.locator(".kanto-browser")).not.toContainText(
    "From early routes",
  );
  await page
    .getByRole("button", { name: "Open Route 19", exact: true })
    .click();
  await expect(
    page.getByLabel("Encounter Method", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Explore Route 19 · 1 ticket",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(page.getByText(/unlocks at Trainer Lv/)).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  // Real touch edge swipe, preserving ordinary vertical scrolling/search controls.
  const bounds = await page.locator(".expedition-navigation").boundingBox(),
    x = Math.max(bounds.x + 3, 30),
    y = await page
      .locator(".kanto-location")
      .first()
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.y + r.height / 2;
      });
  const cdp = await page.context().newCDPSession(page);
  const interruptY = await page
    .locator(".kanto-browser > .subpage-heading")
    .evaluate((el) => el.getBoundingClientRect().bottom + 5);
  // A new tap can interrupt the return spring without leaving the page offset.
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 30, y }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: bounds.x + 12, y: interruptY }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() =>
      page
        .locator(".expedition-navigation")
        .evaluate((el) =>
          Math.abs(new DOMMatrix(getComputedStyle(el).transform).m41),
        ),
    )
    .toBeLessThan(0.2);

  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (const dx of [20, 45, 80, 125, 170])
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + dx, y: y + 3 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".expedition-region")).toHaveCount(3);
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.trainer.xp = 1800;
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page, "Route 19");
  await page
    .getByLabel("Encounter Method", { exact: true })
    .selectOption("old-rod");
  await expect(
    page.getByRole("button", {
      name: "Explore Route 19 · 1 ticket",
      exact: true,
    }),
  ).toBeEnabled();
  await expect(
    page
      .getByLabel("Encounter Method", { exact: true })
      .locator('option[value="good-rod"]'),
  ).toHaveCount(0);
  await page.screenshot({ path: "screenshots/trainer-approach.png" });
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await openSettings(page);
  await expect(page.locator(".trainer-id")).toContainText("5 / 100");
  await nav.getByRole("button", { name: "Pokédex", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("main")
        .evaluate((el) => Number(getComputedStyle(el).opacity)),
    )
    .toBe(1);
  await page.screenshot({ path: "screenshots/pokedex-portrait.png" });
  await noOverflow(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await noOverflow(page);
  await page.screenshot({ path: "screenshots/pokedex-landscape.png" });
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  const landscape = await page.locator(".expedition-navigation").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: landscape.x + 4, y: landscape.y + 24 }],
  });
  for (const dx of [20, 50, 100, 180])
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: landscape.x + 4 + dx, y: landscape.y + 25 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".expedition-region")).toHaveCount(3);
});

test("Emerald battle music/effects play on first encounter, mute persists and new catches fill the Dex", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.heard = [];
    window.addEventListener("rivals:audio", (e) => window.heard.push(e.detail));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expeditions", exact: true }).click();
  await openArea(page, "Route 1");
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.heard.some(
          (e) => e.type === "music" && e.path.includes("mus_vs_wild"),
        ),
      ),
    )
    .toBe(true);
  await expect
    .poll(() => page.evaluate(() => window.heard.some((e) => e.type === "cry")))
    .toBe(true);
  await page.getByRole("button", { name: /^Growl PP/ }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.heard.some((e) => e.path === "battle/se_ball_open.wav"),
      ),
    )
    .toBe(true);
  await openSettings(page);
  await page
    .getByRole("switch", { name: "Battle audio", exact: true })
    .uncheck();
  await expect(
    page.getByRole("switch", { name: "Battle audio", exact: true }),
  ).not.toBeChecked();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expeditions", exact: true }).click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await openSettings(page);
  await expect(
    page.getByRole("switch", { name: "Battle audio", exact: true }),
  ).not.toBeChecked();
  await page.getByRole("switch", { name: "Battle audio", exact: true }).check();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.heard.some((e) => e.type === "music")),
    )
    .toBe(true);
  // Guaranteed throw only in this isolated test browser; uses the real local capture route.
  await page.evaluate(() => {
    crypto.getRandomValues = (a) => {
      a.fill(0);
      return a;
    };
  });
  await page.getByRole("button", { name: /Bag/, exact: false }).first().click();
  await page
    .getByRole("button", { name: /Basic ball/ })
    .first()
    .click();
  await expect(page.locator(".pokemon-detail-page")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("rivals.guest.v1")).player.pokedex
            .caught.length,
      ),
    )
    .toBe(2);
  await page.getByRole("button", { name: "Pokédex", exact: true }).click();
  await expect(page.locator(".dex-counts")).toContainText("2 / 151");
  await expect
    .poll(() =>
      page.evaluate(() => window.heard.some((e) => e.type === "fanfare")),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("polished Home research wallet, quiet editable Collection, tracked state and compact game-style Dex", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.party.push({
      id: "polish-pika",
      species: "Pikachu",
      level: 5,
      xp: 0,
      shiny: false,
    });
    d.player.teamIds.push("polish-pika");
    d.player.research = 30;
    d.player.huntTarget = "Bulbasaur";
    d.player.huntChain = { species: "Bulbasaur", count: 7 };
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toHaveCount(0);
  const wallet = page.getByRole("button", {
      name: "Open research",
      exact: true,
    }),
    quests = page.getByRole("button", {
      name: "Open research quests",
      exact: true,
    });
  await expect(wallet).toContainText("30 points");
  await expect(quests).toBeVisible();
  const w = await wallet.boundingBox(),
    q = await quests.boundingBox(),
    c = await page
      .getByRole("button", { name: "Pokemon Chain", exact: true })
      .boundingBox();
  expect(Math.abs(w.y - q.y)).toBeLessThan(3);
  expect(w.y + w.height).toBeLessThan(c.y);
  await expect(page.locator(".chain-count b")).toHaveText("7");
  await page.screenshot({
    path: "screenshots/polished-home.png",
    animations: "disabled",
  });
  await wallet.click();
  await page
    .getByRole("button", { name: "Train Bulbasaur · 10 points", exact: true })
    .click();
  await expect(page.locator(".research-balance-hero")).toContainText("20");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.guest.v1")).player.party[0].xp,
    ),
  ).toBe(25);
  await page.screenshot({
    path: "screenshots/research-wallet.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await quests.click();
  await expect(
    page.getByRole("heading", { name: "Journal", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await nav.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(
    page.getByRole("button", { name: "Track", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".track-button")).toHaveClass(/is-tracked/);
  await expect(page.locator(".pokemon-detail-page")).not.toContainText(
    /Currently tracked/,
  );
  expect(
    await page
      .getByRole("button", { name: "Back to Pokémon", exact: true })
      .textContent(),
  ).toBe("");
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await expect(page.locator(".storage-selection")).toHaveCount(0);
  await expect(page.locator(".storage-board")).not.toContainText(
    /Your party|Party 2\/6|Select a Pokémon to move/,
  );
  await page
    .getByRole("button", { name: "Select party Pikachu", exact: true })
    .click();
  await expect(page.locator(".storage-selection")).toBeVisible();
  await page.locator(".box-slot.empty").first().click();
  await expect(page.locator(".storage-selection")).toHaveCount(0);
  await page.getByRole("button", { name: "Rename box", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Box name", exact: true })
    .fill("Kanto friends");
  await page
    .getByRole("button", { name: "Save box name", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Rename box", exact: true }),
  ).toContainText("Kanto friends");
  await page
    .getByRole("button", { name: "Select party Pikachu", exact: true })
    .click();
  await page.getByRole("button", { name: "Move to box", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pikachu, level 5, stored", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".toast")).toHaveCount(0);
  await page.screenshot({
    path: "screenshots/polished-collection.png",
    animations: "disabled",
  });
  await page.reload();
  await nav.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Rename box", exact: true }),
  ).toContainText("Kanto friends");
  await nav.getByRole("button", { name: "Pokédex", exact: true }).click();
  await page
    .getByRole("button", { name: "Pokédex 025 Pikachu", exact: true })
    .click();
  await expect(page.locator(".dex-footprint")).toBeVisible();
  await expect(page.locator(".dex-description")).toContainText("electric");
  await page.screenshot({
    path: "screenshots/pokedex-entry-polished.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Area", exact: true }).click();
  await expect(page.locator(".dex-habitats")).toContainText("Viridian Forest");
  await page.getByRole("button", { name: "Size", exact: true }).click();
  await expect(page.locator(".dex-size-stage img")).toBeVisible();
  await page.getByRole("button", { name: "Info", exact: true }).click();
  for (const size of [
    { width: 375, height: 667 },
    { width: 852, height: 393 },
  ]) {
    await page.setViewportSize(size);
    await noOverflow(page);
    const card = await page.locator(".dex-record").boundingBox();
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.x + card.width).toBeLessThanOrEqual(size.width);
    await page.screenshot({
      path: `screenshots/pokedex-entry-${size.width}.png`,
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await nav.getByRole("button", { name: "Battles", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeVisible();
  await openSettings(page);
  await expect(
    page.getByRole("button", { name: "Back from Settings", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /App Theme/ }).click();
  await page
    .getByRole("button", { name: "Back to Settings", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back from Settings", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Battles", exact: true }),
  ).toBeVisible();
});

test("idle attempts confirm replacement, same-location attempts toast, and summaries live on Home", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Simulated", exact: true }).click();
  await page
    .getByRole("button", { name: "Play simulated", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await expect(page.locator(".region-avatar img")).toHaveCount(3);
  await openArea(page, "Route 1");
  await expect(page.locator(".app-select-field")).toContainText(
    "Encounter Method",
  );
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  await expect(
    page
      .getByRole("button", { name: "Open Route 1", exact: true })
      .locator(".scenic-avatar img"),
  ).toHaveAttribute("src", /scenes\/route-1.png$/);
  await expect(
    page
      .getByRole("button", { name: "Open Pewter Gym", exact: true })
      .locator("img"),
  ).toHaveAttribute("src", /scenes\/pewter-gym.png$/);
  await page.screenshot({
    path: "screenshots/location-signs.png",
    animations: "disabled",
  });
  await openArea(page);
  await page
    .getByRole("button", {
      name: "Idle Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Progress Summary", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close expedition summary", exact: true })
    .click();
  const before = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.simulated.v1")).player
        .idleExpedition,
  );
  await page
    .getByRole("button", {
      name: "Idle Viridian Forest · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "already on an idle expedition",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openArea(page, "Mt. Moon");
  await page
    .getByRole("button", { name: "Idle Mt. Moon · 1 ticket", exact: true })
    .click();
  const confirm = page.getByRole("dialog", {
    name: "End your idle expedition early?",
    exact: true,
  });
  await expect(confirm).toContainText("Viridian Forest");
  await page
    .getByRole("button", { name: "Keep expedition", exact: true })
    .click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.simulated.v1")).player
          .idleExpedition.endsAt,
    ),
  ).toBe(before.endsAt);
  await page
    .getByRole("button", { name: "Idle Mt. Moon · 1 ticket", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Close expedition summary", exact: true })
    .click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("rivals.simulated.v1")).player
          .idleExpedition.id,
    ),
  ).toBe(before.id);
  await page
    .getByRole("button", { name: "Idle Mt. Moon · 1 ticket", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const closeProgress = page.getByRole("button", {
    name: "Close expedition summary",
    exact: true,
  });
  if (await closeProgress.isVisible()) await closeProgress.click();
  await expect(page.locator(".idle-status")).toHaveCount(0);
  await expect(page.locator(".expedition-area-page")).not.toContainText(
    "Last idle expedition",
  );
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(".home-idle-card")).toContainText("Mt. Moon");
  await page
    .getByRole("button", { name: "Progress Summary", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Finish 4 hours now", exact: true })
    .click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".home-idle-card")).toContainText(
    "LAST IDLE EXPEDITION",
  );
  await page.screenshot({
    path: "screenshots/home-idle-summary.png",
    animations: "disabled",
  });
});
