import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { levelCapIn } from "../shared/region-progress.js";
import { evYieldText } from "../src/hunt-session.js";
function fixture(change = () => {}, battle = false) {
  const { store, client } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, {
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
  });
  d.player.party.forEach((c) => {
    c.level = 50;
    c.xp = 0;
  });
  d.player.trainerBattles.rival.done = [];
  change(d.player);
  store.setItem(GUEST_KEY, JSON.stringify(d));
  if (battle) {
    client.api("expedition", { region: "forest" });
    return JSON.parse(store.getItem(GUEST_KEY));
  }
  return d;
}
async function enter(page, d) {
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.1.3");
    localStorage.setItem(
      "rivals.tipsSeen.v1",
      JSON.stringify([
        "idle",
        "gym",
        "trainers",
        "research",
        "quests",
        "journal",
        "pokemon",
        "oak-lab",
      ]),
    );
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
}
const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
const saved = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
test("detail pager stays in the header while scrolling and navigates the owned sequence", async ({
  page,
}) => {
  await enter(page, fixture());
  await page.locator(".home-party-sprites button").first().click();
  for (const [width, height] of [
    [393, 852],
    [320, 740],
    [852, 393],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() =>
      scrollTo(0, document.documentElement.scrollHeight / 2),
    );
    await page.waitForTimeout(600);
    const pager = page.getByRole("navigation", {
        name: "Move between your Pokémon",
      }),
      box = await pager.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThan(height);
    await page.screenshot({ path: `work/beta226/pager-${width}.png` });
  }
  await page.getByRole("button", { name: /^Next: Dragonite/ }).click();
  await expect(page.locator(".pokemon-name-input")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Next: Tyranitar/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Previous: Mewtwo/ }).click();
  await expect(
    page.getByRole("button", { name: /^Next: Dragonite/ }),
  ).toBeVisible();
});
test("gym location shows its current regional cap and Dex entry shows actual EV yield", async ({
  page,
}) => {
  const d = fixture();
  await enter(page, d);
  await nav(page)
    .getByRole("button", { name: /^Expeditions/ })
    .click();
  const region = page.getByRole("button", { name: /Kanto/ }).first();
  if (await region.isVisible()) await region.click();
  await page
    .getByRole("searchbox", { name: "Find a location", exact: true })
    .fill("Pewter");
  await page
    .getByRole("button", { name: "Open Pewter Gym", exact: true })
    .click();
  await expect(page.locator(".gym-level-cap")).toHaveAttribute(
    "aria-label", `Current level cap ${levelCapIn(d.player, "kanto")}`,
  );
  await page.screenshot({ path: "work/beta226/gym-cap.png" });
  await nav(page)
    .getByRole("button", { name: /^Pokémon/ })
    .click();
  await page.getByRole("tab", { name: "Pokédex", exact: true }).click();
  await page
    .getByRole("button", { name: "Pokédex 150 Mewtwo", exact: true })
    .click();
  const ev = page.getByRole("region", { name: "EV gains", exact: true });
  await expect(ev).toContainText(evYieldText(catalog.pokemon.mewtwo.evYield));
  await page.screenshot({ path: "work/beta226/dex-ev.png" });
});
test("wild chain count is visible at the upper right in phone and landscape battles", async ({
  page,
}) => {
  await enter(
    page,
    fixture((p) => {
      p.huntTarget = "Pikachu";
      p.huntChain = { species: "Pikachu", count: 125 };
    }, true),
  );
  await nav(page)
    .getByRole("button", { name: /^Battles/ })
    .click();
  for (const [width, height] of [
    [393, 852],
    [320, 740],
    [852, 393],
  ]) {
    await page.setViewportSize({ width, height });
    const pill = page.getByLabel("Shiny chain 125", { exact: true });
    await expect(pill).toBeVisible();
    expect(await pill.innerText()).toBe("125");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `work/beta226/chain-${width}.png` });
  }
});
test("Show all restores ball stock hidden by categories, and unlocked Great/Ultra purchases update actual stock", async ({
  page,
}) => {
  await enter(
    page,
    fixture((p) => {
      p.oak.projects.ultra = 1000;
      p.pokedex = {
        ...p.pokedex,
        caught: Object.keys(catalog.pokemon).slice(0, 40),
      };
      p.great = 20;
      p.ultra = 20;
      p.money = 99999;
    }),
  );
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("tab", { name: "Pokémart", exact: true }).click();
  const category = page.getByRole("combobox", { name: "Item category" });
  await category.selectOption("evolution");
  await expect(page.locator('li[data-item-id="great"]')).toHaveCount(0);
  await page
    .getByRole("button", { name: "Show all items", exact: true })
    .click();
  for (const [id, name] of [
    ["great", "Great Ball"],
    ["ultra", "Ultra Ball"],
  ]) {
    const before = (await saved(page))[id];
    await page
      .locator(`li[data-item-id="${id}"]`)
      .getByRole("button", { name: new RegExp(`^Buy ${name},`) })
      .click();
    await page
      .getByRole("dialog", { name: new RegExp(`^${name} x`) })
      .getByRole("button", { name: "Buy 1", exact: true })
      .click();
    await expect.poll(async () => (await saved(page))[id]).toBe(before + 1);
  }
  await category.selectOption("balls");
  await page.screenshot({ path: "work/beta226/ball-stock.png" });
});
