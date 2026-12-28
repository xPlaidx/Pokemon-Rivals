import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

function fixture({ encounter = false, shiny = false, chain = 42 } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, {
    name: "Rival", trainerId: "qa-safeguard", currentRegion: "kanto", regionsOpen: [],
    regionChampions: [], encounter: null, huntTarget: "Pidgey",
    huntChain: chain ? { species: "Pidgey", count: chain } : null,
  });
  save.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const started = encounter ? client.api("expedition", { region: "route-1", method: "land" }) : null;
  const updated = JSON.parse(store.getItem(GUEST_KEY));
  if (encounter) updated.player.encounter.shiny = shiny;
  return { save: updated, battle: started?.battle };
}

async function openFixture(page, { save, battle }, online = false) {
  const writes = [];
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(({ save, key, online }) => {
    if (online) {
      localStorage.setItem("rivals.token", "test-token");
      localStorage.setItem("rivals.token.server", "");
    } else {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(save));
    }
    localStorage.setItem("rivals.appearance", "dark");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntIntroSeen", "1");
  }, { save, key: GUEST_KEY, online });
  if (online) {
    let p = save.player;
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname.split("/").at(-1);
      if (route.request().method() === "POST") writes.push(path);
      if (path === "flee") { p = { ...p, encounter: null, huntChain: null }; battle = null; }
      const reads = { me: p, battle, flee: p, rooms: [], friends: [], alerts: { requests: [], outgoing: [], challenges: [], friends: [] } };
      return route.fulfill({ json: Object.hasOwn(reads, path) ? reads[path] : [] });
    });
  }
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();
  return { writes, nav };
}

for (const online of [false, true]) {
  test(`${online ? "signed-in client" : "local"}: cancelling preserves off-target chain and the shiny; confirming flees once`, async ({ page }, info) => {
    const { save, battle } = fixture({ encounter: true, shiny: true });
    // An off-target encounter still breaks the current chain if abandoned.
    save.player.huntTarget = "Rattata";
    save.player.huntChain = { species: "Rattata", count: 42 };
    const { writes, nav } = await openFixture(page, { save, battle }, online);
    await nav.getByRole("button", { name: /^Home/ }).click();
    await expect(page.getByRole("dialog", { name: "Leave this shiny?" })).toHaveCount(0);
    await nav.getByRole("button", { name: /^Expeditions/ }).click();
    const banner = page.locator(".resume-banner").filter({ hasText: "Pidgey" }).first();
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Run", exact: true }).click();
    const warning = page.getByRole("dialog", { name: "Leave this shiny?" });
    await expect(warning).toHaveCount(1);
    await expect(warning).toContainText("shiny Pidgey");
    await expect(warning).toContainText("42-catch Rattata chain");
    const keep = warning.getByRole("button", { name: "Keep battling" });
    await expect(keep).toBeFocused();
    await page.screenshot({ path: info.outputPath("shiny-safeguard.png") });
    await keep.click();
    await expect(warning).toHaveCount(0);
    await expect(banner).toBeVisible();
    if (online) expect(writes.filter((path) => path === "flee")).toEqual([]);
    const readSave = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
    if (!online) {
      expect((await readSave()).encounter.shiny).toBe(true);
      expect((await readSave()).huntChain.count).toBe(42);
    }
    await banner.getByRole("button", { name: "Run", exact: true }).click();
    await warning.getByRole("button", { name: "Leave encounter" }).dblclick();
    await expect(warning).toHaveCount(0);
    await expect(banner).toHaveCount(0);
    if (online) expect(writes.filter((path) => path === "flee")).toEqual(["flee"]);
    else {
      expect((await readSave()).encounter).toBeNull();
      expect((await readSave()).huntChain).toBeNull();
    }
  });
}

test("switching a nonzero chain asks once, and a zero-catch target does not ask", async ({ page }, info) => {
  const { save, battle } = fixture();
  await openFixture(page, { save, battle });
  await page.getByRole("button", { name: "Open Shiny hunt" }).click();
  const st = page.locator(".chain-status");
  await expect(st).toContainText("42 caught in this chain");
  const choice = page.locator(".chain-choice:not(.is-tracked)").first();
  const next = (await choice.innerText()).trim();
  await choice.click();
  const warning = page.getByRole("dialog", { name: "End your Pidgey chain?" });
  await expect(warning).toHaveCount(1);
  await expect(warning).toContainText("42-catch Pidgey chain");
  await expect(warning.getByRole("button", { name: "Keep hunting Pidgey" })).toBeFocused();
  await page.screenshot({ path: info.outputPath("chain-safeguard.png") });
  await page.keyboard.press("Escape");
  await expect(warning).toHaveCount(0);
  await expect(st).toContainText("42 caught in this chain");
  await choice.click();
  await warning.getByRole("button", { name: "Change target and reset" }).click();
  await expect(warning).toHaveCount(0);
  await expect(st.getByRole("heading", { name: next })).toBeVisible();
  await expect(st).toContainText("0 caught in this chain");
  await page.getByRole("button", { name: "Stop hunting", exact: true }).click();
  await expect(st).toContainText("Choose a Pokémon");
  await expect(page.locator(".shiny-safeguard")).toHaveCount(0);
});

test("incompatible route gets one confirmation; dismissing retains the hunt", async ({ page }) => {
  const { save, battle } = fixture();
  save.player.huntTarget = "Staryu";
  save.player.huntChain = { species: "Staryu", count: 42 };
  const { nav } = await openFixture(page, { save, battle });
  await nav.getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  const explore = page.getByRole("button", { name: /Explore Route 1/ }).first();
  await explore.click();
  const warning = page.getByRole("dialog", { name: "End your Staryu chain?" });
  await expect(warning).toHaveCount(1);
  await expect(warning).toContainText("can’t be found here");
  await warning.getByRole("button", { name: "Keep hunting Staryu" }).click();
  const readSave = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  expect((await readSave()).huntChain.count).toBe(42);
  await explore.click();
  await warning.getByRole("button", { name: "Stop hunting and explore" }).click();
  await expect(page.locator(".battle-canvas")).toBeVisible();
  await expect(page.locator(".shiny-safeguard")).toHaveCount(0);
  expect((await readSave()).huntTarget).toBeNull();
});

test("battle controls guard actual abandonment, while tabs keep a shiny resumable", async ({ page }) => {
  const { save, battle } = fixture({ encounter: true, shiny: true, chain: 0 });
  const { nav } = await openFixture(page, { save, battle });
  await nav.getByRole("button", { name: /^Battles/ }).click();
  if (await page.getByRole("button", { name: "Resume", exact: true }).isVisible())
    await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(".battle-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const warning = page.getByRole("dialog", { name: "Leave this shiny?" });
  await expect(warning).toHaveCount(1);
  await expect(warning).not.toContainText("chain");
  await warning.getByRole("button", { name: "Keep battling" }).click();
  await nav.getByRole("button", { name: /^Home/ }).click();
  await expect(warning).toHaveCount(0);
  const live = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player.encounter, GUEST_KEY);
  expect(live.shiny).toBe(true);
});
