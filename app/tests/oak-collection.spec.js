import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { PROJECTS } from "../shared/items.js";
const saved = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("rivals.guest.v1")).player,
  );
async function seed(page) {
  page.setDefaultTimeout(10000);
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY)),
    p = d.player;
  p.currentRegion = "kanto";
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = [];
  p.trainerBattles.rival.done = [];
  p.party = p.party.slice(0, 6).map((c, i) => ({
    ...c,
    species: [
      "Charmander",
      "Pidgeotto",
      "Pidgey",
      "Rattata",
      "Bulbasaur",
      "Squirtle",
    ][i],
    favorite: i === 4,
    heldItem: i === 1 ? "oranberry" : null,
  }));
  p.teamIds = [p.party[0].id];
  p.boxSlots = Array(720).fill(null);
  [1, 2, 3, 4].forEach(
    (i, j) => (p.boxSlots[[0, 1, 35, 2][j]] = p.party[i].id),
  );
  p.boxNames = ["Meadow", "Forest"];
  p.daycare = { pairs: [{ a: p.party[5].id, b: null, egg: null }] };
  p.pokemonCandies = { Pidgey: 2, Rattata: 1 };
  p.items = {};
  p.oak = {
    projects: Object.fromEntries(PROJECTS.map((g) => [g.id, g.cost])),
    bonuses: Object.fromEntries(PROJECTS.map((g) => [g.id, true])),
    trades: {},
  };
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
      localStorage.setItem("rivals.appearance", "dark");
      if (!localStorage.getItem("rivals.guest.v1"))
        localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "research",
          "journal",
          "friends",
          "idle",
          "oak-lab",
        ]),
      );
    },
    { d },
  );
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  return { errors, calls };
}
test("Field quests collapse below research projects and retain their locations", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  const field = page.locator(".oak-field-quests");
  await expect(field).not.toHaveAttribute("open", "");
  await expect(
    page.getByRole("region", { name: "Oak field quests" }),
  ).toBeHidden();
  expect(
    await page
      .locator(".lab-projects")
      .evaluate(
        (el) =>
          !!(
            el.compareDocumentPosition(
              document.querySelector(".oak-field-quests"),
            ) & Node.DOCUMENT_POSITION_FOLLOWING
          ),
      ),
  ).toBe(true);
  await field.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "work/oak-field-quests-collapsed.png",
    animations: "disabled",
  });
  await field.locator("summary").click();
  await expect(
    page.getByRole("region", { name: "Oak field quests" }),
  ).toBeVisible();
  await expect(field.locator(".area-quest")).toHaveCount(4);
  await page.screenshot({
    path: "work/oak-field-quests-open.png",
    animations: "disabled",
  });
  await expect(
    field.getByRole("article", { name: "The fisherman’s challenge" }),
  ).toContainText("Vermilion City");
  await field.locator("summary").click();
  await expect(
    page.getByRole("region", { name: "Oak field quests" }),
  ).toBeHidden();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Oak Collection selects actual box slots and previews two family candies per Pokémon before permanent confirmation", async ({
  page,
}) => {
  const { errors, calls } = await seed(page),
    before = await saved(page);
  const oak = page.getByRole("region", { name: "Oak Pokémon Research" });
  await expect(oak).toContainText("Each boxed Pokémon gives 2 candies");
  await oak
    .getByRole("button", { name: "Choose Pokémon", exact: true })
    .click();
  const picker = page.getByRole("dialog", {
    name: "Collection for research",
    exact: true,
  });
  await expect(
    picker.getByRole("combobox", { name: "Box", exact: true }),
  ).toHaveValue("0");
  await expect(
    picker.getByRole("button", { name: /^Bulbasaur,/ }),
  ).toBeDisabled();
  await expect(
    picker.getByRole("button", { name: /^Charmander,/ }),
  ).toHaveCount(0);
  await expect(picker.getByRole("button", { name: /^Squirtle,/ })).toHaveCount(
    0,
  );
  await picker
    .getByRole("button", { name: "Back to Oak research", exact: true })
    .click();
  expect((await saved(page)).party).toEqual(before.party);
  expect((await saved(page)).pokemonCandies).toEqual(before.pokemonCandies);
  await oak
    .getByRole("button", { name: "Choose Pokémon", exact: true })
    .click();
  await picker.getByRole("searchbox", { name: "Search Pokémon" }).fill("Pidge");
  await expect(picker.locator(".box-grid > button")).toHaveCount(2);
  await picker
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(
    picker.getByText("No Pokémon match your search and filters."),
  ).toBeVisible();
  await picker
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await picker.getByRole("button", { name: /^Pidgeotto,/ }).click();
  await picker.getByRole("button", { name: /^Pidgey,/ }).click();
  await picker.getByRole("searchbox", { name: "Search Pokémon" }).fill("");
  await picker
    .getByRole("combobox", { name: "Box", exact: true })
    .selectOption("1");
  await picker.getByRole("button", { name: /^Rattata,/ }).click();
  for (const [width, height] of [
    [320, 740],
    [393, 852],
    [852, 393],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      picker.getByRole("button", { name: "Use selection", exact: true }),
    ).toBeEnabled();
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await page.screenshot({
    path: "work/oak-research-collection.png",
    animations: "disabled",
  });
  await picker
    .getByRole("button", { name: "Use selection", exact: true })
    .click();
  await expect(oak).toContainText("3 Pokémon → 6 candies");
  await expect(oak.locator(".oak-candy-preview")).toContainText(
    "Pidgey family+4",
  );
  await expect(oak.locator(".oak-candy-preview")).toContainText(
    "Rattata family+2",
  );
  expect((await saved(page)).boxSlots).toEqual(before.boxSlots);
  await oak
    .getByRole("button", { name: "Release for candies", exact: true })
    .click();
  let confirm = page.getByRole("dialog", {
    name: "Release 3 Pokémon?",
    exact: true,
  });
  await expect(confirm).toContainText("6 evolution-family candies");
  await confirm.getByRole("button", { name: "Keep", exact: true }).click();
  expect((await saved(page)).party).toEqual(before.party);
  await page.screenshot({
    path: "work/oak-research-preview.png",
    animations: "disabled",
  });
  await oak
    .getByRole("button", { name: "Release for candies", exact: true })
    .click();
  await confirm.getByRole("button", { name: "Release", exact: true }).click();
  await expect
    .poll(async () => (await saved(page)).party.length)
    .toBe(before.party.length - 3);
  const after = await saved(page);
  expect(after.pokemonCandies.Pidgey).toBe(6);
  expect(after.pokemonCandies.Rattata).toBe(3);
  expect(after.items.oranberry).toBe(1);
  expect(after.teamIds).toEqual(before.teamIds);
  await expect(
    oak.getByRole("button", { name: "Choose Pokémon", exact: true }),
  ).toBeVisible();
  await page.reload();
  expect((await saved(page)).pokemonCandies).toEqual(after.pokemonCandies);
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
