import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test.setTimeout(35_000);

async function enterMoves(page, enabled) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  Object.assign(data.player.items, { tm30: 3, hm04: 1 });
  await page.route("**/api/**", (route) => route.abort());
  await page.addInitScript(({ data, enabled, key }) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.menuPreview.v1", enabled ? "1" : "0");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    }
    const viewport = new EventTarget();
    viewport.fixedHeight = null;
    viewport.offsetTop = 0;
    viewport.scale = 1;
    Object.defineProperty(viewport, "height", { get: () => viewport.fixedHeight ?? innerHeight });
    Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
  }, { data, enabled, key: GUEST_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.locator(".home-party-sprites button").first().click();
  await page.getByRole("button", { name: "Moves", exact: true }).click();
}

async function save(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
}

test("move preview follows source filters, fits keyboard and confirms one TM replacement", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await enterMoves(page, true);
  const learner = page.getByRole("dialog", { name: "Learn a move" });
  await expect(learner).toBeVisible();
  await learner.getByRole("button", { name: "Learned", exact: true }).click();
  await expect(learner.locator(".learner-entry").first()).toBeVisible();
  await expect(learner.locator(".learner-entry").getByText("Learned", { exact: true })).toHaveCount(0);
  await learner.getByRole("button", { name: "HMs", exact: true }).click();
  const strength = learner.getByRole("button", { name: /Strength/ });
  await expect(strength).toBeVisible();
  await expect(learner.getByText("HM04 · Reusable")).toHaveCount(0);
  await strength.click();
  await expect(learner.locator(".learner-description > :first-child")).toHaveText("HM04 · Reusable");
  await strength.click();
  await learner.getByRole("button", { name: "TMs", exact: true }).click();
  const field = learner.getByRole("searchbox", { name: "Search moves" });
  await field.fill("TM30");
  const move = learner.getByRole("button", { name: /Shadow Ball/ });
  await expect(move).toBeVisible();
  await expect(learner.locator(".learner-machine-pill")).toHaveCount(0);
  await expect(learner.getByText("TM30 ×3", { exact: true })).toHaveCount(0);
  await expect(move).toHaveCSS("border-radius", "16px");
  await page.evaluate(() => {
    window.visualViewport.fixedHeight = 283;
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  const frame = await learner.boundingBox();
  const search = await field.boundingBox();
  const result = await move.boundingBox();
  expect(frame.height).toBeLessThanOrEqual(283);
  expect(search.y + search.height).toBeLessThan(283);
  expect(result.y + result.height).toBeLessThan(283);
  await move.click();
  await page.evaluate(() => {
    window.visualViewport.fixedHeight = null;
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect(learner.locator(".learner-description > :first-child")).toHaveText("TM30 · 3 available");
  await learner.getByRole("button", { name: "Choose replacement" }).click();
  const replace = page.getByRole("dialog", { name: "Replace a move" });
  await expect(replace.getByText("Uses one TM30.")).toBeVisible();
  const confirm = replace.getByRole("button", { name: "Replace move", exact: true });
  await expect(confirm).toBeDisabled();
  await replace.getByRole("button", { name: /Thunderbolt/ }).click();
  await expect(replace.getByText("Thunderbolt → Shadow Ball")).toBeVisible();
  expect((await save(page)).items.tm30).toBe(3);
  await confirm.click();
  await expect(replace).toHaveCount(0);
  await expect(page.getByText("Learned Shadow Ball!", { exact: true })).toBeVisible();
  await expect.poll(async () => (await save(page)).party[0].moveIds).toEqual(["psychic", "shadowball", "icebeam", "flamethrower"]);
  expect((await save(page)).items.tm30 ?? 0).toBe(2);
});

test("All groups matching moves and uses the shared page and action styles", async ({ page }) => {
  await enterMoves(page, true);
  const learner = page.getByRole("dialog", { name: "Learn a move" });
  const header = learner.locator(".subpage-heading");
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("Learn a move");
  await expect(header.getByRole("button", { name: "Back to Pokémon details" })).toHaveClass(/back-arrow/);
  await expect(learner.locator(".learner-group-title")).toHaveText(["Learned", "TMs", "HMs"]);
  await expect(learner.getByRole("region", { name: "TMs", exact: true }).getByRole("button", { name: /Shadow Ball/ })).toBeVisible();
  await expect(learner.getByRole("region", { name: "HMs", exact: true }).getByRole("button", { name: /Strength/ })).toBeVisible();
  await expect(learner.locator(".learner-footer")).toHaveCount(0);

  const search = learner.getByRole("searchbox", { name: "Search moves" });
  await search.fill("tm30");
  await expect(learner.locator(".learner-group-title")).toHaveText(["TMs"]);
  await learner.getByRole("button", { name: /Shadow Ball/ }).click();
  await expect(learner.locator("footer .panel").getByRole("button", { name: "Choose replacement" })).toBeEnabled();
  await learner.getByRole("button", { name: "Choose replacement" }).click();
  const replacement = page.getByRole("dialog", { name: "Replace a move" });
  await expect(replacement.locator("footer .panel").getByRole("button", { name: "Replace move" })).toBeDisabled();
  await replacement.getByRole("button", { name: "Back to available moves" }).click();
  await expect(search).toHaveValue("tm30");
  await learner.getByRole("button", { name: "TMs", exact: true }).click();
  await expect(learner.locator(".learner-group-title")).toHaveCount(0);
  await search.fill("no-such-move");
  await expect(learner.getByText("No moves match these filters.")).toBeVisible();
  await expect(learner.locator(".learner-group-title")).toHaveCount(0);
});

test("classic Moves dialog remains available with the preview off", async ({ page }) => {
  await enterMoves(page, false);
  const classic = page.getByRole("dialog", { name: "Moves", exact: true });
  await expect(classic.getByRole("button", { name: /Choose a move to learn/ })).toBeVisible();
  await expect(page.locator(".move-learner-page")).toHaveCount(0);
});
