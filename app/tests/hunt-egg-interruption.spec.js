import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { addEgg, incubateEgg, TIERS } from "../shared/eggs.js";

const readSave = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const eggDialog = page => page.locator(".hatch-popup");

async function enterHunt(page) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], master: 2, teamIds: ["qa-0"] });
  p.trainerBattles.rival.done = [];
  const egg = addEgg(p, { species: "Caterpie", tier: "common" });
  incubateEgg(p, egg.id);
  egg.winsDone = TIERS.common.winsToHatch - 1;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    const original = crypto.getRandomValues.bind(crypto);
    // Stable non-shiny guest encounters; no changes to the battle or hatch code.
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) {
        values[0] = 123456789;
        return values;
      }
      return original(values);
    };
  }, { data, key: GUEST_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready", { timeout: 15000 });
  await expect(eggDialog(page)).toHaveCount(0);
}

for (const outcome of ["catch", "defeat"]) {
  test(`Hunt keeps its controls after a ${outcome} hatches an egg, then shows the saved hatch after leaving`, async ({ page }) => {
    await enterHunt(page);
    const controls = page.locator(".battle-command-row").first();
    const opening = await readSave(page);
    expect(opening.encounter).toBeTruthy();
    if (outcome === "catch") {
      await controls.getByRole("button", { name: "Bag", exact: true }).click();
      await page.getByRole("region", { name: "Battle Bag" }).getByRole("button", { name: /^Master Ball/ }).click();
      await page.getByRole("button", { name: "Throw Master Ball", exact: true }).click();
    } else {
      await page.locator(".move-grid").getByRole("button", { name: /Psychic/ }).click();
    }
    const hatch = eggDialog(page);
    await expect.poll(async () => (await readSave(page)).eggs.hatched.length, { timeout: 12000 }).toBe(1);
    await expect.poll(async () => {
      const save = await readSave(page);
      return !!save.encounter?.id && save.encounter.id !== opening.encounter.id;
    }, { timeout: 15000 }).toBe(true);
    await expect(hatch).toHaveCount(0);
    const next = await readSave(page);
    expect(next.encounter.id).not.toBe(opening.encounter.id);
    expect(next.hunt.encounters).toBe(opening.hunt.encounters + 1);
    expect(next.eggs.hatched).toHaveLength(1);
    expect(next.master).toBe(opening.master - (outcome === "catch" ? 1 : 0));
    await expect(page.locator("html")).not.toHaveAttribute("data-hunt-switch", /./);
    await expect(controls.getByRole("button", { name: "Fight", exact: true })).toBeEnabled();
    await controls.getByRole("button", { name: "Bag", exact: true }).click();
    await expect(page.getByRole("region", { name: "Battle Bag" }).getByRole("button", { name: /^Master Ball/ })).toBeVisible();
    await expect(hatch).toHaveCount(0);

    await controls.getByRole("button", { name: "Run", exact: true }).click();
    // Fixtures normally have no tracked species; handle the standard Run confirmation if present.
    const leave = page.getByRole("button", { name: "Leave battle", exact: true });
    const summary = page.getByRole("dialog", { name: "Hunt summary" });
    await expect(leave.or(summary)).toBeVisible();
    if (await leave.isVisible()) await leave.click();
    await expect(summary).toBeVisible();
    await expect(hatch).toHaveCount(0);
    await summary.getByRole("button", { name: "Continue", exact: true }).click();

    await expect(hatch.getByRole("heading", { name: /Caterpie/ })).toBeVisible();
    await hatch.getByRole("button", { name: "Continue", exact: true }).click();
    await expect.poll(async () => (await readSave(page)).eggs.hatched.length).toBe(0);
    await expect(hatch).toHaveCount(0);
    expect((await readSave(page)).hunt.encounters).toBe(next.hunt.encounters);
  });
}
