import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Collection shortcuts scope builds and open training without spending", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionChampions: [], regionsOpen: [] });
  p.trainerBattles.rival.done = [];
  p.teamIds = p.teamIds.slice(0, 2);
  const mon = p.party[2], other = p.party[0];
  p.builds = [
    { id: "one", pokemonId: mon.id, name: "Selected build", moves: ["earthquake"], item: null },
    { id: "two", pokemonId: other.id, name: "Unrelated build", moves: ["earthquake"], item: null },
  ];
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
  }, { key: GUEST_KEY, data });
  await page.route("**/api/**", r => r.abort());
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon" }).click();
  await page.getByRole("tab", { name: "Collection" }).click();
  const search = page.getByRole("searchbox", {name:"Search Pokémon"});
  await search.fill("Tyranitar");
  const slot = page.getByRole("button", {name:/Tyranitar, level .* stored/});
  await slot.click();
  const card = page.locator(".storage-selection");
  await expect(card).toBeVisible();
  const label = await card.getAttribute("aria-label");
  await card.getByRole("button", { name: "Builds", exact: true }).click();
  await expect(page.getByText("Selected build", { exact: true })).toBeVisible();
  await expect(page.getByText("Unrelated build", { exact: true })).toHaveCount(0);
  await page.getByRole("button", {name:"Back to My Pokémon"}).click();
  await expect(card).toHaveAttribute("aria-label",label);
  await expect(search).toHaveValue("Tyranitar");
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  const before = await save();
  await card.getByRole("button",{name:"EV Training"}).click();
  const dlg = page.getByRole("dialog",{name:/Candies/});
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button",{name:"Close candies"}).click();
  await expect(card).toHaveAttribute("aria-label",label);
  const after = await save();
  expect(after.party).toEqual(before.party);
  expect(after.items).toEqual(before.items);
});
