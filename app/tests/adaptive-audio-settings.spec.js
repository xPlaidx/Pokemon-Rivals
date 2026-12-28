import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Sound settings preserve independent sliders, live eligibility, and saved preferences", async ({ page }) => {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { name: "Trainer Demo", currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.palette", "rivals");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research"]));
  }, { key: GUEST_KEY, data });
  await page.emulateMedia({colorScheme: "dark", reducedMotion: "reduce"});

  await page.clock.setFixedTime(new Date("2026-12-01T15:00:00Z"));
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Sound Volume and mute/ }).click();
  await expect(page.getByRole("heading", { name: "Sound", exact: true })).toBeVisible();
  for (const name of ["Battle audio", "Interface sounds"]) {
    const toggle = page.getByRole("switch", {name, exact: true});
    if (!await toggle.isChecked()) await toggle.check();
  }
  const sliders = ["Master volume", "Music", "Pokémon cries", "Battle effects", "Interface sounds"];
  for (const name of sliders) await expect(page.getByRole("slider", {name, exact: true})).toBeVisible();
  for (const name of ["Low-HP music", "Route ambience"]) await expect(page.getByRole("switch", {name, exact: true})).not.toBeChecked();
  const dir = process.env.RIVALS_ADAPTIVE_SETTINGS_CAPTURE;
  if (dir) await page.screenshot({path:dir, animations:"disabled"});
  await page.getByRole("switch", {name:"Low-HP music"}).check();
  await expect(page.getByRole("switch", {name:"Low-HP music"})).toBeChecked();
  await page.getByRole("slider", {name:"Music"}).fill("65");
  await expect(page.getByRole("slider", {name:"Music"})).toHaveValue("65");
  await page.getByRole("switch", {name:"Battle audio"}).uncheck();
  await expect(page.getByRole("slider", {name:"Music"})).toBeDisabled();
  await expect(page.getByRole("slider", {name:"Interface sounds"})).toBeEnabled();
  await page.getByRole("switch", {name:"Route ambience"}).check();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("rivals.game-preferences.v1")));
  expect(stored).toMatchObject({ musicVolume: 65, cryVolume: 100, effectsVolume: 100, interfaceVolume: 100, lowHpMusic: true, routeAmbience: true });
  await page.reload();
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles", exact:true}).click();
  await page.getByRole("button", {name:"Settings", exact:true}).click();
  await page.getByRole("button", {name:/^Sound Volume and mute/}).click();
  await expect(page.getByRole("slider", {name:"Music"})).toHaveValue("65");
  await expect(page.getByRole("switch", {name:"Low-HP music"})).toBeChecked();
  await expect(page.getByRole("switch", {name:"Route ambience"})).toBeChecked();
});
