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
}
async function seed(page, mode) {
  await page.evaluate((mode) => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key)),
      p = d.player;
    p.items = { oranberry: 2, charcoal: 2, rarecandy: 2 };
    p.research = 5000;
    if (mode !== "level")
      p.party.push({
        id: "boxed-pika",
        species: "Pikachu",
        level: 5,
        xp: 0,
        shiny: false,
      });
    if (mode === "lab") {
      p.trainer.xp = 514800;
      p.pokedex.caught = Array.from({ length: 40 }, (_, i) => i + 1);
      p.oak = {
        projects: { supplies: 600, ultra: 1000, curios: 2000 },
        trades: {},
      };
    }
    if (mode === "level") {
      p.trainer.xp = 1795;
      p.party[0].level = 6;
      p.party[0].xp = 90;
      p.trainer.monLevels[p.party[0].id] = 6;
    }
    localStorage.setItem(key, JSON.stringify(d));
    Object.keys(localStorage)
      .filter((k) => k.startsWith("rivals.level-notices.v1:"))
      .forEach((k) => localStorage.removeItem(k));
  }, mode);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
}
async function saved(page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
}
async function shot(page, name) {
  await page.screenshot({
    path: `screenshots/${name}.png`,
    animations: "disabled",
  });
}
test("give opens the whole Collection, detail Bag replaces and removes held items with conserved inventory", async ({
  page,
}) => {
  await login(page);
  await seed(page);
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Held", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Held items", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Equip", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Give Oran Berry", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Collection", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Give Oran Berry to Pikachu",
      exact: true,
    }),
  ).toBeEnabled();
  await shot(page, "give-item-collection");
  await page
    .getByRole("button", { name: "Give Oran Berry to Pikachu", exact: true })
    .click();
  expect(
    (await saved(page)).party.find((c) => c.id === "boxed-pika").heldItem,
  ).toBe("oranberry");
  expect((await saved(page)).items.oranberry).toBe(1);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await page.getByRole("button", { name: /Pikachu, level 5, stored/ }).click();
  await page.getByRole("button", { name: /Pikachu, level 5, stored/ }).click();
  await expect(
    page.getByRole("button", { name: "Held item: Oran Berry", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Held item: Oran Berry", exact: true })
    .click();
  await expect(page.locator(".bag-recipient")).toContainText("Pikachu");
  await page
    .getByRole("button", { name: "Give Charcoal", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Collection", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Held item: Charcoal", exact: true }),
  ).toBeVisible();
  expect((await saved(page)).items.oranberry).toBe(2);
  expect((await saved(page)).items.charcoal).toBe(1);
  await page
    .getByRole("button", { name: "Held item: Charcoal", exact: true })
    .click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  // Removing keeps the Bag open on the same Pokémon so another item can be given.
  await expect(page.locator(".bag-recipient")).toContainText("Holding nothing");
  expect((await saved(page)).items.charcoal).toBe(2);
  await shot(page, "held-item-detail-button");
});
test("region circles, source scenery, header filtering and unlocked approaches make compact location guides", async ({
  page,
}) => {
  await login(page);
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await expect(page.locator(".region-browser")).not.toContainText(
    /Gen I|Gen II|Gen III/,
  );
  await expect(page.locator(".region-starters")).toHaveCount(3);
  await expect(page.locator(".region-avatar")).toHaveCount(0);
  await shot(page, "compact-region-circles");
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  const filter = page.getByRole("combobox", {
    name: "Location type",
    exact: true,
  });
  await expect(filter).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kanto", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "Find a location" }),
  ).toBeVisible();
  await filter.selectOption("City / town");
  await expect(filter.locator("option:checked")).toHaveText("City / Town");
  await expect(page.locator(".kanto-location")).toHaveCount(7);
  await filter.selectOption("Route");
  await expect(page.locator(".kanto-location")).toHaveCount(25);
  await filter.selectOption("All");
  await expect(page.locator(".kanto-location")).toHaveCount(53);
  await shot(page, "kanto-filter-scenes");
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await expect(page.locator(".location-expedition-facts")).toContainText(
    "Lv. 2–5",
  );
  await expect(page.locator(".location-identity-hero img")).toHaveAttribute(
    "src",
    /scenes\/route-1.png$/,
  );
  await expect(page.locator(".location-expedition-facts")).not.toContainText(
    "4 hours",
  );
  await expect(page.locator(".location-expedition-facts")).toContainText(
    "1 ticket",
  );
  await expect(page.locator(".expedition-area-page")).not.toContainText(
    /Trainer Lv|City \/ town/,
  );
  await shot(page, "route-scenery-guide");
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open Route 19", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Encounter Method", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Explore Route 19 · 1 ticket",
      exact: true,
    }),
  ).toBeDisabled();
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k));
    d.player.trainer.xp = 1800;
    localStorage.setItem(k, JSON.stringify(d));
    Object.keys(localStorage)
      .filter((k) => k.startsWith("rivals.level-notices.v1:"))
      .forEach((k) => localStorage.removeItem(k));
  });
  await page.reload();
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page
    .getByRole("button", { name: "Open Route 19", exact: true })
    .click();
  await expect(
    page
      .getByRole("combobox", { name: "Encounter Method", exact: true })
      .locator("option"),
  ).toHaveText(["Old Rod"]);
  await shot(page, "unlocked-approaches");
});
test("unit exchanges step quantities, charge exact points and put compact purchase controls beside items", async ({
  page,
}) => {
  await login(page);
  await seed(page, "lab");
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  const row = page.locator(".lab-exchange").filter({ hasText: "Full Heal" });
  await expect(row.locator("output")).toHaveText("×1");
  await row
    .getByRole("button", { name: "Increase Full Heal quantity", exact: true })
    .click();
  await row
    .getByRole("button", { name: "Increase Full Heal quantity", exact: true })
    .click();
  await expect(row).toContainText("45 research points");
  await row
    .getByRole("button", { name: "Decrease Full Heal quantity", exact: true })
    .click();
  await expect(row.locator("output")).toHaveText("×2");
  await row
    .getByRole("button", { name: "Buy Full Heal", exact: true })
    .click();
  expect((await saved(page)).items.fullheal).toBe(2);
  expect((await saved(page)).research).toBe(4970);
  const text = await row.locator(".exchange-description").boundingBox(),
    button = await row
      .getByRole("button", { name: "Buy Full Heal", exact: true })
      .boundingBox();
  expect(button.x).toBeGreaterThan(text.x + text.width);
  await shot(page, "compact-unit-exchanges");
});
test("tints persist independently, original Rivals icons load, and level unlocks announce Trainer and Pokémon gains once", async ({
  page,
}) => {
  await login(page);
  await seed(page, "level");
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Train Bulbasaur · 10 points", exact: true })
    .click();
  await expect(
    page.getByRole("status", { name: "Level up", exact: true }),
  ).toContainText("Trainer reached Lv. 5");
  await expect(page.locator(".level-notice")).toContainText(
    "Old Rod expeditions",
  );
  await shot(page, "trainer-unlock-popup");
  await page
    .getByRole("button", { name: "Dismiss level notification", exact: true })
    .click();
  await expect(page.locator(".level-notice")).toContainText(
    "Bulbasaur reached Lv. 7",
  );
  await expect(page.locator(".level-notice")).toContainText("Leech Seed");
  await shot(page, "pokemon-unlock-popup");
  await page
    .getByRole("button", { name: "Dismiss level notification", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".level-notice")).toHaveCount(0);
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Appearance/ }).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  const defaultSwatch = page.locator(".tint-default");
  const defaultColor = await defaultSwatch.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await page
    .getByRole("group", { name: "Symbol tint", exact: true })
    .getByRole("button", { name: "Coral", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-tint", "coral");
  await expect(defaultSwatch).toHaveCSS("background-color", defaultColor);
  const tint = await nav(page)
    .getByRole("button", { name: "Pokémon", exact: true })
    .locator("svg")
    .evaluate((el) => getComputedStyle(el).color);
  expect(tint).toBe("rgb(255, 211, 195)");
  await page
    .getByRole("group", { name: "Color theme", exact: true })
    .getByRole("button", { name: "Ocean", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-tint", "coral");
  await expect(
    page
      .getByRole("group", { name: "App icons", exact: true })
      .getByRole("button"),
  ).toHaveCount(8);
  for (const name of ["Master Ball"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await shot(page, "spacious-theme-tints-icons");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tint", "coral");
  expect(await page.evaluate(() => localStorage.getItem("rivals.icon"))).toBe(
    "master-ball",
  );
});

test("a Pokémon level with no unlock uses a small notice and does not repeat after reload", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const k = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(k)),
      p = d.player;
    const c = p.party[0];
    c.species = "Charmander";
    c.level = 8;
    c.xp = 0;
    p.items.rarecandy = 1;
    p.trainer.xp = 0;
    p.trainer.monLevels[c.id] = 8;
    p.pokedex.caught.push("charmander");
    p.pokedex.seen.push("charmander");
    localStorage.setItem(k, JSON.stringify(d));
    Object.keys(localStorage)
      .filter((k) => k.startsWith("rivals.level-notices.v1:"))
      .forEach((k) => localStorage.removeItem(k));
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
  await expect(page.locator(".level-toast")).toContainText(
    "Charmander reached Lv. 9",
  );
  await expect(page.locator(".level-toast")).not.toContainText("UNLOCKED");
  await shot(page, "simple-level-notice");
  await page.reload();
  await expect(page.locator(".level-notice")).toHaveCount(0);
});
