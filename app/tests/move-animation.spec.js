import { test, expect } from "@playwright/test";
// The first-run welcome tour covers the tabs for a new guest.
async function skipWelcome(page) {
  const skip = page
    .getByRole("dialog", { name: "Welcome to Pokémon Rivals" })
    .getByRole("button", { name: "Skip", exact: true });
  try {
    await skip.click({ timeout: 4000 });
  } catch {}
}
for (const [species, move, kind] of [
  ["Bulbasaur", "Vine Whip", "whip"],
  ["Charmander", "Ember", "fire"],
  ["Squirtle", "Water Gun", "water"],
]) {
  test(`original Emerald ${move} sequence renders and completes`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/**", (r) => r.abort());
    await page.goto("/");
    await page.getByRole("button", { name: "Guest", exact: true }).click();
    await page
      .getByRole("button", { name: "Play as guest", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
    ).toBeVisible();
    await skipWelcome(page);
    await page.evaluate((species) => {
      const key = "rivals.guest.v1",
        d = JSON.parse(localStorage.getItem(key));
      Object.assign(d.player.party[0], { species, level: 15, xp: 0 });
      delete d.player.party[0].moves;
      delete d.player.party[0].condition;
      localStorage.setItem(key, JSON.stringify(d));
    }, species);
    await page.reload();
    await skipWelcome(page);
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Expeditions", exact: true })
      .click();
    await page
      .locator(".expedition-region")
      .filter({ hasText: "Kanto" })
      .click();
    await page
      .getByRole("button", { name: "Open Route 1", exact: true })
      .click();
    await page
      .getByRole("button", { name: /^Explore Route 1/ })
      .click();
    await expect(page.locator(".battle-canvas canvas")).toBeVisible();
    await page.getByRole("button", { name: new RegExp(`^${move} PP`) }).click();
    await expect(page.locator(".battle-canvas")).toHaveAttribute(
      "data-animation-kind",
      kind,
      { timeout: 10000 },
    );
    await page.waitForTimeout(420);
    await page.screenshot({ path: `screenshots/move-${kind}.png` });
    await expect(page.locator(".battle-message")).not.toContainText(
      `used ${move}`,
      { timeout: 10000 },
    );
    expect(errors).toEqual([]);
  });
}
