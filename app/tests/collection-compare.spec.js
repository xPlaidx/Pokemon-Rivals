import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";
import { BOX_SIZE } from "../shared/storage.js";
import { collectionStatsAt50 } from "../src/collection-compare-stats.js";

// Keep unrelated seasonal announcements out of the comparison and slow-load fixture.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z")); });

for (const viewport of [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test(`Compare two same-species Pokémon across boxes at ${viewport.width}px`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player, [lead, template] = p.party;
    Object.assign(p, { currentRegion: "kanto", regionChampions: [], regionsOpen: [], badges: [] });
    p.trainerBattles.rival.done = [];
    const a = { ...template, id: "compare-a", species: "Dratini", nickname: "Comet", level: 20, shiny: true, heldItem: null, nature: "Adamant", ability: "Shed Skin", evs: { hp:4, atk:252, def:0, spa:0, spd:0, spe:252 }, ivs: { hp: 20, atk: 31, def: 20, spa: 20, spd: 20, spe: 22 } };
    const b = { ...a, id: "compare-b", nickname: "Dash", level: 24, shiny: false, nature: "Jolly", evs: { hp:0, atk:108, def:0, spa:0, spd:0, spe:252 }, ivs: { hp: 20, atk: 24, def: 25, spa: 25, spd: 25, spe: 31 } };
    const other = { ...a, id: "compare-other", species: "Eevee", nickname: "", shiny: false };
    p.party = [lead, a, b, other];
    p.teamIds = [lead.id];
    p.boxSlots = Array(BOX_SIZE * 3).fill(null);
    p.boxSlots[0] = a.id;
    p.boxSlots[1] = other.id;
    p.boxSlots[BOX_SIZE] = b.id;

    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion:"reduce", colorScheme:"dark" });
    await page.route("**/api/**", route => route.abort());
    await page.addInitScript(({ key, data, version }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", version);
      localStorage.setItem("rivals.palette","rivals");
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
    await expect(dialog.getByRole("button", { name: "IVs", exact: true })).toHaveAttribute("aria-pressed","true");
    await expect(dialog.getByRole("row", { name: /^HP/ }).locator("td.is-higher")).toHaveCount(0);
    await expect(dialog.getByRole("row", { name: /^Ability/ })).toContainText("Shed Skin");
    const row = label => dialog.getByRole("row", { name: new RegExp("^"+label) });
    const view = name => dialog.getByRole("button", { name, exact: true });
    await view("EVs").click();
    await expect(view("EVs")).toHaveAttribute("aria-pressed","true");
    await expect(row("Total EVs").locator("td.is-higher")).toHaveText(/508\s*\/\s*510.*higher/);
    await expect(row("Attack").locator("td.is-higher")).toHaveText("252 (higher)");
    await expect(row("Speed").locator("td.is-higher")).toHaveCount(0);
    await expect(dialog.getByRole("button",{name:/View Comet, level 20/})).toBeVisible();
    await expect(dialog.getByRole("button",{name:/View Dash, level 24/})).toBeVisible();
    await expect(row("Nature")).toContainText("Adamant");
    if (viewport.width === 393 && process.env.RIVALS_COMPARE_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_COMPARE_PREVIEWS}/EVs.png`,animations:"disabled"});
    // Exercise a real delayed module request without slowing down the other viewport cases.
    let releaseModule;
    if (viewport.width === 393) {
      const moduleGate = new Promise(resolve => { releaseModule = resolve; });
      await page.route(/\/collection-compare-stats(?:-[\w-]+)?\.js(?:\?.*)?$/, async route => {
        await moduleGate;
        await route.continue();
      });
    }
    await view("Lv. 50 stats").click();
    if (releaseModule) {
      try {
        await expect(dialog.locator(".pokeball-loading")).toHaveCount(0);
        const status = dialog.getByRole("status").filter({ hasText: "Loading Lv. 50 stats…" });
        await expect(status).toBeVisible();
        await expect(status).toHaveAttribute("data-still", "true");
        expect(await status.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await expect(status).toHaveAttribute("data-still", "false");
        expect(await status.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(1);
        await page.emulateMedia({ reducedMotion: "reduce" });
      } finally {
        releaseModule();
      }
    }
    await expect(view("Lv. 50 stats")).toHaveAttribute("aria-pressed","true");
    const expected = [a,b].map(collectionStatsAt50);
    for (const [key, label] of [["hp","HP"],["atk","Attack"],["def","Defense"],["spe","Speed"]]) {
      for (const [i, stats] of expected.entries()) await expect(row(label).locator("td").nth(i)).toHaveText(
        `${stats[key]}${stats[key] > expected[1-i][key] ? " (higher)" : ""}`,
      );
    }
    await expect(dialog.locator(".pokeball-loading")).toHaveCount(0);
    await expect(row("Ability")).toContainText("Shed Skin");
    if (viewport.width === 393 && process.env.RIVALS_COMPARE_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_COMPARE_PREVIEWS}/Level-50.png`,animations:"disabled"});
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await dialog.locator(".collection-compare-views button").evaluateAll(buttons=>buttons.every(btn=>btn.getBoundingClientRect().height>=44 && btn.scrollWidth<=btn.clientWidth))).toBe(true);
    await view("IVs").click();
    await expect(row("Attack").locator("td.is-higher")).toHaveText("31 (higher)");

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
