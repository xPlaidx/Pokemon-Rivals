import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";
import { BOX_SIZE } from "../shared/storage.js";

for (const viewport of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
  test(`Compare two same-species Pokémon across boxes at ${viewport.width}px`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player, [lead, template] = p.party;
    Object.assign(p, { currentRegion: "kanto", regionChampions: [], regionsOpen: [], badges: [] });
    p.trainerBattles.rival.done = [];
    const a = { ...template, id: "compare-a", species: "Dratini", nickname: "Comet", level: 20, shiny: true, heldItem: null, nature: "Adamant", ability: "Shed Skin", ivs: { hp: 20, atk: 31, def: 20, spa: 20, spd: 20, spe: 22 } };
    const b = { ...a, id: "compare-b", nickname: "", level: 24, shiny: false, nature: "Jolly", ivs: { hp: 20, atk: 24, def: 25, spa: 25, spd: 25, spe: 31 } };
    const other = { ...a, id: "compare-other", species: "Eevee", nickname: "", shiny: false };
    p.party = [lead, a, b, other];
    p.teamIds = [lead.id];
    p.boxSlots = Array(BOX_SIZE * 3).fill(null);
    p.boxSlots[0] = a.id;
    p.boxSlots[1] = other.id;
    p.boxSlots[BOX_SIZE] = b.id;

    await page.setViewportSize(viewport);
    await page.route("**/api/**", route => route.abort());
    await page.addInitScript(({ key, data, version }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", version);
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
    }, { key: GUEST_KEY, data, version: changelog[0].version });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    for (const name of ["Got it", "Later"]) {
      const action = page.getByRole("button", { name, exact: true });
      if (await action.isVisible()) await action.click();
    }
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
    await page.getByRole("tab", { name: "Collection", exact: true }).click();
    const readRoster = () => page.evaluate(key => {
      const p = JSON.parse(localStorage.getItem(key)).player;
      return { teamIds: p.teamIds, boxSlots: p.boxSlots, party: p.party };
    }, GUEST_KEY);
    const before = await readRoster();
    await page.getByRole("button", { name: "Select", exact: true }).click();
    const aTile = page.getByRole("button", { name: /^Dratini, level 20, stored/ });
    const otherTile = page.getByRole("button", { name: /^Eevee.*stored/ });
    const compare = page.getByRole("button", { name: "Compare 2", exact: true });
    await aTile.click();
    await otherTile.click();
    await expect(compare).toHaveCount(0);
    await otherTile.click();
    await page.getByRole("button", { name: "Next box" }).click();
    const bTile = page.getByRole("button", { name: /^Dratini, level 24, stored/ });
    await bTile.click();
    await compare.click();

    const dialog = page.getByRole("dialog", { name: "Compare Dratini" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("row", { name: /^Attack/ }).locator("td.is-higher")).toHaveText("31 (higher)");
    await expect(dialog.getByRole("row", { name: /^Speed/ }).locator("td.is-higher")).toHaveText("31 (higher)");
    await expect(dialog.getByRole("row", { name: /^HP/ })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Show all IVs" }).click();
    await expect(dialog.getByRole("row", { name: /^HP/ }).locator("td.is-higher")).toHaveCount(0);
    await expect(dialog.getByRole("row", { name: /^Ability/ })).toContainText("Shed Skin");
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);

    await dialog.getByRole("button", { name: /View Comet/ }).click();
    await expect(page.getByRole("region", { name: "Pokémon details page" })).toBeVisible();
    await page.getByRole("button", { name: "Back to My Pokémon", exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(compare).toBeVisible();
    await expect(bTile).toHaveAttribute("aria-pressed", "true");
    expect(await readRoster()).toEqual(before);
  });
}
