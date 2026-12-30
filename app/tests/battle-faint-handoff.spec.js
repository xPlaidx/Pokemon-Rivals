import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { holdMs } from "../shared/battle-pacing.js";
import { GUEST_KEY } from "../src/guest.js";

async function playBattle(page, { reduced = false, prefs } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY)), p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: ["johto"], regionChampions: ["kanto"], teamIds: ["qa-0", "qa-1", "qa-2"] });
  p.trainerBattles.rival.done = ["champion"];
  p.tower = { bp: 29, best: 3, symbols: {}, run: { id: "streak", seed: 123, wins: 3, team: p.teamIds.map(id => ({ id })), phase: "ready" } };
  store.setItem(GUEST_KEY, JSON.stringify(save));
  let snapshot = null;
  const read = () => JSON.parse(store.getItem(GUEST_KEY));
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(prefs => {
    window.__rivalsTrace = [];
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify(prefs));
    localStorage.setItem("rivals.token", "battle-result-test");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research", "friends"]));
  }, prefs);
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "tower/next") {
      const data = client.api(path, {});
      snapshot = data.battle;
      const live = read();
      for (const mon of live.battle.state.sides[1].pokemon) mon.hp = 1;
      store.setItem(GUEST_KEY, JSON.stringify(live));
      return route.fulfill({ json: data });
    }
    if (path === "move") {
      const data = client.api(path, route.request().postDataJSON());
      snapshot = data.battle;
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
  await expect(page.locator(".opening-animation")).toHaveCount(0, {timeout:15000});
  const seasonal=page.locator(".world-event-announcement").getByRole("button",{name:"Got it"});
  if(await seasonal.isVisible())await seasonal.click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: /^Battles/ }).click({ timeout: 8000 });
  await page.getByRole("button", { name: "Explore the Frontier" }).click({ timeout: 8000 });
  await page.getByRole("button", { name: /Battle Tower.*Current streak/ }).click();

  const move = page.locator(".move-grid").getByRole("button", { name: /Psychic/ });
  await expect(move).toBeEnabled({ timeout: 19000 });
  await page.evaluate(() => { window.__rivalsTrace.length = 0; });
  await move.click();
  await expect.poll(() => page.evaluate(() => window.__rivalsTrace.some(e => e.kind === "entry" && e.who === "opponent")), { timeout: 22000 }).toBe(true);
  return page.evaluate(() => window.__rivalsTrace);
}

for (const [name, prefs, reduced, expected] of [
  ["normal pacing", { battleSpeed: 1, textSpeed: "normal" }, false, true],
  ["relaxed text", { battleSpeed: 1, textSpeed: "relaxed" }, false, false],
  ["reduced motion", { battleSpeed: 1, textSpeed: "normal" }, true, false],
]) {
  test(`automatic Tower send-out respects ${name}`, async ({ page }) => {
    const trace = await playBattle(page, { prefs, reduced });
    const faint = trace.find(e => e.kind === "faint" && e.who === "opponent");
    const send = trace.find(e => e.kind === "entry" && e.who === "opponent");
    const faintLine = trace.find(e => e.kind === "text" && e.text.includes("fainted!"));
    expect(faint).toBeDefined();
    expect(faintLine).toBeDefined();
    const typed = trace.find(e => e.kind === "typed" && e.text === faintLine.text);
    expect(faint.faintHandoff).toBe(expected);
    if (!reduced) {
      expect(typed).toBeDefined();
      expect(typed.t).toBeLessThan(send.t);
      const budget = holdMs(faintLine.text, prefs, false, expected);
      const elapsed = send.t - faintLine.t;
      expect(elapsed).toBeGreaterThanOrEqual(budget - 20);
      expect(elapsed).toBeLessThan(budget + 350);
      console.log(`${name}: faint line → next send-out ${elapsed} ms (budget ${budget} ms)`);
      if (expected && process.env.RIVALS_PRESENTATION_CAPTURES) {
        await expect.poll(() => page.evaluate(() => window.__rivalsTrace.some(e => e.kind === "typed" && e.text.includes("sent out")))).toBe(true);
        await page.screenshot({path:process.env.RIVALS_PRESENTATION_CAPTURES + "/Battle-Handoff.png",scale:"css"});
      }
    }
  });
}

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
