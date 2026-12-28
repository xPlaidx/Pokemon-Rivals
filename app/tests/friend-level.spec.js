import { test, expect } from "@playwright/test";
import { createGuestClient, SIMULATED_KEY } from "../src/guest.js";
test("simulated friend battle displays level 50 without changing saved levels", async ({ page }) => {
  const data = new Map(), store = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const client = createGuestClient(store, { simulated: true }); client.start();
  const raw = JSON.parse(store.getItem(SIMULATED_KEY));
  raw.player.party = [5, 50, 100].map((level, i) => ({ id: `ui-${i}`, species: ["Pikachu", "Abra", "Bulbasaur"][i], level, xp: 7, growthVersion: 1, moveIds: ["tackle"] }));
  raw.player.teamIds = raw.player.party.map(c => c.id); raw.player.starterPending = false; raw.player.rivalPending = false;
  const errors = [], calls = []; page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/**", r => { calls.push(r.request().url()); return r.abort(); });
  await page.addInitScript(saved => {
    localStorage.setItem("rivals.mode", "simulated"); localStorage.setItem("rivals.simulated.v1", saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers", "pokemon", "idle", "battle"]));
  }, JSON.stringify(raw));
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const intro = page.getByRole("button", { name: "Got it", exact: true }); if (await intro.isVisible()) await intro.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await page.locator(".simulated-friend").filter({ hasText: "Test Trainer" }).getByRole("button", { name: "Battle", exact: true }).click();
  await expect(page.locator(".simulated-invite")).toContainText("Both teams battle at Lv. 50.");
  await page.getByRole("button", { name: "Start simulated battle", exact: true }).click();
  await expect(page.locator(".battle-stage")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".battle-stage").getByText("Lv. 50", { exact: true })).toHaveCount(2);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.simulated.v1")).player);
  expect(saved.party.slice(0, 3).map(c => c.level)).toEqual([5, 50, 100]);
  await page.screenshot({ path: "work/friend-level-50/browser.png", animations: "disabled" });
  expect(errors).toEqual([]); expect(calls).toEqual([]);
});
