import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { PROJECTS } from "../shared/items.js";
import { catalog } from "../shared/game-data.js";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
async function seed(page, mode = "band") {
  page.setDefaultTimeout(10000);
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY)),
    p = d.player;
  p.currentRegion = "kanto";
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = [];
  p.trainerBattles.rival.done = [];
  p.pokedex.caught = Object.values(catalog.pokemon)
    .slice(0, 100)
    .map((c) => c.id);
  p.oak = {
    projects: Object.fromEntries(PROJECTS.map((g) => [g.id, g.cost])),
    bonuses: Object.fromEntries(PROJECTS.map((g) => [g.id, true])),
    trades: {},
  };
  p.items = { evresetband: 2 };
  p.teamIds = ["qa-0"];
  p.party = p.party.slice(0, 4).map((c, i) => ({
    ...c,
    species: ["Charmander", "Pidgey", "Rattata", "Bulbasaur"][i],
    level: 20,
    moveIds: undefined,
    learnedMoveIds: undefined,
    evs: { hp: 100, atk: 100, def: 10, spa: 0, spd: 0, spe: 0 },
  }));
  if (mode === "rods") {
    p.trainer.xp = trainerThreshold(12);
    p.areaQuests = {
      version: 2,
      legacyRods: ["old-rod"],
      legacyGoodRod: false,
      claimed: {},
      baitCatches: [],
      catches: [],
      superCatches: [],
    };
    p.oak = { projects: {}, bonuses: {}, trades: {} };
    p.items = { potion: 2 };
  }
  const errors = [],
    calls = [];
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
        "rivals.encounterMethods",
        JSON.stringify({ "vermilion-city": "good-rod" }),
      );
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "gym",
          "trainers",
          "research",
          "journal",
          "quests",
          "idle",
          "oak-lab",
        ]),
      );
    },
    { d },
  );
  await page.goto("/");
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  return { errors, calls };
}
async function place(page, name) {
  await nav(page)
    .getByRole("button", { name: /^Expeditions/ })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("searchbox", { name: "Find a location" }).fill(name);
  await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
}
test("locked saved rods and shop items stay hidden; all area quests are in Oak’s Lab", async ({
  page,
}) => {
  const { errors, calls } = await seed(page, "rods");
  await place(page, "Vermilion City");
  await expect(page.locator(".area-quests")).toHaveCount(0);
  await expect(
    page.locator(
      '.approach-select option[value="good-rod"],.approach-row option[value="good-rod"]',
    ),
  ).toHaveCount(0);
  expect(await page.locator('option[value="good-rod"]').count()).toBe(0);
  await expect(
    page.getByRole("combobox", { name: "Encounter Method" }),
  ).toHaveValue("old-rod");
  await nav(page).getByRole("button", { name: /^Home/ }).click();
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Oak field quests" }),
  ).toBeHidden();
  await page.locator(".oak-field-quests > summary").click();
  await expect(
    page.getByRole("region", { name: "Oak field quests" }),
  ).toBeVisible();
  await expect(page.locator(".area-quest")).toHaveCount(4);
  await expect(
    page.getByRole("article", { name: "The fisherman’s challenge" }),
  ).toContainText("Vermilion City");
  await nav(page).getByRole("button", { name: "Items", exact: true }).click();
  await page.getByRole("tab", { name: "Pokémart", exact: true }).click();
  await expect(page.locator('[data-item-id="abilitypill"]')).toHaveCount(0);
  await expect(page.getByText("EV Reset Band", { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("single-stat band on detail has no recipient picker and preserves other EVs after reload", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await nav(page)
    .getByRole("button", { name: /^Pokémon|^My Pokémon/ })
    .click();
  await page.locator(".pokemon-row").first().click();
  await page.getByRole("button", { name: "Item", exact: true }).click();
  await page.locator('section[data-item-id="evresetband"]').click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Use", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Pokémon", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "EV stat to reset" })
    .selectOption("atk");
  await page
    .getByRole("button", { name: "Use 1 EV Reset Band", exact: true })
    .click();
  await expect.poll(async () => (await saved(page)).items.evresetband).toBe(1);
  let p = await saved(page);
  expect(p.party[0].evs.atk).toBe(0);
  expect(p.party[0].evs.hp).toBe(100);
  expect(p.party[0].evs.def).toBe(10);
  expect(p.party[1].evs.atk).toBe(100);
  await page.reload();
  await expect(nav(page)).toBeVisible();
  p = await saved(page);
  expect(p.party[0].evs.atk).toBe(0);
  await page.screenshot({ path: "/private/tmp/rivals-216-band.png" });
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Collection idle picker marks favored types and retains selectable sprites at phone sizes", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await place(page, "Route 1");
  await page.getByRole("button", { name: "Idle Route 1", exact: true }).click();
  await page.getByRole("button", { name: /Expedition Party/i }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  const great = page
    .locator(".idle-storage-picker button")
    .filter({ has: page.locator('.idle-picker-box-fit[data-fit="great"]') });
  await expect(great).toHaveCount(1);
  await expect(
    page.locator('.idle-picker-box-fit[data-fit="good"]'),
  ).toHaveCount(1);
  await expect(great.locator(".idle-picker-box-fit")).toHaveText("Great");
  await expect(
    page.locator('.idle-picker-box-fit[data-fit="good"]'),
  ).toHaveText("Good");
  await great.click();
  await expect(great).toHaveAttribute("aria-pressed", "true");
  for (const v of [
    { width: 320, height: 740 },
    { width: 393, height: 852 },
    { width: 852, height: 393 },
  ]) {
    await page.setViewportSize(v);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const chip = await great.locator(".idle-picker-box-fit").boundingBox(),
      tile = await great.boundingBox();
    expect(chip.width).toBeLessThanOrEqual(tile.width);
    const ordinary = page
      .locator(".idle-storage-picker .box-grid > button")
      .filter({ hasNot: page.locator(".idle-picker-box-fit") })
      .first();
    const normalLevel = await ordinary.locator(":scope > small").boundingBox();
    const normalSprite = await ordinary
      .locator(":scope > .sprite")
      .boundingBox();
    for (const candidate of [
      great,
      page
        .locator(".idle-storage-picker .box-grid > button")
        .filter({ has: page.locator('.idle-picker-box-fit[data-fit="good"]') }),
    ]) {
      const level = await candidate.locator(":scope > small").boundingBox(),
        sprite = await candidate.locator(":scope > .sprite").boundingBox(),
        pill = await candidate.locator(".idle-picker-box-fit").boundingBox();
      expect(Math.abs(level.y - normalLevel.y)).toBeLessThan(1);
      expect(Math.abs(sprite.y - normalSprite.y)).toBeLessThan(1);
      expect(level.y + level.height).toBeLessThanOrEqual(pill.y);
      expect(pill.height).toBeLessThan(15);
    }
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });
  await page.screenshot({
    path: "work/fit-labels-phone.png",
    animations: "disabled",
  });

  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
