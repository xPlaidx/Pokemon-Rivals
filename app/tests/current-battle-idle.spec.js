import { test, expect } from "@playwright/test";

async function guest(page) {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest" }).click();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}

async function swipe(page, from, to) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [from],
  });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * i) / 8,
          y: from.y + ((to.y - from.y) * i) / 8,
        },
      ],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}

test("idle results are opened from Home, show elapsed outcomes and do not grant rewards during review", async ({
  page,
}) => {
  await guest(page);
  const before = await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const saved = JSON.parse(localStorage.getItem(key));
    const player = saved.player;
    player.party[0].level = 10;
    player.idleExpedition = {
      id: "elapsed-preview",
      seed: 1234,
      region: "route-1",
      method: "land",
      startedAt: Date.now() - 20 * 60000,
      endsAt: Date.now() + 220 * 60000,
      team: [player.party[0]],
      balls: 3,
      great: 1,
      ultra: 1,
    };
    localStorage.setItem(key, JSON.stringify(saved));
    return player.research;
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Progress Summary" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Progress Summary" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".idle-location")).toContainText("Route 1");
  await expect(dialog.getByText("Encounters", { exact: true })).toBeVisible();
  await expect(dialog.getByText("2/24", { exact: true })).toBeVisible();
  await expect(
    dialog.getByText("Balls Remaining", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: /Pokémon Defeated/ }).click();
  await expect(
    dialog.getByRole("heading", { name: "Pokémon Defeated" }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: "Back to expedition summary" })
    .click();
  await dialog
    .getByRole("button", { name: "Close expedition summary" })
    .click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player.research,
    ),
  ).toBe(before);
});

test("nav accepts a continuous drag, notification exits upward, and settings controls are grouped", async ({
  page,
}) => {
  await guest(page);
  const home = page.locator("[data-tab=home]");
  const dex = page.locator("[data-tab=pokedex]");
  const a = await home.boundingBox(),
    b = await dex.boundingBox();
  await swipe(
    page,
    { x: a.x + a.width / 2, y: a.y + a.height / 2 },
    { x: b.x + b.width / 2, y: b.y + b.height / 2 },
  );
  await expect(dex).toHaveAttribute("aria-current", "page");
  const dexHeading = page.getByRole("heading", { name: "Pokédex" });
  await expect(dexHeading).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 350));
  await expect
    .poll(async () => (await dexHeading.boundingBox()).y)
    .toBeGreaterThanOrEqual(0);
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("rivals:notice", {
        detail: { id: "swipe", text: "Swipe this notice", duration: 20000 },
      }),
    ),
  );
  const notice = page.getByText("Swipe this notice");
  await expect(notice).toBeVisible();
  const card = page.locator(".game-notice");
  await expect
    .poll(() => card.evaluate((node) => Number(getComputedStyle(node).opacity)))
    .toBeGreaterThan(0.98);
  const rect = await card.boundingBox();
  await swipe(
    page,
    { x: rect.x + 10, y: rect.y + rect.height / 2 },
    { x: rect.x + 10, y: 4 },
  );
  await expect(notice).toHaveCount(0);
  await home.click();
  await page.getByRole("button", { name: "Trainer account" }).click();
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "App Notifications", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("switch", { name: "In-Game Notifications", exact: true })
    .uncheck();
  await expect(page.getByLabel("Display duration")).toHaveCount(0);
  await page.getByRole("button", { name: "Back from settings" }).click();
  await page.getByRole("button", { name: /^Sound/ }).click();
  await expect(
    page.getByRole("switch", { name: "Battle audio" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to Settings" }).click();
  await page
    .getByRole("button", { name: "Battle Settings", exact: true })
    .click();
  await page.getByLabel("Battle shortcut").selectOption("basic");
  await expect(page.getByLabel("Battle shortcut")).toHaveValue("basic");
});

test("a wild victory animates experience and shows level stats after the battlefield presentation", async ({
  page,
}) => {
  await guest(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const saved = JSON.parse(localStorage.getItem(key));
    saved.player.party[0].level = 30;
    saved.player.party[0].xp = 2510;
    saved.player.party[0].growthVersion = 1;
    saved.player.trainer.xp = 514800;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.locator("[data-tab=explore]").click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page
    .getByRole("button", { name: "Open Pallet Town", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Encounter Method" })
    .selectOption("old-rod");
  await page
    .getByRole("button", { name: "Explore Pallet Town · 1 ticket" })
    .click();
  const heading = page.getByRole("heading", { name: "Water · Pallet Town" });
  await expect(heading).toBeVisible();
  await expect(page.locator(".battle-field")).toHaveCSS(
    "background-image",
    /water\.png/,
  );
  await expect(page.locator(".turn-badge")).toHaveCount(0);
  const exp = page.getByRole("progressbar", { name: "Experience" });
  await expect(exp).toHaveAttribute("aria-valuenow", "99");
  const move = page
    .locator(".battle-move")
    .filter({ hasText: /Razor Leaf|Vine Whip/ })
    .first();
  await expect(move).toBeEnabled({ timeout: 20000 });
  await move.click();
  const progression = page.getByRole("region", { name: "Battle progression" });
  await expect(progression).toContainText("Lv. 31", { timeout: 20000 });
  await expect(progression).toContainText("Max HP");
  await expect(
    page.getByRole("dialog", { name: "Rewards received" }),
  ).toHaveCount(0);
  await progression.getByRole("button", { name: "Next" }).click();
  const rewards = page.getByRole("dialog", { name: "Rewards received" });
  await expect(rewards).toContainText("Items received");
  await expect(rewards).toContainText("Pokémon XP received");
  await expect(rewards.locator(".sprite")).toHaveCount(1);
  await expect(rewards.locator(".battle-level-stats")).toHaveCount(0);
  await expect(exp).toHaveAttribute("aria-valuenow", "1");
});

test("Research shows a sticky points balance and exchanges use the purchased item", async ({
  page,
}) => {
  await guest(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const saved = JSON.parse(localStorage.getItem(key));
    saved.player.research = 100;
    saved.player.trainer.xp = 514800;
    saved.player.pokedex.caught = [
      "bulbasaur",
      "ivysaur",
      "venusaur",
      "charmander",
      "charmeleon",
      "charizard",
      "squirtle",
      "wartortle",
      "blastoise",
      "caterpie",
    ];
    saved.player.oak.projects.supplies = 600;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Open Bag", exact: true })
    .click({ position: { x: 12, y: 12 } });
  await expect(
    page.getByRole("heading", { name: "Bag", exact: true }),
  ).toBeVisible();
  await page.locator("[data-tab=home]").click();
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await expect(page.locator(".research-points-total")).toHaveText("100pts");
  await expect(page.locator(".research-sections")).toHaveCount(0);
  await expect(page.locator(".oak-welcome")).toBeVisible();
  await page.getByRole("checkbox", { name: "Hide completed projects" }).check();
  await expect(
    page.getByRole("heading", { name: "Field supply research" }),
  ).toHaveCount(0);
  for (let i = 0; i < 3; i++)
    await page
      .getByRole("button", { name: "Increase Potion quantity", exact: true })
      .click();
  await page
    .getByRole("button", { name: "Buy Potion", exact: true })
    .click();
  const receipt = page.getByRole("dialog", { name: "Supplies exchanged" });
  await expect(receipt).toContainText("x4 Potions Exchanged");
  await expect(receipt.locator("header img")).toHaveAttribute(
    "src",
    /\/potion\.png$/,
  );
  await expect(page.locator(".research-points-total")).toHaveText("60pts");
});

test("Build 12 party links, tab reselect, evolution and practice Bag work offline", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await guest(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.player.party[0].level = 15;
    save.player.party[0].xp = 200;
    save.player.party[0].growthVersion = 1;
    save.player.items = { rarecandy: 1, xattack: 1 };
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await page.getByRole("button", { name: /^Bulbasaur, .* HP$/ }).click();
  await expect(
    page.getByRole("button", { name: "Manage moves" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Train", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Back to Home" }).click();
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await nav.getByRole("button", { name: "Expeditions", exact: true }).click();
  await expect(
    page.locator(".expedition-region").filter({ hasText: "Kanto" }),
  ).toBeVisible();
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Growth", exact: true }).click();
  await page
    .getByRole("button", { name: "Use Rare Candy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use 1 Rare Candy", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: "Congrats, your Bulbasaur evolved into Ivysaur!",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await nav.getByRole("button", { name: "Battles", exact: true }).click();
  await page.locator(".practice-shortcut").click();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await expect(page.locator(".battle-exp [role=progressbar]")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(page.locator(".hp-panel.enemy footer")).toHaveCount(0);
  await page.getByRole("button", { name: /^X Attack/ }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("rivals.guest.v1")).player.items
            .xattack,
      ),
    )
    .toBe(0);
  expect(errors).toEqual([]);
});
