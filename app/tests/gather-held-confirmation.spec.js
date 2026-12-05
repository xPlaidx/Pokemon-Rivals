import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";

test("Gather lists exact item quantities, and Cancel leaves held items and the Bag unchanged", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player, [lead, template] = p.party;
  Object.assign(p, { currentRegion: "kanto", regionChampions: [], regionsOpen: [], badges: [] });
  p.trainerBattles.rival.done = [];
  p.items = { oranberry: 0, sitrusberry: 0 };
  p.party = [lead, ...[
    ["g1", "Pidgey", "oranberry"], ["g2", "Eevee", "oranberry"], ["g3", "Rattata", "sitrusberry"],
  ].map(([id, species, heldItem]) => ({ ...template, id, species, heldItem, shiny: false }))];
  p.teamIds = [lead.id];
  p.boxSlots = ["g1", "g2", "g3"];
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ key, data, version }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", version);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
  }, { data, key: GUEST_KEY, version: changelog[0].version });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  for (const name of ["Got it", "Later"]) {
    const action = page.getByRole("button", { name, exact: true });
    if (await action.isVisible()) await action.click();
  }
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  for (const name of [/Pidgey.*stored/, /Eevee.*stored/, /Rattata.*stored/])
    await page.getByRole("button", { name }).click();
  const gather = page.getByRole("button", { name: "Gather", exact: true });
  const dialog = page.getByRole("dialog", { name: "Gather held items?" });
  const stash = () => page.evaluate(key => {
    const p = JSON.parse(localStorage.getItem(key)).player;
    return [p.items.oranberry || 0, p.items.sitrusberry || 0, p.party.filter(c => /^g[123]$/.test(c.id)).map(c => c.heldItem)];
  }, GUEST_KEY);
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  await gather.click();
  await expect(dialog.getByRole("listitem")).toHaveText([/Oran Berry.*×2/, /Sitrus Berry.*×1/]);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await stash()).toEqual([0, 0, ["oranberry", "oranberry", "sitrusberry"]]);
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  await gather.click();
  await dialog.getByRole("button", { name: "Gather items" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stash()).toEqual([2, 1, [null, null, null]]);
});
