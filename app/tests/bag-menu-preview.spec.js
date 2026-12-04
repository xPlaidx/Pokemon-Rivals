import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";

const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
async function open(page, preview) {
  const { store } = setup();
  const save = JSON.parse(store.getItem("rivals.guest.v1"));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.items.oranberry = 3;
  save.player.party[3].nickname = "Nightwatch";
  await page.route("**/api/**", (r) => r.abort());
  await page.addInitScript(({ save, preview }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem("rivals.guest.v1")) {
      localStorage.setItem("rivals.guest.v1", JSON.stringify(save));
      localStorage.setItem("rivals.menuPreview.v1", preview ? "1" : "0");
    }
    localStorage.setItem("rivals.motion", "reduced");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  }, { save, preview });
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function bag(page) {
  await nav(page).getByRole("button", { name: /^Items/ }).click();
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible();
}
test("preview is opt-in, persists, and restores the original Bag when turned off", async ({ page }) => {
  await open(page, false);
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toHaveCount(0);
  const settings = async () => {
    await nav(page).getByRole("button", { name: "Battles", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    return page.getByRole("switch", { name: "New menus" });
  };
  const change = await settings();
  await expect(change).not.toBeChecked();
  await change.check();
  await page.reload();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toBeVisible();
  const undo = await settings();
  await expect(undo).toBeChecked();
  await undo.uncheck();
  await bag(page);
  await expect(page.locator(".bag-menu-preview")).toHaveCount(0);
});
test("Bag finds a boxed Pokémon by nickname and changes nothing until Give", async ({ page }) => {
  await open(page, true);
  await bag(page);
  await page.getByRole("button", { name: /^Oran Berry/ }).click();
  await page.getByRole("button", { name: "Give Oran Berry", exact: true }).click();
  await expect(page.locator(".bag-preview-results")).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Search eligible Pokémon" });
  await search.fill("nightwatch");
  const result = page.getByRole("button", { name: /Nightwatch.*Lugia/ });
  await expect(result).toBeVisible();
  await result.click();
  const player = () => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
  expect((await player()).party.find((p) => p.nickname === "Nightwatch").heldItem).toBe("leftovers");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Give item", exact: true }).click();
  await expect.poll(async () => (await player()).party.find((p) => p.nickname === "Nightwatch").heldItem).toBe("oranberry");
  expect((await player()).items.oranberry).toBe(2);
});
