import { test, expect } from "@playwright/test";
import { Battle } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";

// The SUBSTITUTE doll (the Emerald cartridge picture) replaces the Pokémon on the field: it drops in with the move, stays while
// the substitute is up, goes away with a recall, and breaks. Singles and doubles share one implementation.
const shots = process.env.DOLL_SHOTS;

function singles({ fragile = false } = {}) {
  const { store, client } = setup();
  let d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  d.player.trainerBattles.rival.done = [];
  d.player.party.forEach((c) => Object.assign(c, { level: 50, xp: 0 }));
  d.player.party[0].moveIds = ["substitute", "tackle"];
  store.setItem(GUEST_KEY, JSON.stringify(d));
  client.api("expedition", { region: "forest" });
  d = JSON.parse(store.getItem(GUEST_KEY));
  if (fragile) {
    // A battle resumed with a doll already up, one hit from breaking.
    const b = Battle.fromJSON(d.battle.state);
    const mon = b.p1.active[0];
    mon.addVolatile("substitute");
    mon.volatiles.substitute.hp = 1;
    b.makeRequest("move");
    d.battle.state = b.toJSON();
    b.destroy();
  }
  return d;
}
function doubles() {
  const { store, client } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "hoenn", regionsOpen: ["hoenn"], teamIds: ["qa-0", "qa-1"] });
  Object.assign(d.player.party[0], { species: "Persian", level: 50, moveIds: ["substitute", "tackle"] });
  Object.assign(d.player.party[1], { species: "Raichu", level: 50, moveIds: ["substitute", "tackle"] });
  store.setItem(GUEST_KEY, JSON.stringify(d));
  client.api("trainer/battle", { id: "hoenn-amy_and_liv_1" });
  return JSON.parse(store.getItem(GUEST_KEY));
}
async function enter(page, d) {
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.6.3");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ textSpeed: "instant", battleSpeed: "fast", muteByDefault: true }));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "gym", "trainers", "research", "quests", "journal", "pokemon", "oak-lab"]));
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
}
async function shot(page, name) {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: `${shots}/${name}.png` });
}
const canvas = (page) => page.locator(".battle-canvas");

test("singles: the doll drops in with Substitute, stays, and leaves with a recall", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, singles());
  await expect(canvas(page).locator("canvas")).toBeVisible();
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "false", { timeout: 15000 });
  await shot(page, "singles-0-before");
  await page.getByRole("button", { name: /^Substitute PP/ }).click();
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "true", { timeout: 10000 });
  await expect(page.locator(".battle-message")).toContainText("What will", { timeout: 20000 });
  await shot(page, "singles-1-up");
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "true"); // it stays after the turn is over
  // A chosen switch recalls the doll: the next Pokémon comes out in its place with no doll.
  await page.getByRole("button", { name: /^(Pokémon|Switch|Party)/ }).first().click();
  await page.locator(".battle-switch-list button, .party-list button").nth(1).click();
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "false", { timeout: 15000 });
  await expect(page.locator(".battle-message")).toContainText("What will", { timeout: 20000 });
  await shot(page, "singles-2-switched");
  expect(errors).toEqual([]);
});

test("singles: a resumed battle draws the doll, and the foe's hit breaks it", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, singles({ fragile: true }));
  await expect(canvas(page).locator("canvas")).toBeVisible();
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "true", { timeout: 15000 });
  await shot(page, "singles-3-resumed");
  // Substitute fails while the doll is up, so the foe's own move is what breaks it (it can take a few turns for a status move).
  for (let turn = 0; turn < 6 && (await canvas(page).getAttribute("data-doll-self")) === "true"; turn++) {
    await page.getByRole("button", { name: /^Substitute PP/ }).click();
    await expect(page.locator(".battle-message")).toContainText("What will", { timeout: 20000 });
    await page.waitForTimeout(300);
  }
  await expect(canvas(page)).toHaveAttribute("data-doll-self", "false");
  await shot(page, "singles-4-broken");
  expect(errors).toEqual([]);
});

test("doubles: both sides can have a doll", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, doubles());
  await expect(canvas(page).locator("canvas")).toBeVisible();
  await expect(canvas(page)).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot(page, "doubles-0-before");
  for (let slot = 0; slot < 2; slot++) await page.getByRole("button", { name: /^Substitute PP/ }).click();
  await expect(canvas(page)).toHaveAttribute("data-dolls", /self0 self1|self1 self0|self0.*self1/, { timeout: 15000 });
  await expect(canvas(page)).toHaveAttribute("data-dolls", /self0/);
  await page.waitForTimeout(800);
  await shot(page, "doubles-1-up");
  await expect(page.locator(".doubles-controls")).toBeVisible({ timeout: 20000 });
  await expect(canvas(page)).toHaveAttribute("data-dolls", /self0/);
  expect(errors).toEqual([]);
});
