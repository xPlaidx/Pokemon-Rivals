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
  ).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const save = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
async function regions(page) {
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
}
async function practice(page) {
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page
    .getByRole("button", { name: "Practice battle", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Tackle Normal PP/ }),
  ).toBeEnabled({
    timeout: 15000,
  });
}
async function drag(page, from, to) {
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [from],
  });
  for (let i = 1; i <= 12; i++)
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * i) / 12,
          y: from.y + ((to.y - from.y) * i) / 12,
        },
      ],
    });
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
}
test("Shiny Chain opens its own single-tap picker, party has no stale selection and Dex omits gender", async ({
  page,
}) => {
  await login(page);
  await expect(page.locator(".home-supplies")).toHaveCSS(
    "border-top-style",
    "solid",
  );
  await page.getByRole("button", { name: "Shiny Chain", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Shiny Chain", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".storage-board")).toHaveCount(0);
  await page.locator(".chain-choice").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.locator(".chain-choice")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await save(page)).huntTarget).toBe("Bulbasaur");
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await expect(page.locator(".home-chain")).toContainText("Shiny Chain");
  await expect(
    page.locator(".home-chain .home-card-label svg:first-child"),
  ).toHaveCount(1);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await expect(page.locator(".pokemon-row")).not.toHaveClass(/selected/);
  await expect(page.locator(".pokemon-row")).not.toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await nav(page).getByRole("button", { name: "Pokédex", exact: true }).click();
  await page.locator(".dex-row").filter({ hasText: "Bulbasaur" }).click();
  await expect(page.locator(".dex-record")).not.toContainText("Gender");
});
test("text and notification preferences persist, native music fades on leaving and moves do not stay focused", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.audioCalls = [];
    window.webkit = {
      messageHandlers: {
        rivalsAudio: {
          postMessage: async (d) => {
            window.audioCalls.push(d);
            return { ok: true, duration: 0.1, outputVolume: 0.7 };
          },
        },
      },
    };
  });
  await login(page);
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Battle Settings", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Text speed", exact: true })
    .selectOption("instant");
  await page.getByRole("button", { name: "Back from settings" }).click();
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Display duration", exact: true })
    .selectOption("2000");
  await page
    .getByRole("switch", { name: "General updates", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Battle Settings", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Text speed", exact: true }),
  ).toHaveValue("instant");
  await page.getByRole("button", { name: "Back from settings" }).click();
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "General updates", exact: true }),
  ).not.toBeChecked();
  await practice(page);
  const move = page.getByRole("button", {
    name: "Tackle Normal PP 35 / 35",
    exact: true,
  });
  await move.click();
  await expect(
    page.getByRole("button", { name: "Tackle Normal PP 34 / 35", exact: true }),
  ).toBeEnabled({ timeout: 15000 });
  expect(
    await page
      .locator(".battle-move")
      .first()
      .evaluate((n) => document.activeElement === n),
  ).toBe(false);
  await nav(page).getByRole("button", { name: "Home", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.audioCalls.some(
          (a) => a.action === "fade" && a.duration === 0.45,
        ),
      ),
    )
    .toBe(true);
});
test("Surf and rods render water/location header; fleeing leaves reward balances unchanged", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.trainer.xp = 514800;
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  const before = await save(page);
  await regions(page);
  await page
    .getByRole("button", { name: "Open Pallet Town", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Encounter Method", exact: true })
    .selectOption("super-rod");
  await page
    .getByRole("button", {
      name: "Explore Pallet Town · 1 ticket",
      exact: true,
    })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-environment",
    "water",
  );
  await expect(page.locator(".section-heading")).toContainText("Pallet Town");
  await expect(page.locator(".section-heading")).toContainText(
    "Water · Pallet Town",
  );
  await expect(
    page
      .locator(".battle-tabs")
      .getByRole("button", { name: "Run", exact: true }),
  ).toBeEnabled({ timeout: 15000 });
  await page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Run", exact: true })
    .click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  const after = await save(page);
  for (let k of ["research", "balls", "great", "candies"])
    expect(after[k], k).toBe(before[k]);
  expect(after.party.map((c) => [c.id, c.xp, c.level])).toEqual(
    before.party.map((c) => [c.id, c.xp, c.level]),
  );
  expect(after.tickets).toBe(before.tickets - 1);
});
test("notifications stack newest first, expire independently and swipe away without close buttons", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("rivals:notice", {
        detail: {
          id: 901,
          text: "First report",
          duration: 2400,
          category: "general",
        },
      }),
    );
  });
  await expect(
    page.getByRole("status").filter({ hasText: "First report" }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("rivals:notice", {
        detail: {
          id: 902,
          text: "Second report",
          duration: 2400,
          category: "general",
          species: "Pikachu",
        },
      }),
    );
  });
  const older = page.locator('[data-notice-id="901"]'),
    newer = page.locator('[data-notice-id="902"]');
  await expect(newer).toBeVisible();
  await expect
    .poll(
      async () => (await older.boundingBox()).y > (await newer.boundingBox()).y,
    )
    .toBe(true);
  await expect(page.locator(".game-notice button")).toHaveCount(0);
  await expect(
    newer.getByRole("img", { name: "Pikachu", exact: true }),
  ).toBeVisible();
  await expect(older).toHaveCount(0, { timeout: 5000 });
  await expect(newer).toBeVisible();
  const b = await newer.boundingBox();
  await drag(
    page,
    { x: b.x + 40, y: b.y + b.height / 2 },
    { x: b.x + 40, y: 4 },
  );
  await expect(newer).toHaveCount(0);
});
test("reward claims show actual details and outside taps dismiss popups", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.quests.daily.stats.catches = 10;
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Open research quests", exact: true })
    .click();
  const claim = page
    .getByRole("button", { name: "Claim reward", exact: true })
    .filter({ visible: true })
    .first();
  await claim.click();
  await expect(
    page.getByRole("dialog", { name: "Rewards received", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".reward-popup")).toContainText("Trainer XP");
  await page.locator(".reward-backdrop").click({ position: { x: 4, y: 4 } });
  await expect(
    page.getByRole("dialog", { name: "Rewards received", exact: true }),
  ).toHaveCount(0);
});
test("Collection supports pickup and drop in the first touch interaction", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    let base = d.player.party[0];
    d.player.party.push({
      ...base,
      id: "boxed-first-touch",
      species: "Pikachu",
    });
    d.player.boxSlots = Array(30).fill(null);
    d.player.boxSlots[0] = "boxed-first-touch";
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  const source = page
      .locator(".box-slot")
      .filter({ has: page.getByRole("img", { name: "Pikachu", exact: true }) }),
    target = page.locator(".empty-party-slot").first();
  await expect(source).not.toHaveClass(/selected/);
  const a = await source.boundingBox(),
    b = await target.boundingBox();
  await drag(
    page,
    { x: a.x + a.width / 2, y: a.y + a.height / 2 },
    { x: b.x + b.width / 2, y: b.y + b.height / 2 },
  );
  await expect
    .poll(async () => (await save(page)).teamIds.includes("boxed-first-touch"))
    .toBe(true);
  await expect(page.locator(".pokemon-values")).toHaveCount(0);
});

test("real Pokemon level notices use sprites, filter ordinary gains, and keep unlocks visible", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.items = { rarecandy: 3 };
    localStorage.setItem(k, JSON.stringify(d));
  });
  await page.reload();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Growth", exact: true }).click();
  await page
    .getByRole("button", { name: "Use Rare Candy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use 1 Rare Candy", exact: true })
    .click();
  const n = page
    .locator(".game-notice")
    .filter({ hasText: "Bulbasaur reached Lv. 6" });
  await expect(n).toBeVisible();
  await expect(
    n.getByRole("img", { name: "Bulbasaur", exact: true }),
  ).toBeVisible();
  await expect(n.locator('img[src*="rare_candy"]')).toHaveCount(0);
  await nav(page).getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page
    .getByRole("switch", { name: "Level-up notices", exact: true })
    .click();
  await nav(page).getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Growth", exact: true }).click();
  await page
    .getByRole("button", { name: "Use Rare Candy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use 1 Rare Candy", exact: true })
    .click();
  await expect(
    page.locator(".game-notice").filter({ hasText: "Bulbasaur reached Lv. 7" }),
  ).toBeVisible();
  await expect(
    page.locator(".game-notice").filter({ hasText: "Bulbasaur reached Lv. 7" }),
  ).toContainText("Leech Seed");
});
test("battle command theme and glass press feedback apply without losing opaque-mode motion", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("rivals.palette", "amethyst");
    localStorage.setItem("rivals.appearance", "dark");
  });
  await login(page);
  await practice(page);
  const fight = page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Fight", exact: true });
  const accent = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--accent)";
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  await expect(fight).toHaveCSS("background-color", accent);
  const c = await page.context().newCDPSession(page),
    b = await fight.boundingBox();
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: b.x + 20, y: b.y + 20 }],
  });
  await expect(fight).toHaveAttribute("data-press", "true");
  await expect
    .poll(() => fight.evaluate((n) => Number(getComputedStyle(n).scale)))
    .toBeLessThan(0.99);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
  await expect(fight).not.toHaveAttribute("data-press", "true");
  await page.screenshot({ path: "screenshots/after8-themed-battle.png" });
});
