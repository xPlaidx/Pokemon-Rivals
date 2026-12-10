import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function delayStartup(page, outcome) {
  const { store } = setup();
  const { player } = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "startup-fixture");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  });
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") {
      await gate;
      if (outcome === "expired") return route.fulfill({ status: 401, json: { error: "Please sign in again." } });
      return route.fulfill({ json: player });
    }
    return route.fulfill({ json: path === "/api/battle" ? null : [] });
  });
  return resume;
}

for (const outcome of ["signed in", "expired"]) {
  test(`one intro holds on slow launch, then opens ${outcome === "expired" ? "sign-in" : "Home"}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const resume = await delayStartup(page, outcome);
    try {
      await page.goto("/");
      const intro = page.locator(".opening-animation");
      await expect(intro).toBeVisible();
      await expect(intro).toHaveAttribute("data-phase", "hold");
      await expect(page.locator(".loading-screen, .loading-mark")).toHaveCount(0);
      await expect(page.getByText("Opening Rivals…", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
      resume();
      await expect(intro).toHaveCount(0);
      if (outcome === "expired") await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
      else await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    } finally {
      resume();
    }
  });
}

test("Reduce Motion skips the startup animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const resume = await delayStartup(page, "signed in");
  try {
    await page.goto("/");
    await expect(page.locator(".opening-animation, .loading-screen, .loading-mark")).toHaveCount(0);
    resume();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  } finally {
    resume();
  }
});
