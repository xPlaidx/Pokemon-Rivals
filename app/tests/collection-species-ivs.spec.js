import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";

for (const width of [320, 393]) {
  test(`Collection Species groups duplicates and shows best total IVs first at ${width}px`, async ({ page }) => {
    page.setDefaultTimeout(8000);
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const player = data.player;
    const [lead, template] = player.party;
    const boxed = [
      ["pidgey-low", "Pidgey", 50, 10],
      ["eevee-low", "Eevee", 40, 5],
      ["pidgey-high", "Pidgey", 5, 31],
      ["eevee-high", "Eevee", 5, 25],
    ].map(([id, species, level, iv]) => ({
      ...template, id, species, level, nickname: null, form: null, shiny: false,
      ivs: { hp: iv, atk: iv, def: iv, spa: iv, spd: iv, spe: iv },
    }));
    player.party = [lead, ...boxed];
    player.teamIds = [lead.id];
    player.boxSlots = Array.from({ length: 30 }, (_, i) => boxed[i]?.id ?? null);
    await page.setViewportSize({ width, height: 852 });
    await page.clock.setFixedTime(Date.UTC(2026,11,14,12));

    await page.route("**/api/**", (r) => r.abort());
    await page.addInitScript(({ key, data, version }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", version);
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
    }, { data, key: GUEST_KEY, version: changelog[0].version });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    for (const name of ["Got it", "Later"]) {
      const button = page.getByRole("button", { name, exact: true });
      if (await button.isVisible()) await button.click();
    }
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
    await page.getByRole("tab", { name: "Collection", exact: true }).click();

    const slots = page.locator(".box-grid > button");
    const totals = slots.locator(".box-slot-ivs");
    const sort = page.getByLabel("Sort", { exact: true });
    await expect(slots.first()).toHaveAccessibleName("Pidgey, level 50, stored");
    await expect(totals).toHaveCount(0);
    await sort.selectOption("species");
    await expect(slots).toHaveCount(4);
    await expect(slots.nth(0)).toHaveAccessibleName("Eevee, level 5, stored, total IVs 150 out of 186");
    await expect(slots.nth(1)).toHaveAccessibleName("Eevee, level 40, stored, total IVs 30 out of 186");
    await expect(slots.nth(2)).toHaveAccessibleName("Pidgey, level 5, stored, total IVs 186 out of 186");
    await expect(slots.nth(3)).toHaveAccessibleName("Pidgey, level 50, stored, total IVs 60 out of 186");
    await expect(totals).toHaveText(["150/186", "30/186", "186/186", "60/186"]);
    expect(await totals.evaluateAll((nodes) => nodes.flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      const tile = node.closest("button").getBoundingClientRect();
      return text.left >= tile.left && text.right <= tile.right && text.bottom <= tile.bottom
        ? [] : [{ score: node.textContent, text: text.toJSON(), tile: tile.toJSON() }];
    }))).toEqual([]);

    await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Pidgey");
    await expect(totals).toHaveText(["186/186", "60/186"]);
    await page.getByRole("button", { name: "Clear search" }).click();
    await sort.selectOption("ivs");
    await expect(totals).toHaveText(["186/186", "150/186", "60/186", "30/186"]);
    await sort.selectOption("default");
    await expect(slots.first()).toHaveAccessibleName("Pidgey, level 50, stored");
    await expect(totals).toHaveCount(0);
  });
}
