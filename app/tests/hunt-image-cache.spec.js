import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("a long wild hunt reuses art without interrupting catches or the chain", async ({ page }) => {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [],
    master: 20, huntTarget: "Caterpie", huntChain: { species: "Caterpie", count: 250 },
  });
  data.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("expedition", { region: "forest" });
  const save = JSON.parse(store.getItem(GUEST_KEY));
  save.player.encounter.shiny = false;

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.abort());
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ textSpeed: "instant", battleSpeed: 3, catchShortcut: "master", muteByDefault: true }));

    const originalRandom = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) {
        values[0] = 123456789;
        return values;
      }
      return originalRandom(values);
    };
    const warmups = window.huntImageWarmups = [];
    window.Image = new Proxy(window.Image, {
      construct(target, args) {
        const image = Reflect.construct(target, args);
        if (new Error().stack?.includes("warmForBattle")) warmups.push(image);
        return image;
      },
    });
  }, { key: GUEST_KEY, save });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();

  for (let i = 0; i < 12; i++) {
    const ball = page.getByRole("button", { name: `Master Ball, ${20 - i} remaining`, exact: true });
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true");
    await expect(page.locator("html")).not.toHaveAttribute("data-hunt-switch", /./);
    await expect(page.locator(".battle-canvas")).not.toHaveAttribute("data-ball-throw", /./);
    await ball.click();
    await expect(page.getByLabel(`Shiny chain ${251 + i}`, { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(key => {
      const player = JSON.parse(localStorage.getItem(key)).player;
      return player.encounter && { species: player.encounter.species, count: player.huntChain.count };
    }, GUEST_KEY)).toEqual({ species: "Caterpie", count: 251 + i });
    await expect(page.getByRole("button", { name: `Master Ball, ${19 - i} remaining`, exact: true })).toBeEnabled();
  }

  const warmed = await page.evaluate(() => window.huntImageWarmups.map(img => img.src).filter(Boolean));
  expect(warmed.length).toBeGreaterThan(0);
  expect(warmed.length).toBe(new Set(warmed).size);
  expect(errors).toEqual([]);
  const result = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  expect(result.huntChain.count).toBe(262);
  expect(result.encounter.species).toBe("Caterpie");

  // A page restart stands in for the WebView rebuilding, not a native crash test.
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await expect(page.getByLabel("Shiny chain 262", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Master Ball, 8 remaining", exact: true })).toBeEnabled();
});
