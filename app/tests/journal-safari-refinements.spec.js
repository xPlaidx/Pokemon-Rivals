import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { ensureResearch, questGoals } from "../shared/research-quests.js";
import { startSafari, baseCatchFactor } from "../shared/safari.js";
import { mkdirSync } from "node:fs";
function fixture(change = () => {}, battle = false) {
  const { store, client } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-0"] });
  d.player.trainerBattles.rival.done = [];
  d.player.party.forEach(c => { c.level = 50; c.xp = 0; });
  change(d.player);
  store.setItem(GUEST_KEY, JSON.stringify(d));
  if (battle) { client.api("expedition", { region: "forest" }); return JSON.parse(store.getItem(GUEST_KEY)); }
  return d;
}
async function enter(page, d, forceCatch = false) {
  page.setDefaultTimeout(10000);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(({ d, forceCatch }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "safari", "pokemon", "quests", "journal", "gym", "trainers", "research", "oak-lab"]));
    if (forceCatch) crypto.getRandomValues = array => array.fill(0);
  }, { d, forceCatch });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  mkdirSync("work/journal-safari", { recursive: true });
}
const nav = (p, name) => p.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem("rivals.guest.v1")).player);

test("Journal segments follow actual objective counts and selected storage uses nicknames", async ({ page }) => {
  const d = fixture(p => {
    p.party[1].nickname = "Stormwing";
    ensureResearch(p);
    p.quests.daily.picks = ["catch", "defeat", "explore", "sweep"];
    p.quests.weekly.picks = ["explore", "daily", "types"];
    p.quests.daily.stats.catches = 1;
    p.quests.daily.stats.defeats = 999;
    p.quests.weekly.stats.types = ["Water"];
  });
  await enter(page, d);
  for (const [width, height] of [[320, 740], [393, 852], [852, 393]]) {
    await page.setViewportSize({ width, height });
    for (const [period, label] of [["daily", "Daily"], ["weekly", "Weekly"]]) {
      const goals = questGoals(d.player, period);
      const row = page.getByRole("button", { name: new RegExp(`^${label} quests:`) });
      await expect(row.locator(".journal-segment")).toHaveCount(goals.length);
      for (const [i, goal] of goals.entries()) {
        const width = await row.locator(".journal-segment > s").nth(i).evaluate(el => parseFloat(el.style.width));
        expect(width).toBeCloseTo(Math.min(100, 100 * goal.value / goal.target), 3);
      }
      await expect(row).toContainText(`${goals.filter(g => g.value >= g.target).length}/${goals.length}`);
    }
    await page.locator(".home-quests-link").evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.locator(".home-quests-link").screenshot({ path: `work/journal-safari/journal-${width}.png` });
  }
  await nav(page, "Pokémon").click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  await page.locator(".box-slot").filter({ has: page.getByRole("img", { name: "Dragonite", exact: true }) }).first().click();
  await expect(page.getByRole("status", { name: "Selected Pokémon" })).toContainText("Stormwing · Lv. 50");
});

test("battle chain, Hunt and audio pills have matching heights", async ({ page }) => {
  const d = fixture(p => { p.huntTarget = "Pikachu"; p.huntChain = { species: "Pikachu", count: 125 }; }, true);
  await enter(page, d);
  await nav(page, "Battles").click();
  for (const [width, height] of [[320, 740], [393, 852], [852, 393]]) {
    await page.setViewportSize({ width, height });
    const pills = page.locator(width > height ? ".battle-field-actions" : ".battle-heading-actions");
    await expect(pills.locator(".battle-chain-pill")).toBeVisible();
    const heights = await pills.locator(".battle-chain-pill, .hunt-badge, .battle-sound-toggle").evaluateAll(els => els.map(el => el.getBoundingClientRect().height));
    expect(heights).toHaveLength(3);
    expect(heights.every(h => Math.abs(h - 44) < 0.5)).toBe(true);
    await pills.screenshot({ path: `work/journal-safari/pills-${width}.png` });
  }
});

test("Safari catches open the regular popup and dismiss back to the same run", async ({ page }) => {
  const d = fixture(p => {
    startSafari(p);
    p.safari.encounter = { mon: { id: "safari-catch", species: "Venonat", level: 22, xp: 0, shiny: true, nature: "Bold", gender: "F" }, known: true, catchFactor: baseCatchFactor("Venonat"), rock: 0, bait: 0, turns: 0, area: "center", mode: "grass" };
  });
  await enter(page, d, true);
  await nav(page, "Expeditions").click();
  await page.getByRole("button", { name: /^Kanto .*destinations/ }).click();
  await page.getByRole("button", { name: "Open Safari Zone", exact: true }).click();
  await page.evaluate(() => { crypto.getRandomValues = array => array.fill(99999); });
  await page.getByRole("button", { name: /Throw (Safari )?Ball/ }).click();
  await expect(page.getByRole("dialog", { name: "Pokémon caught" })).toHaveCount(0);
  expect((await saved(page)).party.some(c => c.id === "safari-catch")).toBe(false);
  await page.evaluate(() => { crypto.getRandomValues = array => array.fill(0); });
  await page.getByRole("button", { name: /Throw (Safari )?Ball/ }).click();
  const dialog = page.getByRole("dialog", { name: "Pokémon caught" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Venonat");
  await expect(dialog).toContainText("Lv. 22");
  await expect(dialog).toContainText("Bold nature");
  await expect(dialog).not.toContainText("undefined");
  await expect(dialog.locator(".catch-stats > div").first()).toContainText(/\d+ \/ \d+/);
  expect((await saved(page)).party.filter(c => c.id === "safari-catch")).toHaveLength(1);
  await dialog.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => {}))));
  await page.screenshot({ path: "work/journal-safari/safari-caught.png" });
  await dialog.getByRole("button", { name: "Close catch summary", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((await saved(page)).safari.balls).toBe(22);
  await expect(page.getByRole("heading", { name: "Safari Zone", exact: true })).toBeVisible();
});


test("Pokemart charges 1000 for an Expedition Ticket", async ({ page }) => {
  await enter(page, fixture(p => { p.money = 1000; p.tickets = 0; }));
  await nav(page, "Items").click();
  await page.getByRole("tab", { name: "Pokémart", exact: true }).click();
  await page.getByRole("combobox", { name: "Item category" }).selectOption({ label: "All" });
  const item = page.locator('li[data-item-id="ticket"]');
  await expect(item).toContainText("1,000");
  await item.getByRole("button", { name: /^Buy Expedition Ticket,/ }).click();
  await page.getByRole("dialog", { name: /^Expedition Ticket x/ }).getByRole("button", { name: "Buy 1", exact: true }).click();
  await expect.poll(async () => (await saved(page)).tickets).toBe(1);
  expect((await saved(page)).money).toBe(0);
});
