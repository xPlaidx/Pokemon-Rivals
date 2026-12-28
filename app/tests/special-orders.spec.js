import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { PROJECTS } from "../shared/items.js";
import { catalog } from "../shared/game-data.js";

async function seed(page, permit, tickets = 7, date = "2026-12-14T15:00:00Z", fullStock = false) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { regionsOpen: ["johto", "hoenn", "sinnoh"], research: 11000, tickets });
  data.player.oak = { ...data.player.oak, projects: { ...data.player.oak?.projects, specialorderpermit: permit ? 10000 : 0 } };
  if (fullStock) {
    data.player.oak.projects = Object.fromEntries(PROJECTS.map(g => [g.id, g.cost]));
    data.player.oak.bonuses = Object.fromEntries(PROJECTS.map(g => [g.id, true]));
    data.player.pokedex = { seen: Object.keys(catalog.pokemon), caught: Object.keys(catalog.pokemon) };
    data.player.items = { ...data.player.items, heartscale: 2 };
  }
  await page.clock.setFixedTime(new Date(date));
  await page.addInitScript(saved => {
    if (sessionStorage.getItem("special-orders-seeded")) return;
    sessionStorage.setItem("special-orders-seeded", "1");
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", saved);
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "gym", "trainers", "research", "quests", "journal", "pokemon", "oak-lab"]));
  }, JSON.stringify(data));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
}

async function shop(page) {
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
}
const shot = async (page, name) => {
  if (process.env.RIVALS_ORDERS_PREVIEW) await page.screenshot({ path: `${process.env.RIVALS_ORDERS_PREVIEW}/${name}.png`, animations: "disabled" });
};
const storagePlayer = page => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);

test("Special Orders card fits mobile, shows the exact quote, and confirms one purchase", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, true);
  await shop(page);
  const card = page.getByRole("region", { name: "Special Orders" });
  const header = card.getByRole("button", { name: /Special Orders.*3 available/ });
  const offer = card.getByRole("button", { name: /Order 3 × Torkoal Coal/ });
  await expect(header).toHaveAttribute("aria-expanded", "false");
  await expect(offer).not.toBeVisible();
  await shot(page, "Pokemart - Collapsed");
  await header.click();
  await expect(offer).toBeEnabled();
  await expect(card.getByText("Resets in 15:00:00")).toBeVisible();
  await expect(card.getByText("1 left today", { exact: true })).toHaveCount(3);
  await expect(card.getByText("Common", { exact: true })).toHaveCount(2);
  await expect(card.getByText("Uncommon", { exact: true })).toHaveCount(1);
  await expect(card.getByText("Rare", { exact: true })).toHaveCount(0);
  const mart = page.locator(".poke-mart");
  await expect(mart.getByRole("button", { name: "Limited purchases", exact: true })).toHaveCount(0);
  for (const id of ["ticket", "centervoucher", "luckyegg", "amuletcoin", "leftovers", "choiceband", "maxelixir", "sacredash", "destinyknot"]) {
    await expect(mart.locator(`li.mart-card[data-item-id="${id}"]`)).toHaveCount(0);
  }
  await shot(page, "Pokemart - Expanded");
  await offer.click();
  const confirm = page.getByRole("dialog", { name: "Confirm special order" });
  await expect(confirm.getByText("3 × Torkoal Coal for 1 ticket")).toBeVisible();
  await shot(page, "Pokemart - Confirm");
  const before = await storagePlayer(page);
  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect((await storagePlayer(page)).tickets).toBe(before.tickets);
  await offer.click();
  await confirm.getByRole("button", { name: "Place order" }).click();
  await expect(confirm).not.toBeVisible();
  await expect(card.getByRole("button", { name: /Special Orders.*2 available/ })).toBeVisible();
  await expect(offer).toBeDisabled();
  const after = await storagePlayer(page);
  expect(after.items.torkoalcoal - (before.items.torkoalcoal || 0)).toBe(3);
  expect(after.tickets).toBe(before.tickets - 1);
  expect(after.money).toBe(before.money);
  await page.setViewportSize({ width: 320, height: 568 });
  const metrics = await card.evaluate(e => ({ client: e.clientWidth, scroll: e.scrollWidth }));
  expect(metrics.scroll).toBeLessThanOrEqual(metrics.client + 1);
  await shot(page, "Pokemart - Small phone");
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await shop(page);
  await expect(card.getByRole("button", { name: /Special Orders.*2 available/ })).toBeVisible();
  await page.getByRole("button", { name: "Sell items", exact: true }).click();
  await expect(card).toHaveCount(0);
});

test("Pokémart has no Special Orders card before the permit is funded", async ({ page }) => {
  await seed(page, false);
  await shop(page);
  await expect(page.getByRole("region", { name: "Special Orders" })).toHaveCount(0);
  await expect(page.locator(".mart-list").first()).toBeVisible();
});

test("the Lab accepts installments for the 10000 RP Special Order Permit", async ({ page }) => {
  await seed(page, false);
  await page.getByRole("button", { name: "Open research", exact: true }).click();
  const card = page.locator(".lab-project").filter({ has: page.getByRole("heading", { name: "Special Order Permit", exact: true }) });
  const controls = card.locator(".lab-contributions").getByRole("button");
  const partial = card.getByRole("button", { name: "Contribute 250 to Special Order Permit" });
  const max = card.getByRole("button", { name: "Contribute all available points to Special Order Permit" });
  const progress = card.getByRole("progressbar");
  await partial.scrollIntoViewIfNeeded();
  await expect(partial).toBeEnabled();
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  await expect(progress).toHaveAttribute("aria-valuemax", "10000");
  await expect(card.getByText(/daily bundles/)).toBeVisible();
  await expect(controls).toHaveText(["+50", "+100", "+250", "Max"]);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const rects = await Promise.all((await controls.all()).map(el => el.boundingBox()));
    const parent = await card.boundingBox();
    for (const row of rects) {
      expect(row.x).toBeGreaterThan(parent.x);
      expect(row.x + row.width).toBeLessThan(parent.x + parent.width);
      expect(row.height).toBeGreaterThanOrEqual(44);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const before = await storagePlayer(page);
  await partial.click();
  await expect(progress).toHaveAttribute("aria-valuenow", "250");
  expect((await storagePlayer(page)).research).toBe(before.research - 250);
  await card.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await shot(page, "Oaks Lab - Partial Special Order Funding");
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await shop(page);
  await expect(page.getByRole("region", { name: "Special Orders" })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Open research", exact: true }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "250");
  await max.click();
  await expect(max).toHaveCount(0);
  const completed = await storagePlayer(page);
  expect(completed.research).toBe(before.research - 10000);
  expect(completed.oak.projects.specialorderpermit).toBe(10000);
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await shop(page);
  await expect(page.getByRole("region", { name: "Special Orders" })).toBeVisible();
});

test("an open Special Orders card updates at the next Central date", async ({ page }) => {
  await seed(page, true);
  await shop(page);
  const card = page.getByRole("region", { name: "Special Orders" });
  await card.getByRole("button", { name: /Special Orders/ }).click();
  const offer = card.getByRole("button", { name: /Order 3 × Torkoal Coal/ });
  const previousMenu = await card.getByRole("list", { name: "Daily offers" }).innerText();
  await offer.click();
  await page.getByRole("button", { name: "Place order", exact: true }).click();
  await expect(card.getByRole("button", { name: /2 available/ })).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-15T06:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(card.getByRole("button", { name: /3 available/ })).toBeVisible();
  await expect(card.getByText("Resets in 24:00:00")).toBeVisible();
  const newMenu = await card.getByRole("list", { name: "Daily offers" }).innerText();
  expect(newMenu.replaceAll("1 left today", "")).not.toBe(previousMenu.replaceAll("1 left today", ""));
});

test("a formerly limited item is available as a Rare order once, not regular stock", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, true, 7, "2026-12-09T15:00:00Z", true);
  await expect(page.getByRole("button", { name: /buy more in the Poké Mart/ })).toHaveCount(0);
  const migrated = await storagePlayer(page);
  expect(migrated.items.heartscale).toBeUndefined();
  expect(migrated.money).toBe(100399);
  expect(migrated.research).toBe(12600);
  expect(migrated.oak.projects.logistics).toBeUndefined();
  await shop(page);
  const card = page.getByRole("region", { name: "Special Orders" });
  await card.getByRole("button", { name: /Special Orders/ }).click();
  const list = card.getByRole("list", { name: "Daily offers" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByText("Rare", { exact: true })).toHaveCount(1);
  await expect(list.getByText("Common", { exact: true })).toHaveCount(1);
  await expect(list.getByText("Uncommon", { exact: true })).toHaveCount(1);
  const rare = list.locator('li[data-rarity="rare"]');
  const ash = rare.getByRole("button", { name: "Order 1 × Destiny Knot, 4 tickets, Rare" });
  await expect(ash).toBeEnabled();
  await expect(page.locator('li.mart-card[data-item-id="destinyknot"]')).toHaveCount(0);
  await shot(page, "Pokemart - Rare offer");
  await ash.click();
  await page.getByRole("button", { name: "Place order", exact: true }).click();
  await expect(ash).toBeDisabled();
  const ordered = await storagePlayer(page);
  expect(ordered.tickets).toBe(migrated.tickets - 4);
  expect(ordered.items.destinyknot).toBe((migrated.items.destinyknot || 0) + 1);
  await page.setViewportSize({ width: 320, height: 568 });
  const fit = await rare.evaluate(e => ({ scroll: e.scrollWidth, width: e.clientWidth }));
  expect(fit.scroll).toBeLessThanOrEqual(fit.width + 1);
});


test("buy fifty specialty balls for two tickets from the real Pokémart", async ({ page }) => {
  await seed(page,true,7,"2026-12-09T15:00:00Z",true);
  await shop(page);
  const card = page.getByRole("region",{name:"Special Orders"});
  await card.getByRole("button",{name:/Special Orders/}).click();
  const balls = card.getByRole("button",{name:"Order 50 × Nest Ball, 2 tickets, Uncommon"});
  await expect(balls).toBeEnabled();
  await card.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await card.screenshot({path:test.info().outputPath("Balanced Special Orders.png"),animations:"disabled"});
  await balls.click();
  const confirm=page.getByRole("dialog",{name:"Confirm special order"});
  await expect(confirm.getByText("50 × Nest Ball for 2 tickets")).toBeVisible();
  await confirm.screenshot({path:test.info().outputPath("50 Balls for 2 Tickets.png"),animations:"disabled"});
  const before=await storagePlayer(page);
  await confirm.getByRole("button",{name:"Place order"}).click();
  await expect(balls).toBeDisabled();
  const after=await storagePlayer(page);
  expect(after.tickets).toBe(before.tickets-2);
  expect(after.items.nestball).toBe((before.items.nestball||0)+50);
});
