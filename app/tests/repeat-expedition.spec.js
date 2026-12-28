import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { newHuntSession } from "../src/hunt-session.js";

for (const outcome of ["repeat", "collect only", "payout retry"]) {
  test(`Hunt summary: ${outcome} preserves settlement and the saved approach`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { store, client } = setup();
    const saved = JSON.parse(store.getItem(GUEST_KEY));
    const player = saved.player;
    Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], trainerId: "repeat-test", huntTarget: null, encounter: null });
    player.trainerBattles.rival.done = [];
    const areaId = "route-1", method = "land";
    store.setItem(GUEST_KEY, JSON.stringify(saved));
    const started = client.api("expedition", { region: areaId, method });
    const bank = { id: "bank-repeat", ready: true, location: { areaId, method }, amounts: { research: 10 }, items: {} };
    const session = { ...newHuntSession(player.trainerId, "Route 1"), finished: true, location: { areaId, method } };
    await page.addInitScript(({ session }) => {
      Object.assign(localStorage, { "rivals.appearance": "dark", "rivals.palette": "rivals", "rivals.token": "synthetic-token", "rivals.token.server": "", "rivals.whats-changed.v1": "999.9.9",
        "rivals.huntSession.v1:repeat-test": JSON.stringify(session) });
    }, { session });
    const writes = [];
    let failures = outcome === "payout retry" ? 1 : 0;
    await page.route("**/api/**", async route => {
      const request = route.request(), path = new URL(request.url()).pathname.slice(5);
      if (path === "hunt/finish") {
        writes.push([path, request.postDataJSON()]);
        if (failures-- > 0) return route.fulfill({ status: 503, json: { error: "Please try again." } });
        return route.fulfill({ json: player });
      }
      if (path === "expedition") {
        writes.push([path, request.postDataJSON()]);
        return route.fulfill({ json: started });
      }
      const responses = { me: { ...player, huntRewardBank: bank }, battle: null, rooms: [], friends: [] };
      return route.fulfill({ json: Object.hasOwn(responses, path) ? responses[path] : [] });
    });
    await page.goto("/");
    const summary = page.getByRole("dialog", { name: "Hunt summary" });
    await expect(summary.getByText("Same route and approach · No ticket needed")).toBeVisible();
    const repeat = summary.getByRole("button", { name: "Collect & run again" });
    const collect = summary.getByRole("button", { name: "Collect & continue" });
    await expect(repeat).toHaveClass("btn secondary");
    await expect(collect).toHaveClass("btn primary");
    if (outcome === "repeat") {
      await page.screenshot({path: "../Hunt summary updated.png"});
    }
    if (outcome === "payout retry") {
      await repeat.click();
      await expect(summary.getByRole("alert")).toContainText("still saved");
      expect(writes).toEqual([["hunt/finish", { id: bank.id }]]);
    }
    await (outcome === "collect only" ? summary.getByRole("button", { name: "Collect & continue" }) : repeat).click();
    await expect(summary).toHaveCount(0);
    const settle = ["hunt/finish", { id: bank.id }];
    const launch = ["expedition", { region: areaId, method }];
    expect(writes).toEqual(outcome === "collect only" ? [settle] : outcome === "repeat" ? [settle, launch] : [settle, settle, launch]);
  });
}
