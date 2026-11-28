import { test, expect } from "@playwright/test";
import { setup, battleChoice } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { gymTrainersAt } from "../shared/trainers.js";

// Earn the first win through the actual Guest engine, then open the between-battle UI.
function savedRun() {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    currentRegion: "kanto", regionsOpen: ["johto", "hoenn"], badges: ["boulder"],
    teamIds: data.player.teamIds.slice(0, 3),
    pokedex: { seen: [], caught: Array.from({ length: 60 }, (_, i) => `qa-${i}`) },
  });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  let battle = client.api("trainer/battle", { id: gymTrainersAt("cerulean-gym")[0].id }).battle;
  for (let i = 0; !battle.ended && i < 160; i++) battle = client.api("move", { choice: battleChoice(battle) }).battle;
  expect(battle.winner).toBe("JourneyQA");
  const saved = JSON.parse(store.getItem(GUEST_KEY));
  delete saved.battle;
  return JSON.stringify(saved);
}

test("Gym lists every step, preserves Bag/canceled exits and resets only confirmed departures", async ({ page, context }) => {
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.addInitScript(({ saved }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "1.5.9");
    localStorage.setItem("rivals.guest.v1", saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers"]));
  }, { saved: savedRun() });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();
  const gotIt = page.getByRole("button", { name: "Got it", exact: true });
  if (await gotIt.isVisible()) await gotIt.click();
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  const rows = page.locator(".trainer-battles .trainer-row");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).getByRole("button")).toBeEnabled();
  await expect(rows.nth(0)).toContainText("2.");
  await expect(rows.nth(1).getByRole("button")).toBeDisabled();
  await expect(rows.nth(2).getByRole("button")).toBeDisabled();
  await expect(rows.nth(2)).toContainText("Defeated");
  await expect(rows.nth(2)).toContainText("1.");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "screenshots/gym-run-portrait.png", fullPage: true });
  const back = page.getByRole("button", { name: "Back to Kanto", exact: true });
  await back.click();
  const warning = page.getByRole("dialog", { name: "Leave the Gym?" });
  await expect(warning).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "screenshots/gym-run-leave.png" });
  await page.getByRole("button", { name: "Stay in Gym", exact: true }).click();
  await expect(warning).toHaveCount(0);
  await expect(page.locator(".gym-run-status")).toContainText("1 of 3");
  // A real touch back-swipe must also ask before changing location.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 40, y: 480 }] });
  for (let x = 60; x <= 300; x += 30) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: 480 }] });
    await page.waitForTimeout(15);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "Stay in Gym", exact: true }).click();
  await expect(warning).toHaveCount(0);
  await page.getByRole("region", { name: "Gym run" }).getByRole("button", { name: "Bag", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  await expect(page.locator(".gym-run-status")).toContainText("1 of 3");
  for (const viewport of [{ width: 852, height: 393 }, { width: 320, height: 700 }]) {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `screenshots/gym-run-${viewport.width}.png`, fullPage: true });
  }
  await back.click();
  await page.getByRole("button", { name: "Leave and reset", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open Cerulean Gym", exact: true })).toBeVisible();
  const player = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect(player.gymRun.active).toBe(false);
  expect(player.gymRun.outcome).toBe("left");
  expect(player.badges).toEqual(["boulder"]);
  await page.getByRole("button", { name: "Open Cerulean Gym", exact: true }).click();
  await expect(rows.nth(0).getByRole("button")).toBeEnabled();
  await expect(rows.nth(1).getByRole("button")).toBeDisabled();
  await expect(rows.nth(2).getByRole("button")).toBeDisabled();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
