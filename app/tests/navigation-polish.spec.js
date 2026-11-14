import { test, expect } from "@playwright/test";
const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
async function login(page) {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
}
async function edgeBack(page, selector, offset = 120) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const b = await page.locator(selector).boundingBox();
  const x = b.x + 8,
    y = Math.min(b.y + offset, 420);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= 6; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + i * 35, y }],
    });
    await page.waitForTimeout(20);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
  await expect(page.locator(".swipe-backdrop")).toHaveCount(0);
}
async function home(page) {
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
}
test("icon navigation, spacious Journal and Lab, Bag categories and persistent audio switch", async ({
  page,
}) => {
  await login(page);
  await expect(nav(page).getByRole("button")).toHaveCount(5);
  for (const name of ["Home", "Pokémon", "Pokédex", "Expeditions", "Battles"]) {
    const button = nav(page).getByRole("button", { name, exact: true });
    await expect(button.locator("svg")).toHaveCount(1);
    await expect(button.locator("span")).toHaveClass("sr-only");
  }
  for (const cls of [".research-wallet-link", ".home-quests-link"])
    await expect(page.locator(`${cls} .home-disclosure`)).toBeVisible();
  await expect(page.locator(".home-quests-link")).toContainText("Journal");
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bag", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Category", exact: true }),
  ).toHaveCount(0);
  for (const name of ["Battle", "Held", "Growth"]) {
    await page
      .getByRole("group", { name: "Category", exact: true })
      .getByRole("button", { name, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".inventory-item")).toHaveCount(
      name === "Battle" ? 1 : 0,
    );
  }
  await edgeBack(page, ".items-bag");
  await home(page);
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Journal", exact: true }),
  ).toBeVisible();
  const card = page.locator(".research-assignment").first();
  const reward = await card.locator(".research-reward").boundingBox(),
    claim = await card.getByRole("button").boundingBox();
  expect(claim.y - reward.y - reward.height).toBeGreaterThanOrEqual(17);
  await edgeBack(page, ".research-journal");
  await home(page);
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await expect(page.getByText(/Wild catches award/)).toHaveCount(0);
  const welcome = await page.locator(".oak-welcome").boundingBox(),
    projects = await page.locator(".lab-projects").boundingBox();
  expect(projects.y - welcome.y - welcome.height).toBeGreaterThanOrEqual(23);
  await edgeBack(page, ".research-wallet");
  await home(page);
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await expect(page.locator(".battles-heading .page-title svg")).toHaveCount(1);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Trainer progression", exact: true }),
  ).toHaveCount(0);
  const audio = page.getByRole("switch", { name: "Battle audio", exact: true });
  const checked = await audio.isChecked();
  await audio.setChecked(!checked);
  await page.reload();
  await home(page);
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await expect(audio).toBeChecked({ checked: !checked });
  const trainer = await page.locator(".trainer-id").boundingBox(),
    audioBox = await page.locator(".audio-settings").boundingBox();
  expect(audioBox.y - trainer.y - trainer.height).toBeGreaterThanOrEqual(17);
});
test("touch back across primary pages, nested detail, Settings, theme, and safe battle cancellation", async ({
  page,
}) => {
  await login(page);
  for (const name of ["Pokémon", "Pokédex", "Expeditions", "Battles"]) {
    await nav(page).getByRole("button", { name, exact: true }).click();
    await expect(page.locator("main h1").first().locator("svg")).toHaveCount(1);
    await edgeBack(page, "main");
    await home(page);
  }
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  await page.getByRole("button", { name: "Train", exact: true }).click();
  await edgeBack(page, ".detail-modal");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await edgeBack(page, ".pokemon-detail-page");
  await expect(page.locator(".pokemon-list")).toBeVisible();
  await nav(page).getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page.getByRole("button", { name: /App Theme Appearance/ }).click();
  await edgeBack(page, "main");
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  await edgeBack(page, "main");
  await home(page);
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page
    .getByRole("button", { name: "Practice battle", exact: true })
    .click();
  await expect(page.locator(".battle-layout")).toBeVisible();
  await edgeBack(page, "main");
  await expect(page.getByRole("dialog")).toBeVisible();
  await edgeBack(page, '[aria-labelledby="confirm-title"]');
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".battle-layout")).toBeVisible();
  await page.setViewportSize({ width: 852, height: 393 });
  await expect(nav(page)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("nested Dex, expedition setup, chain and Bag gestures cancel safely, including reduced motion and landscape", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key));
    d.player.huntTarget = "Bulbasaur";
    d.player.huntChain = { species: "Bulbasaur", count: 3 };
    d.player.items.oranberry = 2;
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await home(page);
  await page
    .getByRole("button", { name: "Pokemon Chain", exact: true })
    .click();
  await edgeBack(page, ".chain-details");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Held", exact: true }).click();
  await page
    .getByRole("button", { name: "Give Oran Berry", exact: true })
    .click();
  await expect(page.locator(".gift-collection")).toBeVisible();
  await edgeBack(page, ".gift-collection");
  await expect(page.locator(".gift-collection")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Bag", exact: true }),
  ).toBeVisible();
  await edgeBack(page, ".items-bag");
  await home(page);
  await nav(page).getByRole("button", { name: "Pokédex", exact: true }).click();
  await page
    .getByRole("button", { name: "Pokédex 001 Bulbasaur", exact: true })
    .click();
  await edgeBack(page, ".dex-detail");
  await expect(page.locator(".dex-row")).toHaveCount(151);
  await edgeBack(page, "main");
  await home(page);
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page
    .getByRole("button", { name: "Idle Route 1 · 1 ticket", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await edgeBack(page, ".idle-modal");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const save = await page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
  expect(save.tickets).toBe(7);
  expect(save.idleExpedition).toBeFalsy();
  expect(save.items.oranberry).toBe(2);
  await edgeBack(page, ".expedition-navigation");
  await expect(page.locator(".kanto-location")).toHaveCount(53);
  // Begin below the search field, whose text-selection gesture stays native.
  await edgeBack(page, ".expedition-navigation", 205);
  await expect(page.locator(".expedition-region")).toHaveCount(3);
  await edgeBack(page, "main");
  await home(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  await edgeBack(page, ".research-journal");
  await home(page);
  await page.setViewportSize({ width: 852, height: 393 });
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await edgeBack(page, "main");
  await home(page);
});
