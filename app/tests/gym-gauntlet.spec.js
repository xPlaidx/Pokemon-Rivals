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
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.guest.v1", saved);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym", "trainers"]));
  }, { saved: savedRun() });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
  const seasonal=page.locator(".world-event-announcement").getByRole("button",{name:"Got it",exact:true});
  if(await seasonal.isVisible())await seasonal.click();
  const gotIt = page.getByRole("button", { name: "Got it", exact: true });
  if (await gotIt.isVisible()) await gotIt.click();
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  const trainers = page.getByRole("region", { name: "Gym Trainers", exact: true });
  const header = trainers.locator(".section-title-row");
  const info = header.getByRole("button", { name: "How Gyms work", exact: true });
  const bag = header.getByRole("button", { name: "Bag", exact: true });
  await expect(header.getByRole("heading", { name: "Gym Trainers", exact: true })).toBeVisible();
  const toggle = header.getByRole("button", { name: "Gym Trainers", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(trainers.locator(".trainer-row").first()).toBeHidden();
  await expect(bag).toBeVisible();
  await expect(trainers.getByText(/Leaving the Gym or losing resets/)).toHaveCount(0);
  await info.click();
  const rules = page.getByRole("dialog", { name: "How Gyms work" });
  await expect(rules.getByText(/all in one visit/)).toBeVisible();
  await expect(rules.getByText(/Use Bag items between battles/)).toBeVisible();
  await expect(rules.getByText(/You cannot change your party/)).toBeVisible();
  await rules.getByRole("button", { name: "Got it", exact: true }).click();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const rows = trainers.locator(".trainer-row");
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
  await bag.click();
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  await expect(page.locator(".gym-run-status")).toContainText("1 of 3");
  for (const viewport of [{ width: 852, height: 393 }, { width: 320, height: 700 }]) {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const [barBox, bagBox, infoBox] = await Promise.all([header.boundingBox(), bag.boundingBox(), info.boundingBox()]);
    expect(Math.abs(barBox.x + barBox.width - bagBox.x - bagBox.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(infoBox.y + infoBox.height / 2 - bagBox.y - bagBox.height / 2)).toBeLessThanOrEqual(1);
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
  await expect(bag).toHaveCount(0);
  await expect(trainers.locator(".gym-run-status")).toHaveCount(0);
  await expect(info).toBeVisible();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
