import { test, expect } from "@playwright/test";
async function login(page, simulated = false) {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  // Simulated is hidden: five quick taps on the version label show it.
  if (simulated)
    for (let i = 0; i < 5; i++) await page.locator(".wv2-footer").click();
  else
    await page
      .getByRole("button", { name: "Guest", exact: true })
      .click();
  await page
    .getByRole("button", {
      name: simulated ? "Play simulated" : "Play as guest",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
}
const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
const save = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
test("Oak funding, exchanges, inventory equipment and manual item turns persist offline", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key));
    d.player.research = 2000;
    d.player.trainer.xp = 514800;
    d.player.pokedex.caught = Array.from({ length: 40 }, (_, i) => i + 1);
    d.player.oak = { projects: { supplies: 550, ultra: 1000 }, trades: {} };
    d.player.items = { potion: 3, oranberry: 2, rarecandy: 1 };
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await expect(
    page.getByRole("timer", { name: "Journal refresh" }),
  ).toContainText("Weekly");
  await expect(page.locator(".home-quests-link")).toContainText("Journal");
  await expect(page.locator(".home-research-row")).not.toContainText(
    /View and Spend|Daily and Weekly/,
  );
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Contribute 50 to Field supply research",
      exact: true,
    })
    .click();
  await expect(page.locator(".lab-project").first()).toContainText("Unlocked");
  expect((await save(page)).research).toBe(1950);
  await page
    .getByRole("button", { name: "Buy Rare Candy", exact: true })
    .click();
  expect((await save(page)).items.rarecandy).toBe(2);
  await page.screenshot({
    path: "screenshots/oak-lab.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Held", exact: true }).click();
  await page
    .getByRole("button", { name: "Give Oran Berry", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Give Oran Berry to Bulbasaur", exact: true })
    .click();
  expect((await save(page)).party[0].heldItem).toBe("oranberry");
  await page.getByRole("button", { name: "Growth", exact: true }).click();
  await page
    .getByRole("button", { name: "Use Rare Candy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use 1 Rare Candy", exact: true })
    .click();
  expect((await save(page)).party[0].level).toBe(6);
  await page.screenshot({
    path: "screenshots/items-bag.png",
    animations: "disabled",
  });
  await page.reload();
  expect((await save(page)).party[0].heldItem).toBe("oranberry");
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await expect(page.locator(".location-identity-hero img")).toHaveAttribute(
    "src",
    /scenes\/route-1.png$/,
  );
  await expect(
    page.locator(".expedition-area-page .app-select-control"),
  ).toHaveCSS("backdrop-filter", /blur/);
  await page.screenshot({
    path: "screenshots/liquid-approach.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: /^Explore .* · 1 ticket$/ }).click();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  // Potion at full HP is rejected atomically; a legal X Attack advances one real engine turn.
  await page.getByRole("button", { name: /^Potion/ }).click();
  await expect(page.getByRole("alert")).toContainText("already has full HP");
  expect((await save(page)).items.potion).toBe(3);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key));
    d.player.items.xattack = 1;
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.getByRole("button", { name: /^Explore .* · 1 ticket$/ }).click();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.getByRole("button", { name: /^X Attack/ }).click();
  await expect(page.locator(".turn-badge")).toHaveText("TURN 2");
  expect((await save(page)).items.xattack).toBe(0);
  expect(errors).toEqual([]);
});
test("compact hero, collection corners, Dex region filter and two simulated friend challenges", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, true);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  const track = page.getByRole("button", { name: "Track", exact: true }),
    train = page.getByRole("button", { name: "Train", exact: true });
  const t = await track.boundingBox(),
    r = await train.boundingBox();
  expect(Math.abs(t.x - r.x)).toBeLessThan(2);
  expect(r.y).toBeGreaterThan(t.y);
  await expect(page.locator(".values-hero .type.grass")).toHaveCSS(
    "background-color",
    "rgb(120, 200, 80)",
  );
  await expect(
    page.getByText("Level-Up Learnset", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Emerald level up learnset", { exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "screenshots/compact-pokemon-detail.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Back to Pokémon", exact: true })
    .click();
  await page.getByRole("button", { name: "Collection", exact: true }).click();
  await expect(page.locator(".storage-box")).toHaveCSS("overflow", "visible");
  await page.screenshot({
    path: "screenshots/collection-spacing.png",
    animations: "disabled",
  });
  await nav(page).getByRole("button", { name: "Pokédex", exact: true }).click();
  await expect(page.getByLabel("Region", { exact: true })).toHaveValue("all");
  await expect(
    page.getByText("Kanto National Order", { exact: true }),
  ).toHaveCount(0);
  await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Battles", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".simulated-friend")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "screenshots/simulated-rivals.png",
    animations: "disabled",
  });
  await page
    .locator(".simulated-friend")
    .filter({ hasText: "Maya" })
    .getByRole("button", { name: "Challenge" })
    .click();
  await page
    .getByRole("button", { name: "Rental battle", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Start simulated battle", exact: true })
    .click();
  await expect(page.locator(".battle-canvas canvas")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Run", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  expect(errors).toEqual([]);
});

test("idle loot uses its own ledger, shows Emerald item art and never spends bag healing items", async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key));
    d.player.party[0].level = 100;
    d.player.party[0].species = "Venusaur";
    d.player.items = { potion: 3, superpotion: 2 };
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page
    .getByRole("button", { name: "Idle Route 1 · 1 ticket", exact: true })
    .click();
  await page.getByLabel("Poké Balls", { exact: true }).fill("0");
  await page
    .getByRole("button", {
      name: "Start idle expedition · 1 ticket",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Close expedition summary", exact: true })
    .click();
  await page.evaluate(() => {
    const key = "rivals.guest.v1",
      d = JSON.parse(localStorage.getItem(key)),
      s = d.player.idleExpedition;
    s.seed = 12345;
    s.startedAt -= 14400001;
    s.endsAt -= 14400001;
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  const summary = page.getByRole("dialog", {
    name: "Expedition Summary",
    exact: true,
  });
  await expect(summary).toContainText("Items found");
  await expect(summary.locator("img.item-icon").first()).toBeVisible();
  const p = await save(page),
    loot = p.idleSummary.items;
  expect(Object.values(loot).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  expect(p.items.potion).toBe(3 + (loot.potion || 0));
  expect(p.items.superpotion).toBe(2 + (loot.superpotion || 0));
  await page.screenshot({
    path: "screenshots/idle-items-summary.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const after = await save(page);
  await page.reload();
  expect((await save(page)).items).toEqual(after.items);
  await expect(
    page.getByRole("button", { name: "Open party", exact: true }),
  ).toBeVisible();
  const idle = await page.locator(".home-activity-card").boundingBox(),
    chain = await page.locator(".chain-card-v2").boundingBox();
  expect(idle.y + idle.height).toBeLessThan(chain.y);
});
