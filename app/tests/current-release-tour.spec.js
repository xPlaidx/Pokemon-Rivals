import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("this signed release's compiled UI opens all five What's Changed illustrations", async ({ page }) => {
  const version = process.env.RIVALS_VERIFY_VERSION;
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
  }, { key: GUEST_KEY, data, seen: version === "4.2.1" ? "4.1.7" : "4.2.0" });
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await dialog.getByRole("button", { name: "See what changed", exact: true }).click();
  const stage = dialog.locator(".release-tour-stage");
  for (const [i, id] of ["restock-421", "shiny-roster-421", "compare-421", "ev-spread-421", "code-import-421"].entries()) {
    if (i) await dialog.getByRole("button", { name: /Next/ }).click();
    await expect(stage).toHaveAttribute("data-demo", id);
    await expect.poll(() => stage.locator("img").evaluateAll((images, v) =>
      images.some(image => image.complete && image.naturalWidth >= 100 && image.src.includes("/whats-new/" + v + "/"))
    , version)).toBe(true);
  }
});
