import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
const fact = (dialog) =>
  dialog
    .locator(".values-facts > div")
    .filter({ has: dialog.page().locator("dt", { hasText: "Pokédex" }) })
    .locator("dd");
test("own Trainer ID counts unique caught species as regions unlock", async ({
  page,
}) => {
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY));
  d.player.party = d.player.party.map(c => ({ ...c, species: "Bulbasaur" }));
  d.player.currentRegion = "kanto";
  d.player.regionsOpen = [];
  d.player.regionChampions = [];
  d.player.trainerBattles.rival.done = [];
  d.player.pokedex = {
    seen: ["bulbasaur"],
    caught: Object.values(catalog.pokemon)
      .filter((s) => s.number <= 52)
      .map((s) => s.id)
      .concat(["bulbasaur", "chikorita", "treecko"]),
  };
  const calls = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.addInitScript(
    ({ d }) => {
      localStorage.setItem("rivals.mode", "guest");
      if (!localStorage.getItem("rivals.guest.v1"))
        localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "research",
          "friends",
          "journal",
          "idle",
          "oak-lab",
        ]),
      );
    },
    { d },
  );
  await page.goto("/");
  for (const [regions, caught, total] of [
    [[], 52, 151],
    [["johto"], 53, 251],
    [["johto", "hoenn"], 54, 386],
  ]) {
    await page.evaluate((regions) => {
      const key = "rivals.guest.v1",
        d = JSON.parse(localStorage.getItem(key));
      d.player.regionsOpen = regions;
      localStorage.setItem(key, JSON.stringify(d));
    }, regions);
    await page.reload();
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }),
    ).toBeVisible();
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("button", { name: /^Trainer ID/ }).click();
    const dialog = page.getByRole("dialog", {
      name: "Trainer ID",
      exact: true,
    });
    await expect(fact(dialog)).toHaveText(`${caught} / ${total}`);
    await expect(
      dialog.getByText("Pokémon owned", { exact: true }),
    ).toHaveCount(0);
    await page.screenshot({
      path: `work/trainer-dex-own-${total}.png`,
      animations: "disabled",
    });
    await dialog
      .getByRole("button", { name: "Close Trainer ID", exact: true })
      .click();
  }
  expect(calls).toEqual([]);
  expect(errors).toEqual([]);
});
