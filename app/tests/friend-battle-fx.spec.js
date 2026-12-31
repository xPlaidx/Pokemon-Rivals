import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
// Friend battles (Triples and Quads, here against Simulator trainers) play the single battle's entrance effects: the thrown ball,
// the shiny stars when a shiny Pokémon appears, and the trainer battle theme.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  d.player.party.slice(1).forEach(mon=>mon.heldItem=null); // Friend item clause: one copy of Leftovers.
  return d;
}
async function enter(page, d) {
  await page.addInitScript(([d]) => {
    localStorage.setItem("rivals.mode", "simulated");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    if (!localStorage.getItem("rivals.simulated.v1")) localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "2.0.14");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ battleSpeed: 3 }));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests"]));
  }, [d]);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
}
test("a shiny Pokémon sparkles when it enters a Triples battle", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const d = fixture();
  for (const c of d.player.party) c.shiny = true;
  await enter(page, d);
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Triples", exact: true }).click();
  await page.getByRole("button", { name: /Start triples battle/ }).click();
  const canvas = page.locator(".ffa-field .battle-canvas");
  await expect(canvas).toHaveAttribute("data-fighters", /mine:\w+/, { timeout: 20000 });
  await expect(canvas).toHaveAttribute("data-shiny-sparkle", "true", { timeout: 10000 });
  expect(errors).toEqual([]);
});
test("a shiny Pokémon sparkles when it enters a Quads battle", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const d = fixture();
  for (const c of d.player.party) c.shiny = true;
  await enter(page, d);
  await nav(page, "Battles").click();
  await page.getByRole("button", { name: "Battle", exact: true }).first().click();
  await page.getByRole("button", { name: "Quads", exact: true }).click({ timeout: 8000 });
  await page.getByRole("button", { name: /Start Quads battle/ }).click();
  const canvas = page.locator(".doubles-field .battle-canvas");
  await expect(page.locator(".doubles-hud")).toHaveCount(4, { timeout: 20000 });
  await expect(canvas).toHaveAttribute("data-shiny-sparkle", "true", { timeout: 15000 });
  expect(errors).toEqual([]);
});
