import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";

test("Bag and Pokémart group and item carets point right when closed and down when open", async ({ page }) => {
  const { store } = setup();
  const save = JSON.parse(store.getItem("rivals.guest.v1"));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.items.potion = 2;
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(save => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(save));
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.motion", "reduced");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  }, save);
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Items/ }).click();
  const tabs = page.getByRole("tablist", { name: "Items" });
  const state = async (button, caret, expanded) => {
    await expect(button).toHaveAttribute("aria-expanded", String(expanded));
    await expect(caret.locator("path")).toHaveAttribute("d", expanded ? "m6 9 6 6 6-6" : "m9 5 7 7-7 7");
  };
  for (const [label, panelSelector] of [[/^Bag/, ".items-bag"], [/^Pokémart/, ".poke-mart"]]) {
    const tab = tabs.getByRole("tab", { name: label });
    if (await tab.getAttribute("aria-selected") !== "true") await tab.click();
    const panel = page.locator(panelSelector);
    const sort = panel.getByRole("combobox", { name: /Sort/ });
    if (panelSelector === ".poke-mart") await sort.selectOption("type");
    const heading = panel.getByRole("button", { name: "Healing", exact: true });
    await state(heading, heading.locator("svg"), true);
    await heading.click();
    await state(heading, heading.locator("svg"), false);
    await heading.click();
    await state(heading, heading.locator("svg"), true);
    const item = panel.locator('[data-item-id="potion"] button.compact-item-summary');
    const caret = item.locator(".compact-item-meta svg");
    await state(item, caret, false);
    await item.click();
    await state(item, caret, true);
    await item.click();
    await state(item, caret, false);
  }
});
