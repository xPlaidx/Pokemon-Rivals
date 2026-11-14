import { test, expect } from "@playwright/test";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });
async function login(page) {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible({ timeout: 30000 });
}
async function seed(page) {
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.party[0].shiny = true;
    d.player.party[0].gender = "F";
    d.player.items = { oranberry: 1, potion: 1 };
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
}
async function swipe(page, x, y) {
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let n = 1; n <= 10; n++)
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + n * 22, y: y + 1 }],
    });
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
}
test("party identity, nickname persistence, stocked Bag and global back gestures", async ({
  page,
}) => {
  await login(page);
  await seed(page);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  const row = page.locator(".pokemon-row").first();
  await expect(row).toContainText("♀");
  await expect(row).toContainText("HP");
  await expect(row.locator(".type")).toHaveCount(0);
  await expect(row.locator(".party-hp-track")).toBeVisible();
  await row.click();
  await expect(page.getByLabel("Shiny Pokémon", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Give nickname", exact: true })
    .click();
  await page.getByLabel("Nickname", { exact: true }).fill("Sprout");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".values-hero h2")).toContainText("Sprout");
  await expect(page.locator(".species-name")).toHaveText("Bulbasaur");
  await page
    .getByRole("button", { name: "Held item: None", exact: true })
    .click();
  await expect(page.locator(".inventory-item")).toHaveCount(1);
  await expect(page.locator(".inventory-item")).toContainText("×1");
  await page
    .getByRole("button", { name: "Give Oran Berry", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Held item: Oran Berry", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Held item: Oran Berry", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Give Oran Berry", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await swipe(page, 140, 400);
  await expect(page.locator(".pokemon-list")).toBeVisible();
  await expect(page.locator(".pokemon-row").first()).toContainText("Sprout");
  await expect(page.getByLabel("Holding Oran Berry")).toBeVisible();
  await page.reload();
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await expect(page.locator(".pokemon-row").first()).toContainText("Sprout");
});
test("region starters stay above divider, compact location guide, All dex and bottom landscape navigation", async ({
  page,
}) => {
  await login(page);
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  for (const card of await page.locator(".expedition-region").all()) {
    const line = await card.locator(".region-card-footer").boundingBox();
    const sprites = card.locator(".region-starters img");
    await expect(sprites).toHaveCount(3);
    let last = 0;
    for (const sprite of await sprites.all()) {
      const b = await sprite.boundingBox();
      expect(b.y + b.height).toBeLessThan(line.y);
      expect(b.x).toBeGreaterThanOrEqual(last);
      last = b.x + b.width;
    }
  }
  await page.screenshot({ path: "screenshots/refinement-regions.png" });
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await expect(
    page.getByLabel("Encounter Method", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".location-expedition-facts")).not.toContainText(
    /At your pace|4 hours|24 encounters/,
  );
  await nav(page).getByRole("button", { name: "Pokédex", exact: true }).click();
  await expect(
    page.locator(".dex-header-tools").getByRole("combobox", { name: "Region" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Region", exact: true })
    .selectOption("all");
  await expect(page.locator(".dex-row")).not.toHaveCount(0);
  await page.setViewportSize({ width: 852, height: 393 });
  const b = await nav(page).boundingBox();
  expect(b.width).toBeGreaterThan(b.height * 3);
  expect(b.y).toBeGreaterThan(300);
  for (const button of await nav(page).getByRole("button").all()) {
    const r = await button.boundingBox();
    expect(r.y + r.height).toBeLessThanOrEqual(393);
  }
  await page.screenshot({ path: "screenshots/refinement-landscape.png" });
});
test("battle introductions, shiny stars, accurate PP, long-press stats and four commands", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await seed(page);
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-introduction",
    "trainer",
    { timeout: 10000 },
  );
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-shiny-sparkle",
    "true",
  );
  for (const name of ["Fight", "Bag", "Pokémon", "Run"])
    await expect(
      page.locator(".battle-tabs").getByRole("button", { name, exact: true }),
    ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Battle audio", exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(() => page.locator(".battle-message").textContent())
    .toMatch(/What will/);
  if (!(await page.locator(".battle-move").count()))
    await page
      .locator(".battle-tabs")
      .getByRole("button", { name: "Fight", exact: true })
      .click();
  const move = page.getByRole("button", {
    name: "Tackle PP 35 / 35",
    exact: true,
  });
  await expect(move).toBeEnabled();
  await expect(move).toContainText("Normal");
  const pos = await move.boundingBox();
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: pos.x + 20, y: pos.y + 20 }],
  });
  await expect(
    page.getByRole("dialog", { name: "Tackle move details" }),
  ).toBeVisible();
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
  await expect(page.getByRole("dialog")).toContainText("95%");
  await page.getByRole("button", { name: "Close move details" }).click();
  await expect(move).toContainText("35 / 35");
  await page.screenshot({ path: "screenshots/refinement-battle.png" });
  await page
    .getByRole("button", { name: "Catch · Throw Poké Ball", exact: true })
    .click();
  expect(errors).toEqual([]);
});

test("area sightings reveal globally known Pokémon, silhouettes unknowns and count active encounters without replay", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.pokedex.seen.push("rattata");
    d.player.pokedex.caught.push("rattata");
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  const open = async () => {
    await nav(page)
      .getByRole("button", { name: "Expeditions", exact: true })
      .click();
    await page
      .locator(".expedition-region")
      .filter({ hasText: "Kanto" })
      .click();
    await page
      .getByRole("button", { name: "Open Route 1", exact: true })
      .click();
  };
  await open();
  await expect(page.locator(".area-sighting")).toHaveCount(2);
  await expect(page.locator(".area-sighting.undiscovered")).toHaveCount(1);
  await expect(
    page.locator(".area-sighting").filter({ hasText: "Rattata" }),
  ).toContainText("019");
  await expect(
    page
      .locator(".area-sighting")
      .filter({ hasText: "Rattata" })
      .getByLabel("Caught", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "screenshots/refinement-sightings.png" });
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  const species = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.guest.v1")).player.encounter
        .species,
  );
  await nav(page).getByRole("button", { name: "Home", exact: true }).click();
  await open();
  await expect(
    page
      .locator(".area-sighting")
      .filter({ hasText: species })
      .locator(".sighting-count strong"),
  ).toHaveText("1");
  await page.reload();
  await open();
  await expect(
    page
      .locator(".area-sighting")
      .filter({ hasText: species })
      .locator(".sighting-count strong"),
  ).toHaveText("1");
});
test("foreground pet follows lead party member and haptic strength persists", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.petCalls = [];
    window.hapticCalls = [];
    window.webkit = {
      messageHandlers: {
        rivalsPet: { postMessage: (p) => window.petCalls.push(p) },
        rivalsHaptic: { postMessage: (p) => window.hapticCalls.push(p) },
      },
    };
  });
  await login(page);
  await expect
    .poll(() => page.evaluate(() => window.petCalls.at(-1)?.id))
    .toBe("bulbasaur");
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.party.push({
      id: "lead-pika",
      species: "Pikachu",
      nickname: "Sparky",
      gender: "F",
      level: 5,
      xp: 0,
      shiny: true,
    });
    d.player.teamIds.unshift("lead-pika");
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => window.petCalls.at(-1)))
    .toEqual({ id: "pikachu", shiny: true, name: "Sparky" });
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByLabel("Haptic strength", { exact: true })
    .selectOption("strong");
  await page
    .getByRole("button", { name: "Back from Settings", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.hapticCalls.at(-1)))
    .toBe("strong");
  await page.reload();
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Haptic strength", { exact: true })).toHaveValue(
    "strong",
  );
});
test("switching same-species individuals recalls the previous Pokémon and sends out the selected one", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.party.push({
      ...d.player.party[0],
      id: "second-bulba",
      nickname: "Twig",
    });
    d.player.teamIds.push("second-bulba");
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore Route 1 · 1 ticket", exact: true })
    .click();
  await expect(
    page
      .locator(".battle-tabs")
      .getByRole("button", { name: "Fight", exact: true }),
  ).toBeEnabled({ timeout: 12000 });
  await page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await page
    .locator(".move-grid")
    .getByRole("button", { name: /^Twig/ })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-recall",
    "true",
  );
  await expect(page.locator(".hp-panel.ally")).toContainText("Twig");
  expect(errors).toEqual([]);
});
test("adaptive Home stays compact, custom counters persist, and active idle replaces the party snapshot", async ({
  page,
}) => {
  await login(page);
  await expect(
    page.getByRole("button", { name: "Open party", exact: true }),
  ).toBeVisible();
  expect(
    (
      await page
        .getByRole("button", { name: "Shiny Chain", exact: true })
        .boundingBox()
    ).height,
  ).toBeLessThan(100);
  expect(
    (await page.locator(".home-supplies").boundingBox()).height,
  ).toBeLessThan(160);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.items.potion = 3;
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await page
    .getByLabel("Supply slot 2", { exact: true })
    .selectOption("potion");
  await page
    .getByRole("button", { name: "Close Favorites", exact: true })
    .click();
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await expect(page.locator(".home-supplies")).toContainText("Potion");
  await expect(page.locator(".home-supplies")).toContainText("×3");
  await page.reload();
  await expect(page.locator(".home-supplies")).toContainText("Potion");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.screenshot({ path: "screenshots/refinement-home.png" });
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.quests.daily.stats.catches = 10;
    d.player.idleExpedition = {
      id: "home-fixture",
      region: "route-1",
      method: "land",
      startedAt: Date.now() - 3600000,
      endsAt: Date.now() + 10800000,
      team: [d.player.party[0]],
      balls: 0,
      great: 0,
      ultra: 0,
      seed: 123,
    };
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Open party", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".home-idle-card")).toContainText("Route 1");
  await expect(
    page.getByRole("progressbar", { name: "Idle expedition progress" }),
  ).toHaveAttribute("value", /2[45]/);
  await expect(page.locator(".journal-ready")).toContainText("reward");
  if (
    await page
      .getByRole("button", { name: "Close expedition summary", exact: true })
      .isVisible()
  )
    await page
      .getByRole("button", { name: "Close expedition summary", exact: true })
      .click();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.screenshot({ path: "screenshots/refinement-home-idle.png" });
});

test("touch hold and drag from the party card reorders without opening details", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.player.party.push({
      ...save.player.party[0],
      id: "twig",
      nickname: "Twig",
    });
    save.player.teamIds.push("twig");
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  const cards = page.locator(".party-list-entry .pokemon-row");
  await expect(cards).toHaveCount(2);
  const first = await cards.first().boundingBox();
  const second = await cards.last().boundingBox();
  const x = second.x + 100;
  const startY = second.y + second.height / 2;
  const endY = first.y + first.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y === undefined ? [] : [{ x, y }],
    });
  await touch("touchStart", startY);
  await expect(cards.last()).toHaveAttribute("data-lifted", "");
  for (let step = 1; step <= 8; step++)
    await touch("touchMove", startY + ((endY - startY) * step) / 8);
  await touch("touchEnd");
  await expect(cards.first()).toContainText("Twig");
  await cards.first().tap();
  await expect(page.locator(".values-hero h2")).toContainText("Twig");
  await swipe(page, 140, 330);
  await expect(cards.first()).toContainText("Twig");
  await cdp.detach();
});

test("nested back swipes return one screen at a time", async ({ page }) => {
  await login(page);
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Supply Exchange", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Supply Exchange" }),
  ).toBeVisible({ timeout: 15000 });
  const exchange = await page.locator(".oak-lab").boundingBox();
  await swipe(page, exchange.x + 50, exchange.y + 70);
  await expect(
    page.getByRole("heading", { name: "Professor Oak’s Lab" }),
  ).toBeVisible({ timeout: 15000 });
  const lab = await page.locator(".oak-lab").boundingBox();
  await swipe(page, lab.x + 50, lab.y + 70);
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible({ timeout: 15000 });
});

test("back swipe and vertical scrolling have separate gesture ownership", async ({
  page,
}) => {
  await login(page);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".party-list-entry .pokemon-row").first().tap();
  const details = page.getByRole("region", { name: "Pokémon details page" });
  await expect(details).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  await touch("touchStart", 130, 590);
  for (let i = 1; i <= 10; i++)
    await touch("touchMove", 130 + i * 2, 590 - i * 20);
  await touch("touchEnd");
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(30);
  await expect(details).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 70));
  const before = await page.evaluate(() => window.scrollY);
  await touch("touchStart", 75, 420);
  for (let i = 1; i <= 6; i++)
    await touch("touchMove", 75 + i * 18, 420 - i * 3);
  await expect
    .poll(() =>
      page
        .locator("main")
        .evaluate(
          (node) => new DOMMatrix(getComputedStyle(node).transform).m41,
        ),
    )
    .toBeGreaterThan(85);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([
    0,
    before,
  ]);
  for (let i = 5; i >= 0; i--)
    await touch("touchMove", 75 + i * 18, 420 - i * 3);
  await touch("touchEnd");
  await expect(details).toBeVisible();
  await expect
    .poll(() =>
      page.locator("main").evaluate((node) => getComputedStyle(node).transform),
    )
    .toBe("none");
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await swipe(page, 95, 420);
  await expect(page.locator(".party-list-entry")).toBeVisible();
  await cdp.detach();
});
