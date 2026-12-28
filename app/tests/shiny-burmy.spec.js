import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("a previously caught shiny Plant Cloak Burmy displays the corrected sprite", async ({ page }) => {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  Object.assign(save.player.party[0], { species: "Burmy", nickname: "Plant Shiny", form: 0, shiny: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(({ key, save }) => {
    Object.assign(localStorage, {
      [key]: JSON.stringify(save), "rivals.mode": "guest", "rivals.whats-changed.v1": "999.9.9",
      "rivals.tipsSeen.v1": JSON.stringify(["pokemon"]), "rivals.game-preferences.v1": JSON.stringify({visualStyle:"gen3"}),
    });
  }, { key: GUEST_KEY, save });
  await page.route("**/api/**", route => route.abort());
  const broken = [];
  page.on("response", response => {
    if (response.url().includes("/sprites/") && response.status() >= 400) broken.push(response.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
  const row = page.locator(".pokemon-row").filter({ hasText: "Plant Shiny" });
  await expect(row.locator("image").first()).toHaveAttribute("href", /gen4-shiny\/burmy\.png$/);
  await row.click();
  const detail = page.locator(".pokemon-detail-values .values-hero");
  await expect(detail.locator(".shiny-mark")).toBeVisible();
  await expect(detail.locator("image").first()).toHaveAttribute("href", /gen4-shiny\/burmy\.png$/);
  expect(broken).toEqual([]);
});
