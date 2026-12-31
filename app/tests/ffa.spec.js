import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
// The Simulator account plays a three-way battle (1v1v1) against two trainer AIs, start to finish, in the real screens.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  d.player.party.slice(1).forEach(mon=>mon.heldItem=null); // Friend item clause: one copy of Leftovers.
  return d;
}
async function enter(page, d, prefs = { battleSpeed: 3 }) {
  await page.addInitScript(([d, prefs]) => {
    localStorage.setItem("rivals.mode", "simulated");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    if (!localStorage.getItem("rivals.simulated.v1")) localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.6.5");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify(prefs));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests"]));
  }, [d, prefs]);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
  mkdirSync("work/ffa", { recursive: true });
}
const box = async (locator) => (await locator.boundingBox());
test("the Simulator account plays a whole three-way battle against two trainer AIs", async ({ page }) => {
  test.setTimeout(600000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, fixture());
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Triples", exact: true }).click();
  await expect(page.getByText("Pick the two rivals")).toBeVisible();
  await page.getByRole("button", { name: /Start triples battle/ }).click();
  const stage = page.locator(".ffa-stage");
  await expect(stage).toBeVisible();
  await expect(page.locator(".ffa-hud")).toHaveCount(3);
  // One platform for each Pokémon, and the arena is up.
  await expect(page.locator(".ffa-field .battle-canvas[data-ready]")).toHaveAttribute("data-platforms", "foe0 foe1 mine");
  for (const spot of ["foe0", "foe1", "mine"]) await expect(page.locator(".ffa-field .battle-canvas")).toHaveAttribute("data-fighters", new RegExp(`${spot}:\\w+`), { timeout: 15000 });
  await page.waitForTimeout(1500);
  // The two opponents' HP cards sit side by side across the top, level and evenly spaced; yours is below them.
  const field = await box(page.locator(".ffa-field"));
  const left = await box(page.locator(".ffa-hud.foe0")), right = await box(page.locator(".ffa-hud.foe1")), mine = await box(page.locator(".ffa-hud.mine"));
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(Math.abs(left.width - right.width)).toBeLessThan(2);
  expect(Math.abs(left.x + left.width / 2 - (field.x + field.width * 0.25))).toBeLessThan(field.width * 0.03);
  expect(Math.abs(right.x + right.width / 2 - (field.x + field.width * 0.75))).toBeLessThan(field.width * 0.03);
  expect(left.y + left.height).toBeLessThan(mine.y);
  // Only the opponents are named, and their cards have no pointer: the box is centred in its canvas, over its Pokémon.
  await expect(page.locator(".ffa-hud.mine .ffa-name b")).toHaveCount(0);
  await expect(page.locator(".ffa-hud.foe0 .ffa-name b")).toHaveCount(1);
  for (const spot of ["foe0", "foe1"]) {
    const centre = await page.locator(`.ffa-hud.${spot} .hp-panel canvas`).evaluate((c) => {
      const { data, width, height } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      let lo = width, hi = -1;
      for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) if (data[(y * width + x) * 4 + 3] > 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      return { lo, hi, width };
    });
    expect(Math.abs((centre.lo + centre.hi + 1) / 2 - centre.width / 2)).toBeLessThanOrEqual(1);
    expect(centre.hi - centre.lo + 1).toBeLessThan(centre.width);
  }
  await page.screenshot({ path: "work/ffa/start.png" });
  let target = false;
  for (let turn = 0; turn < 300; turn++) {
    const done = page.locator(".ffa-podium");
    if (await done.isVisible()) break;
    const move = page.locator(".ffa-controls .move-grid button").first();
    const swap = page.locator(".ffa-controls .switch-row:not([disabled])").first();
    if (await swap.isVisible().catch(() => false)) await swap.click();
    else if (await move.isVisible().catch(() => false) && (await move.isEnabled())) {
      await move.click();
      const aim = page.locator(".ffa-controls .target-button").first();
      if (await aim.isVisible({ timeout: 400 }).catch(() => false)) {
        target = true;
        // Compact targeting buttons: a name and a small picture, no HP percentage, nothing spilling out.
        for (const button of await page.locator(".ffa-controls .target-button").all()) {
          expect(await button.innerText()).not.toMatch(/%|HP/);
          expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && [...el.children].every((c) => c.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1))).toBe(true);
        }
        await aim.click();
      }
    }
    await page.waitForTimeout(700);
    if (turn === 2) await page.screenshot({ path: "work/ffa/turn3.png" });
  }
  await expect(page.locator(".ffa-podium")).toBeVisible({ timeout: 90000 });
  await page.screenshot({ path: "work/ffa/end.png" });
  await expect(page.locator(".ffa-podium li")).toHaveCount(3);
  // Moves were animated on the field (the arena counts them), and the aimed moves asked for a target.
  expect(Number(await page.locator(".ffa-field .battle-canvas").getAttribute("data-moves"))).toBeGreaterThan(0);
  expect(target).toBe(true);
  expect(errors).toEqual([]);
});

// The Sinnoh-style battlefield (a different backdrop and platform art) draws the same three platforms, and survives a turn.
test("the Sinnoh visual style draws a three-way battle and plays a turn without errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, fixture(), { battleSpeed: 3, visualStyle: "gen4" });
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Triples", exact: true }).click();
  await page.getByRole("button", { name: /Start triples battle/ }).click();
  await expect(page.locator(".ffa-hud")).toHaveCount(3);
  await expect(page.locator(".ffa-field .battle-canvas[data-ready]")).toHaveAttribute("data-platforms", "foe0 foe1 mine");
  const move = page.locator(".ffa-controls .move-grid button").first();
  await expect(move).toBeEnabled({ timeout: 20000 });
  await move.click();
  const aim = page.locator(".ffa-controls .target-button").first();
  if (await aim.isVisible({ timeout: 800 }).catch(() => false)) await aim.click();
  await expect(page.locator(".ffa-controls .move-grid button").first()).toBeEnabled({ timeout: 30000 });
  await expect(page.locator(".ffa-stage")).toBeVisible();
  expect(Number(await page.locator(".ffa-field .battle-canvas").getAttribute("data-moves"))).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// A move aimed at one Pokémon names it in the battle text and puts a red marker on its HP card for as long as the move plays.
for (const width of [320, 393]) {
  test(`a single-target move names its target and marks its HP card at ${width}px`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 800 });
    await enter(page, fixture(), { battleSpeed: 1 });
    await nav(page, "Battles").click();
    await page.getByRole("button", { name: "Battle", exact: true }).first().click();
    await page.getByRole("button", { name: "Triples", exact: true }).click();
    await page.getByRole("button", { name: /Start triples battle/ }).click();
    await expect(page.locator(".ffa-hud")).toHaveCount(3);
    let seen = false;
    for (let turn = 0; turn < 30 && !seen; turn++) {
      const move = page.locator(".ffa-controls .move-grid button").first();
      if (await move.isVisible().catch(() => false) && (await move.isEnabled())) {
        await move.click();
        const aim = page.locator(".ffa-controls .target-button").first();
        if (await aim.isVisible({ timeout: 400 }).catch(() => false)) await aim.click();
      } else {
        const swap = page.locator(".ffa-controls .switch-row:not([disabled])").first();
        if (await swap.isVisible().catch(() => false)) await swap.click();
      }
      const marker = page.locator(".ffa-hud.is-aimed .ffa-aim");
      if (await marker.waitFor({ state: "visible", timeout: 12000 }).then(() => true).catch(() => false)) {
        seen = true;
        await expect(page.locator(".ffa-hud.is-aimed")).toHaveCount(1);
        await expect(page.locator(".ffa-stage .battle-message").first()).toContainText(/ used .+ on .+!/);
        const card = await box(page.locator(".ffa-hud.is-aimed .hp-panel")), glyph = await box(marker);
        const field = await box(page.locator(".ffa-field"));
        // The marker rides the card's lower right corner (clear of the name and HP text) and stays inside the field.
        expect(glyph.x + glyph.width).toBeLessThanOrEqual(field.x + field.width + 1);
        expect(glyph.y + glyph.height).toBeLessThanOrEqual(field.y + field.height + 1);
        expect(glyph.y + glyph.height / 2).toBeGreaterThanOrEqual(card.y + card.height - 4);
        await page.screenshot({ path: `work/ffa/aimed-${width}.png` });
      }
    }
    expect(seen).toBe(true);
    // Once the move is over nothing is marked any more.
    await expect(page.locator(".ffa-hud.is-aimed")).toHaveCount(0, { timeout: 20000 });
  });
}
