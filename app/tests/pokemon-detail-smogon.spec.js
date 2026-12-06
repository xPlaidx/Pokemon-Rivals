import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const guide = "https://www.smogon.com/dex/dp/pokemon/dratini/";

async function enter(page, native) {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  save.player.trainerBattles.rival.done = [];
  Object.assign(save.player.party[0], { species: "Dratini", nickname: "Wriggles" });
  if (native) save.player.daycare = { pairs: [{ a: null, b: null, last: Date.now(), eggs: [] }] };
  else delete save.player.daycare;
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ save, key, native }) => {
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "eggs", "daycare"]));
    if (native) {
      window.referencePages = [];
      window.webkit = { messageHandlers: { rivalsBrowser: { postMessage: (url) => window.referencePages.push(url) } } };
    }
  }, { save, key: GUEST_KEY, native });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.locator(".home-party-sprites button").first().click();
  const details = page.locator(".pokemon-detail-page");
  await expect(details.getByText("Wriggles", { exact: true })).toBeVisible();
  return details;
}

test("Smogon replaces the deposit shortcut and opens the current species in the iPhone reference browser", async ({ page }) => {
  const details = await enter(page, true);
  const link = details.getByRole("link", { name: "Smogon" });
  await expect(details.getByRole("button", { name: "Send to Day Care" })).toHaveCount(0);
  await expect(details.getByRole("button", { name: "Move to box" })).toBeVisible();
  await expect(link).toHaveAttribute("href", guide);
  const rect = await link.boundingBox();
  expect(rect.height).toBeGreaterThanOrEqual(44);
  expect(rect.x + rect.width).toBeLessThanOrEqual(320);
  await link.click();
  expect(await page.evaluate(() => window.referencePages)).toEqual([guide]);
  await expect(details.getByText("Wriggles", { exact: true })).toBeVisible();
});

test("Smogon opens a separate tab even when Day Care hasn’t been unlocked", async ({ page, context }) => {
  await context.route(guide, route => route.fulfill({ body: "Dratini strategy" }));
  const details = await enter(page, false);
  const link = details.getByRole("link", { name: "Smogon" });
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await expect(tab).toHaveURL(guide);
  await expect(tab.locator("body")).toHaveText("Dratini strategy");
  await expect(details.getByText("Wriggles", { exact: true })).toBeVisible();
});

test("Smogon uses the same label size as PokémonDB and Serebii", async ({ page }) => {
  const details = await enter(page, false);
  const smogon = details.getByRole("link", { name: "Smogon", exact: true });
  const otherLinks = ["PokémonDB", "Serebii"].map(name => details.getByRole("button", { name, exact: true }));
  const fontSize = locator => locator.evaluate(el => getComputedStyle(el).fontSize);
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(smogon).toBeVisible();
    const sizes = await Promise.all([smogon, ...otherLinks].map(fontSize));
    expect(sizes).toEqual([sizes[1], sizes[1], sizes[1]]);
    const rect = await smogon.boundingBox();
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width);
  }
});
