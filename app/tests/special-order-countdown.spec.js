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
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "gym", "trainers", "research", "quests", "journal", "pokemon", "oak-lab"]));
  }, JSON.stringify(data));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.route("**/api/**", route => route.abort());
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

test("Special Orders countdown ticks, refreshes on return, and rotates at Central midnight", async ({page}) => {
  await seed(page, true, 7, "2026-12-10T17:00:00Z", true);
  await shop(page);
  const card=page.getByRole("region",{name:"Special Orders"});
  const header=card.getByRole("button",{name:/Special Orders/});
  await expect(card.getByRole("timer")).toHaveCount(0);
  await header.click();
  const timer=card.getByRole("timer");
  await expect(timer).toHaveText("Resets in 13:00:00");
  await page.clock.setFixedTime(new Date("2026-12-10T17:00:01Z"));
  await expect(timer).toHaveText("Resets in 12:59:59", {timeout:3000});
  await card.screenshot({path:process.env.RIVALS_ORDERS_PREVIEW+"/Countdown.png",animations:"disabled"});
  const offers=card.getByRole("list",{name:"Daily offers"});
  const previous=await offers.innerText();
  await page.clock.setFixedTime(new Date("2026-12-11T05:59:59Z"));
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(timer).toHaveText("Resets in 00:00:01");
  await page.clock.setFixedTime(new Date("2026-12-11T06:00:00Z"));
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await expect(timer).toHaveText("Resets in 24:00:00");
  expect(await offers.innerText()).not.toBe(previous);
  await page.setViewportSize({width:320,height:568});
  const fit=await card.evaluate(el=>({w:el.clientWidth,s:el.scrollWidth}));
  expect(fit.s).toBeLessThanOrEqual(fit.w+1);
  await card.screenshot({path:process.env.RIVALS_ORDERS_PREVIEW+"/Countdown narrow.png",animations:"disabled"});
  await header.click();
  await expect(timer).toHaveCount(0);
});
test("countdown uses Central time and supports the 25-hour DST day", async ({page}) => {
  await seed(page,true,7,"2026-11-01T05:00:00Z",true);
  await shop(page);
  const card=page.getByRole("region",{name:"Special Orders"});
  await card.getByRole("button",{name:/Special Orders/}).click();
  await expect(card.getByRole("timer")).toHaveText("Resets in 25:00:00");
  await page.clock.setFixedTime(new Date("2026-11-01T06:00:00Z"));
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(card.getByRole("timer")).toHaveText("Resets in 24:00:00");
});
