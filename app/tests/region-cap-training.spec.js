import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Bag can feed Rare Candy beyond a Pokémon's catch-region cap", async ({ page }) => {
  page.setDefaultTimeout(10000);

  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  const mon = p.party[0];
  Object.assign(mon, { species: "Pikachu", nickname: "Scout", level: 14, xp: 0, region: "kanto", moveIds: ["thundershock"] });
  p.items.rarecandy = 2;
  p.teamIds = [mon.id];
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research"]));
  }, { key: GUEST_KEY, data });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const main = page.getByRole("navigation", { name: "Main navigation" });
  await main.getByRole("button", { name: "Items", exact: true }).click();
  const candy = page.locator('.items-bag section[data-item-id="rarecandy"]');
  await candy.getByRole("button", { name: /^Rare Candy/ }).click();
  await candy.getByRole("button", { name: "Find Pokémon", exact: true }).click();
  const picker = page.getByRole("region", { name: "Choose an item recipient" });
  await picker.getByRole("button", { name: /Scout/ }).click();
  await candy.getByRole("button", { name: "Increase Rare Candy quantity" }).click();
  await candy.getByRole("button", { name: "Use 2 Rare Candies", exact: true }).click();
  const saved = () => page.evaluate(({ key, id }) => {
    const p = JSON.parse(localStorage.getItem(key)).player;
    const c = p.party.find(mon => mon.id === id);
    return [c.level, c.region, p.items.rarecandy ?? 0];
  }, { key: GUEST_KEY, id: mon.id });
  await expect.poll(saved).toEqual([16, "kanto", 0]);
});
