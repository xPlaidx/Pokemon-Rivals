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
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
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
  const messages = panel.locator(".friends-heading").getByRole("button", { name: "Messages and groups" });
  await expect(page.locator(".battles-heading").getByRole("button", { name: "Messages and groups" })).toHaveCount(0);
  for (const viewport of [{ width: 320, height: 700 }, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(viewport);
    const [h, a, m, w, picks, last] = await Promise.all([collapse, add, messages, edit, panel.locator(".trade-wishlist-own"), panel.locator(".friend-list .friend-row").last()].map(el => el.boundingBox()));
    expect(Math.abs(h.y - a.y)).toBeLessThan(4);
    expect(Math.abs(m.y - h.y)).toBeLessThan(4);
    expect(m.x + m.width).toBeLessThan(a.x);
    expect(w.y).toBeGreaterThan(last.y+last.height);
    expect(picks.y).toBeGreaterThan(last.y+last.height);
    const own=await panel.getByRole("group",{name:"Pokémon on your wishlist"}).boundingBox();
    expect(own.y).toBeGreaterThanOrEqual(w.y+w.height);
    expect(Math.abs(w.x+w.width/2-picks.x-picks.width/2)).toBeLessThan(1);
    expect(Math.abs(own.x+own.width/2-picks.x-picks.width/2)).toBeLessThan(1);
    await expect(panel.locator(".trade-wishlist-own")).toHaveCSS("border-top-width","1px");
    if(process.env.RIVALS_FRIENDS_QA)await panel.screenshot({path:process.env.RIVALS_FRIENDS_QA+"/actual-friends-"+viewport.width+".png",scale:"css",animations:"disabled"});
    expect(a.x + a.width).toBeLessThanOrEqual(viewport.width);
    expect(m.x + m.width).toBeLessThanOrEqual(viewport.width);
    for (const box of [a, m, w]) expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await collapse.click();
  await expect(collapse).toHaveAttribute("aria-expanded", "false");
  await expect(messages).toBeVisible();
  await expect(edit).toBeHidden();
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

test("an incoming trade shows the sender’s wishlist and filters to the trader’s exact matches", async ({ page }) => {
  const { store } = setup();
  const { player } = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  const [onlyParty, requested, other] = player.party;
  onlyParty.species = "Charmander";
  requested.species = "Staryu";
  other.species = "Rattata";
  other.nickname = "Staryu";
  player.teamIds = [onlyParty.id];
  player.boxSlots = Array(48).fill(null);
  player.boxSlots[25] = requested.id;
  player.boxSlots[26] = other.id;
  let trade = { id: "wish-trade", with: "Misty", status: "open", mine: null, theirs: { species: "Horsea", level: 15 } };
  const writes = [];
  await page.setViewportSize({ width: 320, height: 740 });
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "test-token");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "battles"]));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
  });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "choose") {
      const body = route.request().postDataJSON();
      writes.push(body);
      trade = { ...trade, mine: requested };
      return route.fulfill({ json: trade });
    }
    const view = { me: player, battle: null, rooms: [], trades: { trades: [trade] },
      friends: { tradeWishlist: ["eevee"], incoming: [], outgoing: [],
        friends: [{ name: "Misty", online: true, tradeWishlist: ["staryu", "charmander", "togepi"] }] },
      alerts: { requests: [], outgoing: [], challenges: [], friends: [] }
    };
    return route.fulfill({ json: view[path] ?? (path === "battle" ? null : []) });
  });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await page.getByRole("region", { name: "Trades" }).getByRole("button", { name: "Choose", exact: true }).click();
  await page.getByRole("button", { name: "Choose Pokémon", exact: true }).click();
  const wishlist = page.getByRole("region", { name: "Misty’s wishlist" });
  const filter = wishlist.getByRole("button", { name: "Filter for Staryu" });
  await expect(wishlist.getByRole("button", { name: "Charmander, no tradable match" })).toBeDisabled();
  await expect(wishlist.getByRole("button", { name: "Togepi, no tradable match" })).toBeDisabled();
  await expect(wishlist).not.toContainText("Eevee");
  await filter.click();
  await expect(filter).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Collection" })).toHaveAttribute("aria-selected", "true");
  const matches = page.getByLabel("Matching boxed Pokémon");
  await expect(matches.getByRole("button", { name: /Staryu, level/ })).toHaveCount(1);
  expect(writes).toEqual([]);
  await filter.click();
  await expect(filter).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Next box" })).toBeVisible();
  await filter.click();
  await matches.getByRole("button", { name: /Staryu, level/ }).click();
  await expect(page.locator(".trade-pair")).toContainText("Staryu");
  expect(writes).toEqual([{ id: "wish-trade", mon: requested.id }]);
});
