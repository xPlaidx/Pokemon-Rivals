import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog } from "../src/changelog.js";

for (const viewport of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
  test(`filter seen-only and unknown Pokédex entries at ${viewport.width}px`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player;
    Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
    p.trainerBattles.rival.done = [];
    p.pokedex = { ...p.pokedex, seen: ["bulbasaur", "pidgey"], caught: ["bulbasaur"], shiny: [] };

    await page.setViewportSize(viewport);
    await page.route("**/api/**", route => route.abort());
    await page.addInitScript(({ data, key, version }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", version);
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
    }, { data, key: GUEST_KEY, version: changelog[0].version });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    for (const label of ["Got it", "Later"]) {
      const action = page.getByRole("button", { name: label, exact: true });
      if (await action.isVisible()) await action.click();
    }
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
    await page.getByRole("tab", { name: "Pokédex", exact: true }).click();

    const group = page.getByRole("group", { name: "Pokédex status filters" });
    const seen = group.getByRole("button", { name: "Seen 1" });
    const unknown = group.getByRole("button", { name: /^Unknown/ });
    const rows = page.locator(".dex-row");
    const allCount = await rows.count();
    await seen.click();
    await expect(seen).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveAccessibleName(/Pidgey/);
    await rows.first().click();
    await page.getByRole("button", { name: "Back to Pokédex" }).click();
    await expect(seen).toHaveAttribute("aria-pressed", "true");
    await unknown.click();
    await expect(unknown).toHaveAttribute("aria-pressed", "true");
    await expect(seen).toHaveAttribute("aria-pressed", "false");
    expect(await rows.count()).toBeGreaterThan(0);
    expect(await rows.evaluateAll(elements => elements.every(e => e.disabled && / unknown$/.test(e.getAttribute("aria-label"))))).toBe(true);
    await unknown.click();
    await expect(unknown).toHaveAttribute("aria-pressed", "false");
    await expect(rows).toHaveCount(allCount);
  });
}
