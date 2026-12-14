import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { gameDay } from "../shared/reset-clock.js";

async function open(page, { motion = "refreshed", simulated = false } = {}) {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const p = save.player;
  Object.assign(p, {
    money: 5000, ultra: 5, simulated, simRegionLock: simulated,
    currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-2"],
    daycare: { pairs: [{ a: "qa-0", b: "qa-1", eggs: [], mode: "training", last: Date.now() }] },
    tower: { bp: 30, best: 7, daily: { day: gameDay(), bp: 120 }, factory: { best: 4 }, hall: { best: 0 } },
    oak: { projects: { ultra: 1000, orchard: 1500, supplies: 600 }, bonuses: { ultra: true }, trades: {} },
    pokedex: { seen: Object.keys(catalog.pokemon), caught: Object.keys(catalog.pokemon) },
  });
  p.trainerBattles.rival.done = [];
  if (p.eggs) p.eggs.receivedCount = 0;
  Object.assign(p.party[0], { species: "Snorlax", gender: "M", moveIds: ["bellydrum"], learnedMoveIds: [] });
  Object.assign(p.party[1], { species: "Azumarill", gender: "F", moveIds: ["tackle"], learnedMoveIds: [] });
  await page.route("**/api/**", r => r.abort());
  await page.emulateMedia({ reducedMotion: motion === "reduced" ? "reduce" : "no-preference" });
  const key = simulated ? SIMULATED_KEY : GUEST_KEY;
  await page.addInitScript(({ key, save, motion, simulated }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    Object.assign(localStorage, {
      "rivals.mode": simulated ? "simulated" : "guest",
      "rivals.whats-changed.v1": "999.9.9", "rivals.menuPreview.v1": "1",
      "rivals.update-channel.v1": "beta", "rivals.beta-access.v1": "fixture",
      "rivals.refreshed-motion.v1": motion === "classic" ? "0" : "1",
      "rivals.motion": "full",
      "rivals.tipsSeen.v1": JSON.stringify(["eggs", "daycare", "pokemon", "research", "quests", "journal", "items", "tower"]),
    });
  }, { key, save, motion, simulated });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).waitFor();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  return () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, key);
}
const click = (root, name) => root.getByRole("button", { name, exact: typeof name === "string" }).click();
const nav = page => page.getByRole("navigation", { name: "Main navigation" });

for (const motion of ["classic", "refreshed", "reduced"]) test(`Bag receipt and saved quantity: ${motion}`, async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const read = await open(page, { motion });
  await click(nav(page), "Items");
  const row = page.locator('.items-bag [data-item-id="ultra"]');
  await click(row, /^Ultra Ball/);
  await click(row, /Buy \/ Sell Ultra Ball/);
  const shop = page.getByRole("dialog", { name: "Ultra Ball" });
  await click(shop, /Increase Ultra Ball/);
  // Measure layout, not transforms from the dialog's entrance.
  const position = button => [button.offsetTop, button.offsetHeight, button.closest("dialog").offsetHeight];
  const before = await shop.getByRole("button", { name: /^Buy 2 now/ }).evaluate(position);
  await click(shop, /^Buy 2 now/);
  await expect(shop.locator(".bag-trade-header")).toContainText("×7 owned");
  await expect(shop.locator(".trade-receipt")).toHaveCount(motion === "classic" ? 0 : 1);
  await expect(shop.locator(".receipt-transfer")).toHaveCount(0);
  if (motion !== "classic") {
    await expect(shop.locator(".bag-buy-stamp")).toHaveText("2 added");
    await expect(shop.locator(".bag-buy-stamp")).toHaveCSS("animation-name", motion === "refreshed" ? "bag-confirm-stamp" : "none");
  }
  const after = await shop.getByRole("button", { name: /^Buy 1 now/ }).evaluate(position);
  expect(after).toEqual(before);
  await page.screenshot({ path: info.outputPath("bag.png") });
  // An immediate repeat remains possible without waiting out the previous receipt.
  await click(shop, /^Buy 1 now/);
  await click(shop, "Close Buy / Sell");
  await expect(row.locator(".compact-item-meta")).toHaveText("×8");
  const flight = page.locator(".bag-count-flight");
  if (motion === "refreshed") {
    await expect(flight).toHaveAttribute("data-travel", "true");
    await expect(flight).toHaveText("+3");
    await expect(flight).toHaveCSS("animation-name", "bag-purchase-arc");
    await expect(flight.locator("img")).toHaveCount(1);
    await expect(flight).toHaveCSS("pointer-events", "none");
  } else await expect(flight).toHaveCount(0);
  await page.reload();
  await expect.poll(read).toMatchObject({ ultra: 8, money: 2300 });
  await expect(page.locator(".trade-receipt")).toHaveCount(0);
});

test("a rejected purchase has no receipt; a successful Mart retry uses the confirmed count", async ({ page }, info) => {
  const read = await open(page);
  await click(nav(page), "Items");
  const row = page.locator('.items-bag [data-item-id="ultra"]');
  await click(row, /^Ultra Ball/);
  await click(row, /Buy \/ Sell Ultra Ball/);
  const shop = page.getByRole("dialog", { name: "Ultra Ball" });
  // Stale UI: emulate an intervening spend in the authoritative guest save.
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key));
    save.player.money = 500;
    localStorage.setItem(key, JSON.stringify(save));
  }, GUEST_KEY);
  await click(shop, /^Buy 1 now/);
  await expect(shop.getByRole("alert")).toBeVisible();
  await expect(shop.locator(".trade-receipt, .receipt-transfer")).toHaveCount(0);
  await click(shop, "Close Buy / Sell");
  await page.getByRole("tab", { name: /^Pokémart/ }).click();
  const mart = page.locator('.mart-menu-preview [data-item-id="basic"]');
  await click(mart, "Select Poké Ball");
  await click(mart, "Increase Poké Ball quantity");
  await click(mart, /^Buy 2 now/);
  await expect(mart.locator(".trade-receipt")).toContainText("+2");
  await expect.poll(read).toMatchObject({ ultra: 5, money: 100, balls: 12 });
  await page.screenshot({ path: info.outputPath("mart.png") });
});

test("Day Care shows a Tutor receipt only after saving, without equipping", async ({ page }, info) => {
  const read = await open(page);
  await click(nav(page), /^Pokémon/);
  await click(page, /^Eggs/);
  await click(page, /^Day Care/);
  await click(page, "Review training");
  await expect(page.locator(".daycare-saved")).toHaveCount(0);
  await click(page, "Save training");
  await expect(page.locator(".daycare-saved")).toContainText("Belly Drum saved for Azumarill");
  await expect(page.locator(".daycare-transfer-token")).toHaveAttribute("data-to", "b");
  expect((await read()).party[1]).toMatchObject({ moveIds: ["tackle"], daycareMoveIds: ["bellydrum"] });
  await page.screenshot({ path: info.outputPath("daycare.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".daycare-transfer-token")).toBeHidden();
  await expect(page.locator(".daycare-saved")).toBeVisible();
});

test("confirmed BP goes to the wallet immediately and never consumes the battle limit", async ({ page }, info) => {
  const read = await open(page, { simulated: true });
  await click(nav(page), /^Battles/);
  await click(page, /Explore the Frontier/);
  await click(page, /Goals & achievements/i);
  await click(page, "Claim 15 BP");
  await expect(page.getByLabel("45 Battle Points")).toBeVisible();
  await expect(page.locator(".receipt-transfer")).toHaveText("+15 BP");
  await expect(page.locator(".receipt-frontier")).toHaveCSS("animation-name", "frontier-reward-lift");
  await expect(page.locator(".frontier-count-up")).toHaveAttribute("data-counting", "true");
  await expect(page.locator(".frontier-reward-glint")).toHaveCSS("animation-name", "riv-bp-glint");
  await expect(page.locator(".frontier-count-up")).toHaveText("45 BP");
  expect((await read()).tower).toMatchObject({ bp: 45, daily: { bp: 120 } });
  await page.screenshot({ path: info.outputPath("claim.png") });
  await click(page, "Back to Battle Frontier");
  await expect(page.locator(".receipt-transfer")).toHaveCount(0);
});

for (const motion of ["classic", "refreshed", "reduced"]) test(`Builds forward push and back: ${motion}`, async ({ page }) => {
  await page.addInitScript(() => {
    window.pushes = [];
    const original = document.startViewTransition?.bind(document);
    if (!original) return;
    document.startViewTransition = (...args) => {
      if (document.documentElement.dataset.pushTransition === "refreshed") window.pushes.push("forward");
      return original(...args);
    };
  });
  await open(page, { motion });
  await click(nav(page), /^Battles/);
  await page.getByRole("button", { name: /^Builds,/ }).first().click();
  await expect(page.getByRole("heading", { name: "Builds", exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.pushes)).toEqual(motion === "refreshed" ? ["forward"] : []);
  await click(page, /Back to Battles/i);
  await expect(page.getByRole("heading", { name: "Battles", exact: true })).toBeVisible();
});

test("Reduced Motion keeps confirmed Frontier BP readable without a flight or glint", async ({ page }) => {
  const read = await open(page, { motion: "reduced", simulated: true });
  await click(nav(page), /^Battles/);
  await click(page, /Explore the Frontier/);
  await click(page, /Goals & achievements/i);
  await click(page, "Claim 15 BP");
  await expect(page.getByLabel("45 Battle Points")).toContainText("45 BP");
  await expect(page.locator(".frontier-goals-notice")).toContainText("Claimed 15 BP");
  await expect(page.locator(".receipt-frontier, .frontier-reward-glint")).toHaveCount(0);
  expect((await read()).tower).toMatchObject({ bp: 45, daily: { bp: 120 } });
});
