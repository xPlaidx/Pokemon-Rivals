import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const result = page => page.getByRole("region", { name: "Battle Tower result" });

async function playBattle(page, { frontier = true, receipt = false, missing = false, failNext = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY)), p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: ["johto"], regionChampions: ["kanto"], teamIds: ["qa-0", "qa-1", "qa-2"] });
  p.trainerBattles.rival.done = ["champion"];
  p.tower = { bp: 29, best: 3, symbols: {}, run: { id: "streak", seed: 123, wins: 3, team: p.teamIds.map(id => ({ id })), phase: "ready" } };
  const trainer = p.name;
  store.setItem(GUEST_KEY, JSON.stringify(save));
  let openings = 0;
  let final, snapshot = null;
  const read = () => JSON.parse(store.getItem(GUEST_KEY));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "battle-result-test");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research", "friends"]));
  });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "tower/next" || path === "expedition") {
      openings++;
      if (failNext && openings === 2) return route.fulfill({ status: 503, json: { error: "Tower temporarily unavailable." } });
      const data = client.api(path, path === "expedition" ? { region: "route-1", method: "land" } : {});
      snapshot = data.battle;
      const live = read();
      for (const mon of live.battle.state.sides[1].pokemon) mon.hp = 1;
      store.setItem(GUEST_KEY, JSON.stringify(live));
      return route.fulfill({ json: data });
    }
    if (path === "move") {
      const data = client.api(path, route.request().postDataJSON());
      snapshot = data.battle;
      if (data.battle.ended) {
        if (receipt) {
          const live = read();
          live.player.idleSummary = { id: "deferred-idle-report", acknowledged: false, region: "route-2", encounters: [], party: [] };
          live.player.party[0].pendingMoves = ["recover"];
          store.setItem(GUEST_KEY, JSON.stringify(live));
          data.player.idleSummary = live.player.idleSummary;
          data.player.party[0].pendingMoves = ["recover"];
        }
        if (missing) delete data.battle.tower.result;
        final = data;
      }
      return route.fulfill({ json: data });
    }
    if (path === "me") return route.fulfill({ json: client.api("me") });
    if (path === "battle") return route.fulfill({ body: JSON.stringify(snapshot), contentType: "application/json" });
    const responses = {
      rooms: [], friends: { friends: [], incoming: [], outgoing: [] },
      alerts: { requests: [], challenges: [] },
    };
    return route.fulfill({ json: responses[path] ?? [] });
  });

  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  if (frontier) {
    await nav.getByRole("button", { name: /^Battles/ }).click({ timeout: 8000 });
    await page.getByRole("button", { name: "Explore the Frontier" }).click({ timeout: 8000 });
    await page.getByRole("button", { name: /Battle Tower.*Current streak/ }).click();
  } else {
    await nav.getByRole("button", { name: /^Expeditions/ }).click();
    await page.getByRole("button", { name: /^Kanto/ }).click();
    await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
    await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
  }
  // Use real battle turns and settlement, with weakened enemies to keep the regression focused.
  for (let i = 0; i < (frontier ? 3 : 1); i++) {
    const move = page.locator(".move-grid").getByRole("button", { name: /Psychic/ });
    await expect(move).toBeEnabled({ timeout: 15000 });
    await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === "/api/move"), move.click()]);
  }
  await expect.poll(() => final?.battle.winner).toBe(trainer);
  await expect(page.locator(".battle-message")).toContainText(/won the battle/i);
  return { final: () => final, openings: () => openings };
}

test("Tower floor 4 still offers the settled result with deferred idle receipts", async ({ page }) => {
  const state = await playBattle(page, { receipt: true });
  await expect(result(page)).toContainText("Battle 4 won!", { timeout: 3500 });
  await expect(result(page)).toContainText("Total 30 BP");
  await expect(page.getByRole("dialog", { name: "Learn a move" })).toHaveCount(0);
  expect(state.final().player.idleSummary.acknowledged).toBe(false);
  expect(state.final().player.party[0].pendingMoves).toContain("recover");
  await result(page).getByRole("button", { name: "Continue to next battle" }).click();
  await expect(page.locator(".battle-tower-progress")).toContainText("Floor 5 · 30 BP");
});

test("Tower keeps the result and lets you retry when the next battle request fails", async ({ page }) => {
  const state = await playBattle(page, { failNext: true });
  const card = result(page);
  const next = card.getByRole("button", { name: "Continue to next battle" });
  await next.click();
  await expect(card.getByRole("alert")).toContainText("Tower temporarily unavailable.");
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.locator(".battle-tower-progress")).toContainText("Floor 5 · 30 BP");
  expect(state.openings()).toBe(3);
});

test("a missing Tower receipt offers a safe return without showing an invented payout", async ({ page }) => {
  await playBattle(page, { missing: true });
  const card = result(page);
  await expect(card).toContainText("Result details are unavailable");
  await expect(card.getByTestId("frontier-reward")).toHaveCount(0);
  await card.getByRole("button", { name: "Back to the Frontier" }).click();
  await expect(page.getByRole("heading", { name: "Battle Frontier" })).toBeVisible();
});

test("ordinary battle results don’t wait for a move prompt hidden behind an idle report", async ({ page }) => {
  const state = await playBattle(page, { frontier: false, receipt: true });
  await expect(page.getByRole("region", { name: "Battle progression" })).toBeVisible({ timeout: 3500 });
  await expect(page.getByRole("dialog", { name: "Learn a move" })).toHaveCount(0);
  expect(state.final().player.party[0].pendingMoves).toContain("recover");
});

test("Battle Breakdown opens on a real Frontier result without moving the existing actions", async ({ page }) => {
  const state = await playBattle(page);
  const next = result(page).getByRole("button", { name: "Continue to next battle" });
  const card = page.getByRole("region", { name: "Battle Breakdown", exact: true });
  await expect(next).toBeEnabled();
  await expect(card.getByText("MVP", { exact: true })).toHaveCount(0);
  await card.getByRole("button", { name: /Battle Breakdown/ }).click();
  await expect(card.getByText("MVP", { exact: true })).toBeVisible();
  const captureDir = process.env.RIVALS_REVIEW_CAPTURE || process.env.RIVALS_BREAKDOWN_CAPTURE;
  if (captureDir) {
    await mkdir(captureDir, { recursive:true });
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path:join(captureDir,"Solo-Battle-Breakdown.png"), animations:"disabled", scale:"css" });
  }
  await card.getByRole("button", { name: "Mewtwo", exact: true }).click();
  const mon = card.getByRole("region", { name: "Mewtwo breakdown" });
  await expect(mon.getByText("Field turns")).toBeVisible();
  await expect(mon.getByText("Psychic", { exact: true })).toBeVisible();
  const move = state.final().battle.breakdown.teams[0].pokemon[0].moves.find(row => row.name === "Psychic");
  expect(move).toMatchObject({ uses:3, hits:3, damage:3 });
  await expect(mon.getByText("3 hits / 3 uses · 3 damage")).toBeVisible();
  await expect(next).toBeEnabled();
  await result(page).getByRole("button", { name: "Rest for now" }).click();
  await expect(card).toHaveCount(0);
});

test("ordinary wild results never show a breakdown", async ({ page }) => {
  const state = await playBattle(page, { frontier: false });
  expect(state.final().battle.breakdown).toBeUndefined();
  await expect(page.getByRole("region", { name: "Battle Breakdown", exact: true })).toHaveCount(0);
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
