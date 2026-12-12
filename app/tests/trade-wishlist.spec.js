import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("friends-only wishlist displays, limits edits to three, and reopens saved picks", async ({ page }) => {
  const { store } = setup();
  const { player } = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  player.pokedex = { ...player.pokedex, seen: ["pikachu", "eevee"], caught: ["eevee"] };
  let saved = [];
  page.setDefaultTimeout(8000);
  const writes = [];
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "test-token");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "battles"]));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "trade-wishlist") {
      saved = route.request().postDataJSON().species;
      writes.push(saved);
      return route.fulfill({ json: { tradeWishlist: saved } });
    }
    const view = { me: player, battle: null, rooms: [], friends: {
      tradeWishlist: saved, incoming: [], outgoing: [], friends: [{ name: "Misty", online: true, tradeWishlist: ["togepi", "staryu"] }],
    }, alerts: { requests: [], outgoing: [], challenges: [], friends: [] } };
    return route.fulfill({ json: view[path] ?? (path === "battle" ? null : []) });
  });
  await page.goto("/");
  const battles = page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ });
  await battles.click();
  const friendWants = page.getByLabel("Pokémon Misty wants");
  await expect(friendWants).toContainText("Togepi");
  await expect(friendWants).toContainText("Staryu");
  await expect(page.getByRole("button", { name: "Trade with Misty" })).toBeEnabled();
  const header = page.locator(".friends-heading");
  const headerButtons = await header.locator("button").all();
  const positions = await Promise.all(headerButtons.map(button => button.boundingBox()));
  expect(Math.max(...positions.map(box => box.y)) - Math.min(...positions.map(box => box.y))).toBeLessThan(4);
  await friendWants.getByRole("button", { name: "Trade Togepi" }).click();
  await expect(page.getByRole("heading", { name: "Choose Pokémon" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: /search/i })).toHaveValue("Togepi");
  await page.getByRole("button", { name: "Back to Battles" }).click();

  const edit = page.getByRole("button", { name: "Wishlist" });
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Trade wishlist" });
  const search = dialog.getByRole("searchbox");
  const speciesGrid = dialog.getByRole("group", { name: "Pokémon matches" });
  const browse = async (name) => {
    await dialog.getByRole("button", { name: "Search wishlist Pokémon" }).click();
    await expect(search).toBeFocused();
    await search.fill(name);
  };
  await expect(dialog.getByRole("button", { name: /Add Pokémon to slot/ })).toHaveCount(3);
  await expect(search).toHaveCount(0);

  await dialog.getByRole("button", { name: "Add Pokémon to slot 1" }).click();
  await expect(dialog.getByRole("combobox", { name: "Wishlist Pokédex filter" })).toHaveValue("missing");
  await expect(search).toHaveCount(0);
  await expect(speciesGrid.getByRole("button", { name: "Show more Pokémon" })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Wishlist region" }).selectOption("hoenn");
  await browse("Pikachu");
  await expect(speciesGrid.getByRole("button", { name: "Pikachu", exact: true })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Wishlist region" }).selectOption("sinnoh");
  await search.fill("Treecko");
  await expect(speciesGrid.getByText("No Pokémon match these filters.")).toBeVisible();
  await dialog.getByRole("combobox", { name: "Wishlist region" }).selectOption("hoenn");
  await expect(speciesGrid.getByRole("button", { name: "Treecko", exact: true })).toBeVisible();
  await search.fill("Pikachu");
  await speciesGrid.getByRole("button", { name: "Pikachu", exact: true }).click();

  await dialog.getByRole("button", { name: "Add Pokémon to slot 2" }).click();
  await browse("Pikachu");
  await expect(speciesGrid.getByRole("button", { name: "Pikachu (already on wishlist)" })).toBeDisabled();
  await search.fill("Mewtwo");
  await expect(speciesGrid.getByText("No Pokémon match these filters.")).toBeVisible();
  await search.fill("Eevee");
  await expect(speciesGrid.getByText("No Pokémon match these filters.")).toBeVisible();
  await dialog.getByRole("combobox", { name: "Wishlist Pokédex filter" }).selectOption("all");
  await speciesGrid.getByRole("button", { name: "Eevee", exact: true }).click();

  await dialog.getByRole("button", { name: "Add Pokémon to slot 3" }).click();
  await browse("Ralts");
  await speciesGrid.getByRole("button", { name: "Ralts", exact: true }).click();
  await expect(dialog.getByText("3 / 3 selected")).toBeVisible();
  await dialog.getByRole("button", { name: "Replace Ralts in slot 3" }).click();
  await dialog.getByRole("button", { name: "Remove Ralts" }).click();
  await expect(dialog.getByText("2 / 3 selected")).toBeVisible();
  await dialog.getByRole("button", { name: "Add Pokémon to slot 3" }).click();
  await browse("Abra");
  await speciesGrid.getByRole("button", { name: "Abra", exact: true }).click();
  await dialog.getByRole("button", { name: "Save wishlist" }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([["pikachu", "eevee", "abra"]]);
  const panel = page.locator(".friends-panel");
  const collapse = panel.getByRole("button", { name: "Friends, 1 friend online" });
  const add = panel.getByRole("button", { name: "+ Add" });
  const messages = page.locator(".battles-heading").getByRole("button", { name: "Messages and groups" });
  await expect(panel.getByRole("button", { name: "Messages and groups" })).toHaveCount(0);
  for (const viewport of [{ width: 320, height: 700 }, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(viewport);
    const [h, a, m, w, picks] = await Promise.all([collapse, add, messages, edit, panel.locator(".trade-wishlist-own")].map(el => el.boundingBox()));
    expect(Math.abs(h.y - a.y)).toBeLessThan(4);
    expect(m.y).toBeLessThan(h.y);
    expect(Math.abs(a.y - w.y)).toBeLessThan(4);
    expect(w.x + w.width).toBeLessThan(a.x);
    expect(picks.y).toBeGreaterThanOrEqual(w.y + w.height);
    expect(a.x + a.width).toBeLessThanOrEqual(viewport.width);
    expect(m.x + m.width).toBeLessThanOrEqual(viewport.width);
    for (const box of [a, m, w]) expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await collapse.click();
  await expect(collapse).toHaveAttribute("aria-expanded", "false");
  await expect(messages).toBeVisible();
  await expect(edit).toBeVisible();
  await expect(panel.locator(".trade-wishlist-own")).toBeHidden();
  await add.click();
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await page.reload();
  await battles.click();
  await edit.click();
  await expect(dialog.getByRole("button", { name: "Replace Abra in slot 3" })).toBeVisible();
  await expect(dialog.getByText("3 / 3 selected")).toBeVisible();
  await dialog.getByRole("button", { name: "Replace Abra in slot 3" }).click();
  await browse("Charmander");
  await speciesGrid.getByRole("button", { name: "Charmander", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Replace Charmander in slot 3" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close trade wishlist" }).click();
  expect(writes).toEqual([["pikachu", "eevee", "abra"]]);
  await edit.click();
  await expect(dialog.getByRole("button", { name: "Replace Abra in slot 3" })).toBeVisible();
});
