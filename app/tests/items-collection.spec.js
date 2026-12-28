import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { PROJECTS } from "../shared/items.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });

test("quick details can favorite a Pokémon without opening its full details", async ({ page }) => {
  await seed(page);
  await nav(page).getByRole("button", { name: /^Pokémon/ }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await page.locator(".box-grid button").first().click();
  const card = page.locator(".storage-selection");
  const favorite = card.getByRole("button", { name: "Add to favorites" });
  await favorite.click();
  await expect(card.getByRole("button", { name: "Remove from favorites" })).toHaveAttribute("aria-pressed", "true");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Remove from favorites" }).click();
  await expect(card.getByRole("button", { name: "Add to favorites" })).toBeVisible();
});

test("the Shiny filter button sits left of Favorites and shows only shiny Pokémon", async ({ page }) => {
  await seed(page, (p) => {
    p.party[2].shiny = true; // Rattata
    p.party[1].shiny = true; // Pidgey
  });
  await nav(page).getByRole("button", { name: /^Pokémon/ }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  const shiny = page.getByRole("button", { name: "Shiny only", exact: true });
  const fav = page.getByRole("button", { name: "Favorites only", exact: true });
  const [sb, fb] = [await shiny.boundingBox(), await fav.boundingBox()];
  expect(sb.x + sb.width).toBeLessThanOrEqual(fb.x);
  await expect(shiny).toHaveAttribute("aria-pressed", "false");
  const all = await page.locator(".box-grid button").count();
  await shiny.click();
  await expect(shiny).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".box-grid > button")).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Rat");
  await expect(page.locator(".box-grid > button")).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("");
  await shiny.click();
  await expect(page.locator(".box-grid button")).toHaveCount(all);
});

test("Day Care selector can give and remove held items", async ({ page }) => {
  await seed(page);
  await nav(page).getByRole("button", { name: /^Pokémon/ }).click();
  await page.locator(".egg-badge").last().click();
  await page.getByRole("button", { name: /Day Care/ }).click();
  await page.getByRole("button", { name: /Add Pokémon/ }).first().click();
  await page.locator(".daycare-pick-page .box-grid button:not([disabled])").first().click();
  const selection = page.locator(".daycare-pick-bar");
  await selection.getByRole("button", { name: "Change item" }).click();
  await selection.getByLabel("Held item").selectOption("oranberry");
  await selection.getByRole("button", { name: "Give", exact: true }).click();
  await expect(selection).toContainText("Oran Berry");
  await selection.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(selection).toContainText("No held item");
});
const settle = (page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    );
  });
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
async function seed(page, tweak) {
  page.setDefaultTimeout(10000);
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY)),
    p = d.player;
  p.currentRegion = "kanto";
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = [];
  p.trainerBattles.rival.done = [];
  p.party = p.party
    .slice(0, 5)
    .map((c, i) => ({
      ...c,
      species: ["Charmander", "Pidgey", "Rattata", "Bulbasaur", "Squirtle"][i],
      nickname: i === 3 ? "Sprout" : null,
      favorite: i === 3,
      level: 20,
    }));
  tweak?.(p);
  p.teamIds = [p.party[0].id];
  p.boxSlots = Array(60).fill(null);
  p.party.slice(1).forEach((c, i) => (p.boxSlots[i === 2 ? 35 : i] = c.id));
  p.oak = {
    projects: Object.fromEntries(PROJECTS.map((g) => [g.id, g.cost])),
    bonuses: Object.fromEntries(PROJECTS.map((g) => [g.id, true])),
    trades: {},
  };
  p.daycare = { pairs: [{ a: null, b: null, egg: null }] };
  p.items = { oranberry: 3, potion: 3, rarecandy: 3 };
  p.idleExpedition = null;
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
      localStorage.setItem("rivals.motion", "reduced");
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
          "daycare",
        ]),
      );
    },
    { d },
  );
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const changed = page.getByRole("button", { name: "Close what's changed" });
  if (await changed.isVisible()) await changed.click();
  return { errors, calls };
}
test("Items tab defaults to Bag, switches to Mart, resets and uses matching glyphs", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await nav(page)
    .getByRole("button", { name: /^Pokémon/ })
    .click();
  await expect(
    page
      .locator(".pokemon-sticky")
      .getByRole("button", { name: "Bag", exact: true }),
  ).toHaveCount(0);
  await nav(page)
    .getByRole("button", { name: /^Items/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Items", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Bag", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const header = await page.locator("h1 svg path").getAttribute("d");
  expect(
    await nav(page).locator('[data-tab="items"] path').getAttribute("d"),
  ).toBe(header);
  await page.getByRole("tab", { name: "Pokémart", exact: true }).click();
  await expect(page.locator(".poke-mart")).toBeVisible();
  await expect(nav(page).locator('[data-tab="items"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("heading", { name: "Items", exact: true }),
  ).toBeVisible();
  await nav(page)
    .getByRole("button", { name: /^Items/ })
    .click();
  await expect(page.locator(".items-bag")).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Bag", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await settle(page);
  await page.screenshot({ path: "work/items-bag-phone.png" });
  await page.setViewportSize({ width: 852, height: 393 });
  await page.getByRole("tab", { name: "Pokémart", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await settle(page);
  await page.screenshot({ path: "work/items-mart-landscape.png" });
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Collection searches all boxes by nickname and species, combines favorites and preserves slots", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await nav(page)
    .getByRole("button", { name: /^Pokémon/ })
    .click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  const before = await saved(page);
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Sprout");
  await expect(page.locator(".box-grid button")).toHaveCount(1);
  const mon = page.locator(".box-grid button").first();
  await expect(mon).toHaveAttribute("data-storage-index", "35");
  await page
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(page.locator(".box-grid button")).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Pidgey");
  await expect(
    page.getByText("No Pokémon match your search and filters."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(page.locator(".box-grid button")).toHaveCount(1);
  await page
    .getByRole("searchbox", { name: "Search Pokémon" })
    .fill("Bulbasaur");
  await page.locator(".box-grid button").click();
  await expect(
    page.getByRole("button", { name: "Add to party", exact: true }),
  ).toBeVisible();
  await settle(page);
  await page.screenshot({ path: "work/collection-filter-phone.png" });
  const after = await saved(page);
  expect(after.boxSlots).toEqual(before.boxSlots);
  expect(after.teamIds).toEqual(before.teamIds);
  await page.getByRole("button", { name: "Add to party", exact: true }).click();
  const moved = await saved(page);
  expect(moved.teamIds).toContain(before.boxSlots[35]);
  expect(moved.boxSlots[35]).toBeNull();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Bag recipients search and favorites combine without spending on cancellation", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  const before = await saved(page);
  await nav(page)
    .getByRole("button", { name: /^Items/ })
    .click();
  await page.locator('section[data-item-id="oranberry"]').click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Give", exact: true })
    .click();
  await expect(page.locator(".gift-collection")).toBeVisible();
  await expect(nav(page).locator('[data-tab="items"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Sprout");
  await page
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(page.locator(".gift-recipient")).toHaveCount(1);
  await page.getByRole("button", { name: /^Back to Bag/ }).click();
  expect((await saved(page)).items.oranberry).toBe(before.items.oranberry);
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Day Care collection searches across boxes with favorites and cancel preserves ownership", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  const before = await saved(page);
  await nav(page)
    .getByRole("button", { name: /^Pokémon/ })
    .click();
  await page.locator(".egg-badge").last().click();
  await page.getByRole("button", { name: /Day Care/ }).click();
  await settle(page);
  await page.screenshot({ path: "work/daycare-before.png" });
  // Deposit entry names are supplied by the current Day Care UI.
  await page
    .getByRole("button", { name: /Add Pokémon/ })
    .first()
    .click();
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Sprout");
  await page
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(page.locator(".daycare-pick-page .box-grid button")).toHaveCount(
    1,
  );
  await page
    .getByRole("button", { name: "Back to Day Care", exact: true })
    .click();
  expect((await saved(page)).teamIds).toEqual(before.teamIds);
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("Expedition Collection picker searches all boxes and favorites without changing the saved party", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  const before = await saved(page);
  await nav(page)
    .getByRole("button", { name: /^Expeditions/ })
    .click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page
    .getByRole("searchbox", { name: "Find a location" })
    .fill("Route 1");
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.getByRole("button", { name: "Idle Route 1", exact: true }).click();
  await page.getByRole("button", { name: /Expedition Party/i }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search Pokémon" }).fill("Sprout");
  await page
    .getByRole("button", { name: "Favorites only", exact: true })
    .click();
  await expect(
    page.locator(".idle-storage-picker .box-grid button"),
  ).toHaveCount(1);
  await page.locator(".idle-storage-picker .box-grid button").click();
  await settle(page);
  await page.screenshot({ path: "work/idle-filter-phone.png" });
  expect((await saved(page)).teamIds).toEqual(before.teamIds);
  expect((await saved(page)).boxSlots).toEqual(before.boxSlots);
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test("New chips sit at card upper-right and clear the content at narrow, portrait and landscape widths", async ({
  page,
}) => {
  const { errors, calls } = await seed(page);
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("rivals:go", { detail: { page: "research" } }),
    ),
  );
  await expect(page.locator(".quest-card.has-new-chip").first()).toBeVisible();
  for (const [width, height] of [
    [320, 640],
    [393, 852],
    [852, 393],
  ]) {
    await page.setViewportSize({ width, height });
    for (const card of await page.locator(".quest-card.has-new-chip").all()) {
      const box = await card.boundingBox(),
        chip = await card.locator(".card-new-chip").boundingBox(),
        head = await card.locator(".quest-head").boundingBox();
      expect(
        Math.abs(box.x + box.width - chip.x - chip.width - 12),
      ).toBeLessThan(3);
      expect(Math.abs(chip.y - box.y - 10)).toBeLessThan(3);
      expect(chip.y + chip.height).toBeLessThanOrEqual(head.y);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await settle(page);
    await page.screenshot({ path: `work/new-chips-${width}.png` });
  }
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
test('Oak and location New chips clear their card content',async({page})=>{
 const {errors,calls}=await seed(page);
 await page.evaluate(()=>{const key='rivals.guest.v1',d=JSON.parse(localStorage.getItem(key));d.player.trainer.xp=5000000;d.player.pokedex.caught=Array.from({length:150},(_,i)=>i+1);d.player.oak={projects:{},bonuses:{},trades:{}};localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('rivals.projectsSeen','[]')});
 await page.reload();await expect(nav(page)).toBeVisible();await expect(page.locator('.opening-animation')).toHaveCount(0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('rivals:go',{detail:{page:'research-points'}})));
 const card=page.locator('.lab-next.has-new-chip');await expect(card).toBeVisible();await settle(page);
 const b=await card.boundingBox(),badge=await card.locator('.card-new-chip').boundingBox(),head=await card.locator('.lab-next-head').boundingBox();
 expect(Math.abs(badge.y-b.y-10)).toBeLessThan(3);expect(badge.y+badge.height).toBeLessThanOrEqual(head.y);
 await page.screenshot({path:'work/new-chip-oak.png'});
 await nav(page).getByRole('button',{name:/^Expeditions/}).click();await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();
 const location=page.locator('.kanto-location.has-new-chip').first();await expect(location).toBeVisible();await settle(page);
 const lb=await location.boundingBox(),chip=await location.locator('.card-new-chip').boundingBox();
 expect(Math.abs(chip.y-lb.y-10)).toBeLessThan(3);expect(Math.abs(lb.x+lb.width-chip.x-chip.width-12)).toBeLessThan(3);
 await page.screenshot({path:'work/new-chip-location.png'});
 expect(errors).toEqual([]);expect(calls).toEqual([]);
});
