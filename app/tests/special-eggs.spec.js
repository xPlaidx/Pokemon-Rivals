import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { addEgg, ensureEggState, hatchEgg, SPECIAL_EGG_MIN } from "../shared/eggs.js";

test("Special Egg discovery is a saved mystery popup with no milestone counter", async ({ page }) => {
  const { store } = setup(); const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  ensureEggState(p).specialHatchTarget = SPECIAL_EGG_MIN;
  for (let i = 0; i < SPECIAL_EGG_MIN; i++) hatchEgg(p, addEgg(p, { species: "Pidgey", tier: "common" }));
  p.eggs.hatched = [];
  const calls = [], errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/**", r => { calls.push(r.request().url()); return r.abort(); });
  await page.addInitScript(({ saved }) => {
    if (sessionStorage.getItem("special-test-seeded")) return;
    sessionStorage.setItem("special-test-seeded", "1");
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", saved);
    const player = JSON.parse(saved).player;
    localStorage.setItem(`rivals.egg-notice.v1:guest:${player.trainerId || player.name}`, String(player.eggs.receivedCount - player.eggs.specialReceivedCount));
    localStorage.setItem("rivals.eggsIntroSeen", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers", "research", "quests", "journal", "pokemon", "idle", "oak-lab"]));
  }, { saved: JSON.stringify(data) });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const whatsNew = page.getByRole("button", { name: "Got it", exact: true });
  if (await whatsNew.isVisible()) await whatsNew.click();
  const popup = page.getByRole("dialog", { name: "You found a Special Egg!" });
  await expect(popup).toBeVisible({ timeout: 30000 });
  await expect(popup).toContainText("Hatch it to see what is inside.");
  await expect(popup.locator(".egg-art img")).toHaveAttribute("src", /\/art\/special-eggs\/tall-egg\.png$/);
  await expect(popup).not.toContainText(/10|hatches|progress|Bulbasaur|Lapras|Porygon/);
  for (const size of [{ width: 393, height: 852 }, { width: 320, height: 568 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(size);
    await expect(popup.getByRole("button", { name: "Wonderful!" })).toBeInViewport();
    const bounds = await popup.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0); expect(bounds.x + bounds.width).toBeLessThanOrEqual(size.width + 1);
    await page.screenshot({ path: `work/special-eggs-${size.width}.png`, animations: "disabled" });
  }
  await popup.getByRole("button", { name: "Wonderful!" }).click();
  await expect(popup).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(popup).toHaveCount(0);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Pokémon/ }).click();
  const eggsButton = page.getByRole("button", { name: /^Eggs waiting:/ });
  await expect(eggsButton.locator("img")).toHaveAttribute("src", /\/art\/special-eggs\/tall-egg\.png$/);
  await eggsButton.click();
  const special = page.locator('.egg-square[data-tier="special"]');
  await expect(special).toContainText("Special");
  await expect(page.locator(".eggs-panel")).not.toContainText(/toward your next|\d+\s*\/\s*10/);
  await special.click();
  const sheet = page.getByRole("dialog", { name: "Special egg", exact: true });
  await expect(sheet).toBeVisible(); await expect(sheet.getByRole("button", { name: "Sell", exact: true })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Incubate", exact: true }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect(saved.eggs.list.find(e => e.special).since).not.toBeNull();
  expect(saved.eggs.specialDiscoveries).toEqual([]);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    data.player.eggs.list.find(e => e.special).since = Date.now() - 6 * 86400000;
    localStorage.setItem("rivals.guest.v1", JSON.stringify(data));
  });
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(page.locator(".hx-tag")).toHaveText("Special egg");
  await expect(page.locator('.hx-stage[data-tier="special"]')).toBeVisible();
  for (const [frame, file] of [["f0", "tall-egg"], ["f1", "tall-egg-crack-1"], ["f2", "tall-egg-crack-2"], ["f3", "tall-egg-crack-3"]]) {
    await expect(page.locator(`.hx-frame.${frame} img`)).toHaveAttribute("src", `/art/special-eggs/${file}.png`);
  }
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "work/special-eggs-hatched.png", animations: "disabled" });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".hatch-popup")).toHaveCount(0);
  const hatched = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect(hatched.eggs.specialHatchProgress).toBe(0);
  expect(hatched.eggs.list.filter(e => e.special)).toHaveLength(0);
  expect(calls).toEqual([]); expect(errors).toEqual([]);
});
