import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Main 5.0.0 opens all six release illustrations", async ({ page }) => {
  const version = "5.0.0";
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data, seen }) => {
    Object.assign(localStorage, {
      "rivals.mode": "guest",
      "rivals.whats-changed.v1": seen,
      "rivals.tipsSeen.v1": JSON.stringify(["items", "journal", "research", "pokemon", "quests"])
    });
    localStorage.setItem(key, JSON.stringify(data));
  }, { key: GUEST_KEY, data, seen: "4.18.0" });
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await dialog.getByRole("button", { name: "See what changed", exact: true }).click();
  const stage = dialog.locator(".release-tour-stage");
  for (const [i, id] of ["season-2-countdown", "season-1-welcome", "season-goals", "rare-candy-level-preview", "pokedex-search", "hunt-next-encounter"].entries()) {
    if (i) await dialog.getByRole("button", { name: /Next/ }).click();
    await expect(stage).toHaveAttribute("data-demo", id);
    await expect.poll(() => stage.locator("img").evaluateAll((images, v) =>
      images.some(image => image.complete && image.naturalWidth >= 100 && image.src.includes("/whats-new/" + v + "/"))
    , version)).toBe(true);
  }
});
