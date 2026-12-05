import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { GUEST_KEY } from "../src/guest.js";

for (const mode of ["local", "online"]) {
  test(`${mode} Pokémon details work without a per-Pokémon Dex payload`, async ({ page }) => {
    const { store, client } = setup();
    const save = JSON.parse(store.getItem(GUEST_KEY));
    const player = client.api("me");
    let advertised = false;
    await page.addInitScript(({ mode, key, save }) => {
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      if (mode === "local") {
        localStorage.setItem("rivals.mode", "guest");
        localStorage.setItem(key, JSON.stringify(save));
      } else {
        localStorage.setItem("rivals.token", "synthetic-token");
        localStorage.setItem("rivals.token.server", "");
      }
    }, { mode, key: GUEST_KEY, save });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/**", route => {
      if (mode === "local") return route.abort();
      const u = new URL(route.request().url());
      const key = u.pathname.split("/").at(-1);
      if (key === "me") advertised = u.searchParams.get("dex") === "local-v1";
      const replies = { me: player, battle: null, rooms: [], friends: {}, alerts: { requests: [], challenges: [] } };
      return route.fulfill({ json: replies[key] ?? {} });
    });

    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.locator(".home-party-sprites button").first().click();
    await expect(page.locator(".values-hero h2")).toHaveText("Mewtwo");
    await expect(page.getByRole("heading", { name: "Evolution requirements" })).toBeVisible();
    const learnset = page.locator(".species-learnset");
    await learnset.getByText("Level-Up Learnset", { exact: true }).click();
    const first = speciesData("Mewtwo").levelUp[0];
    await expect(learnset.getByRole("button", { name: `${catalog.moves[first.move].name} Level ${first.level}`, exact: true }).first()).toBeVisible();
    if (mode === "online") expect(advertised).toBe(true);
  });
}
