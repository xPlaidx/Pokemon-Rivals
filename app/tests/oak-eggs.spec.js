import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
async function seed(page) {
  page.setDefaultTimeout(10000);
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text());
  });
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY)),
    p = d.player;
  p.currentRegion = "kanto";
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = [];
  p.trainerBattles.rival.done = [];
  p.teamIds = ["qa-0"];
  p.party = [
    {
      ...p.party[0],
      species: "Rattata",
      level: 20,
      ability: "Run Away",
      abilitySlot: 0,
      moveIds: ["tackle", "tailwhip"],
      hatched: true,
      eggMoveIds: ["flamewheel"],
      learnedMoveIds: ["tackle", "tailwhip", "flamewheel"],
      cond: { hp: 1, at: Date.now(), pp: {} },
    },
    { ...p.party[1], species: "Raticate", level: 20, favorite: false },
    { ...p.party[2], species: "Pidgey", level: 20, favorite: true },
  ];
  p.items = { potion: 3, oranberry: 2, abilitypill: 1, rarecandy: 2 };
  p.pokemonCandies = { Rattata: 4 };
  const errors = [],
    calls = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("PAGE ERROR", e.message);
  });
  await page.route("**/api/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.addInitScript(
    ({ saved }) => {
      localStorage.setItem("rivals.mode", "guest");
      if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", saved);
      localStorage.setItem("rivals.whats-changed.v1", "1.0.16");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "research",
          "journal",
          "quests",
          "idle",
          "oak-lab",
        ]),
      );
    },
    { saved: JSON.stringify(d) },
  );
  await page.goto("/");
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  return { errors, calls };
}
async function details(page) {
  await nav(page)
    .getByRole("button", { name: /^Pokémon|^My Pokémon/ })
    .click();
  await page.locator(".pokemon-row").first().click();
  await expect(
    page.getByRole("button", { name: "Item", exact: true }),
  ).toBeVisible();
}
test("detail Item uses All, directly heals target, equips and uses Ability Pill without recipient list", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await details(page);
  await expect(page.locator(".pokemon-values .egg-provenance")).toHaveCount(1);
  await page.getByRole("button", { name: "Item", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Show", exact: true }),
  ).toHaveValue("All");
  const use = async (id, label) => {
    await page.locator(`section[data-item-id="${id}"]`).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: label, exact: true })
      .click();
  };
  await use("potion", "Use");
  await expect(page.locator(".quick-use-list")).toHaveCount(0);
  await expect.poll(async () => (await saved(page)).items.potion).toBe(2);
  expect((await saved(page)).party[0].cond.hp).toBeGreaterThan(1);
  await use("abilitypill", "Use");
  await expect
    .poll(async () => (await saved(page)).party[0].ability)
    .toBe("Guts");
  await expect(
    page.getByRole("combobox", { name: "Pokémon", exact: true }),
  ).toHaveCount(0);
  await use("oranberry", "Give");
  await expect(
    page.getByRole("button", { name: "Item", exact: true }),
  ).toBeVisible();
  expect((await saved(page)).party[0].heldItem).toBe("oranberry");
  await page.screenshot({
    path: "/private/tmp/rivals-oak-detail.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Oak confirmation cancels safely, grants shared candy once and EV training persists", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await page
    .locator(".home-research-row")
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  const oak = page.getByRole("region", { name: "Oak Pokémon Research" });
  await oak.getByRole("combobox").selectOption("qa-1");
  await oak.getByRole("button", { name: "Release for candies" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Keep", exact: true })
    .click();
  expect((await saved(page)).party).toHaveLength(3);
  await oak.getByRole("button", { name: "Release for candies" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Release", exact: true })
    .click();
  await expect.poll(async () => (await saved(page)).party.length).toBe(2);
  expect((await saved(page)).pokemonCandies.Rattata).toBe(7);
  await details(page);
  const candy = page.getByRole("region", { name: "Candy EV training" });
  await candy.getByRole("combobox", { name: "EV stat" }).selectOption("atk");
  await candy.getByRole("spinbutton", { name: "Candies" }).fill("3");
  await candy.getByRole("button", { name: /Use 3 candies/ }).click();
  await expect.poll(async () => (await saved(page)).party[0].evs.atk).toBe(12);
  await page.reload();
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await details(page);
  await expect(candy).toContainText("4");
  for (const v of [
    { width: 320, height: 740 },
    { width: 852, height: 393 },
    { width: 393, height: 852 },
  ]) {
    await page.setViewportSize(v);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: "/private/tmp/rivals-oak-candy.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("hatched and egg move indicators plus wider compact collection shortcuts", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await details(page);
  await page.getByRole("button", { name: "Moves", exact: true }).click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("img", { name: "Egg move", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Close moves", exact: true }).click();
  await nav(page)
    .getByRole("button", { name: /^Pokémon|^My Pokémon/ })
    .click();
  const shortcuts = page.locator(".heading-shortcuts > .egg-badge");
  expect(await shortcuts.count()).toBe(3);
  for (const x of await shortcuts.all()) {
    const b = await x.boundingBox();
    expect(b.width).toBe(48);
    expect(b.height).toBe(44);
  }
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await expect(page.locator(".party-slots .egg-provenance")).toHaveCount(1);
  await page.screenshot({ path: "/private/tmp/rivals-oak-collection.png" });
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
