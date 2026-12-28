import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { speciesData } from "../shared/game-data.js";

function scenario(repeat) {
  const { store, client } = setup();
  const state = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(state.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [], master: 1 });
  state.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(state));
  client.api("expedition", { region: "route-1", method: "land" });
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const species = speciesData(save.player.encounter.species);
  if (repeat) save.player.pokedex.caught.push(species.id);
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const api = createGuestClient(store);
  const before = api.api("me");
  const battle = api.api("battle");
  const result = api.api("catch", { ball: "master" });
  expect(result.caught.species).toBe(species.name);
  return { save, species, before, battle, result };
}

for (const [mode, repeat] of [["guest", false], ["guest", true], ["account", false]]) {
  test(`${mode}: ${repeat ? "repeat" : "new"} catch summary`, async ({ page }) => {
    const { save, species, before, battle, result } = scenario(repeat);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
    await page.addInitScript(({ mode, save, key }) => {
      if (mode === "guest") {
        localStorage.setItem("rivals.mode", "guest");
        localStorage.setItem(key, JSON.stringify(save));
      } else {
        localStorage.setItem("rivals.token", "test-token");
        localStorage.setItem("rivals.token.server", "");
      }
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.huntIntroSeen", "1");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ catchShortcut: "master" }));
    }, { mode, save, key: GUEST_KEY });
    const posts = [];
    await page.route("**/api/**", route => {
      if (mode === "guest") return route.abort();
      const action = new URL(route.request().url()).pathname.split("/").at(-1);
      if (route.request().method() === "POST") posts.push(action);
      const payload = { me: before, catch: result, battle, rooms: [], friends: [], alerts: { requests: [], outgoing: [], challenges: [], friends: [] } };
      return route.fulfill({ json: payload[action] ?? [] });
    });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
    await page.getByRole("button", { name: /^Master Ball, / }).first().click();
    const dialog = page.getByRole("dialog", { name: "Pokémon caught" });
    await expect(dialog).toBeVisible({ timeout: 18000 });
    const done = dialog.getByRole("button", { name: "Done", exact: true });
    await expect(done).toBeEnabled();
    const label = dialog.getByText("New Pokédex entry", { exact: true });
    if (repeat) await expect(label).toHaveCount(0);
    else {
      await expect(label).toBeVisible();
      await expect(dialog.getByText(`No. ${String(species.number).padStart(3, "0")} · ${species.name}`, { exact: true })).toBeVisible();
      await expect(dialog.getByText("Registered", { exact: true })).toBeVisible();
      if (process.env.RIVALS_CATCH_PREVIEW && mode === "guest") {
        await dialog.screenshot({ path: process.env.RIVALS_CATCH_PREVIEW, animations: "disabled" });
      }
    }
    await done.click();
    await expect(dialog).toHaveCount(0);
    if (mode === "account") expect(posts.filter(action => action === "catch")).toHaveLength(1);
  });
}
