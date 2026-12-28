import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const viewport of [{ width: 375, height: 667 }, { width: 844, height: 390 }]) {
  test(`trainer rewards, breakdown and return share one scroll at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date("2026-11-11T16:00:00Z"));
    const { store, client } = setup();
    const save = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-0"] });
    save.player.trainerBattles.rival.done = [];
    Object.assign(save.player.party[0], { species: "Wartortle", level: 100, xp: 0,
      moveIds: ["bite"], learnedMoveIds: ["bite"], abilitySlot: 0 });
    store.setItem(GUEST_KEY, JSON.stringify(save));
    client.api("trainer/battle", { id: "bug-catcher-greg" });
    await page.addInitScript(({ key, data }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, data);
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ battleSpeed: 3, textSpeed: "instant", muteByDefault: true, singleResultCard: true }));
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "trainers", "gym", "idle", "quests", "journal", "research", "oak-lab"]));
    }, { key: GUEST_KEY, data: store.getItem(GUEST_KEY) });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
    const flow = page.getByRole("region", { name: "Battle progression" });
    const move = page.getByRole("button", { name: /^Bite PP/ });
    for (let turn = 0; turn < 5; turn++) {
      await expect(flow.or(move)).toBeVisible({ timeout: 15000 });
      if (await flow.isVisible()) break;
      await move.click();
      // Wait for the turn to settle; the next click must not race the same turn.
      await expect.poll(async () => await flow.isVisible() || await page.evaluate(
        prior => (JSON.parse(localStorage.getItem("rivals.guest.v1")).battle?.state?.turn ?? 100) > prior, turn + 1,
      )).toBe(true);
    }
    const summary = flow.getByRole("heading", { name: "Battle rewards" });
    const breakdown = flow.getByRole("button", { name: /Battle Breakdown/ });
    const back = flow.getByRole("button", { name: "Return to Expeditions" });
    await expect(summary).toBeVisible();
    await expect(breakdown).toHaveAttribute("aria-expanded", "false");
    const panel = page.locator(".battle-controls");
    const scrollInfo = () => flow.evaluate(el => {
      const panel = el.closest(".battle-controls");
      const children = Array.from(el.children).map(node => node.getBoundingClientRect());
      const nested = Array.from(el.querySelectorAll("*")).filter(node =>
        /auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 2);
      return {
        correctOrder: children.every((rect, i) => !i || rect.top >= children[i - 1].bottom - 1),
        nested: nested.length,
        position: getComputedStyle(el.lastElementChild).position,
        scrollTop: panel.scrollTop,
        scrollRoom: panel.scrollHeight - panel.clientHeight,
      };
    });
    expect(await scrollInfo()).toMatchObject({ correctOrder: true, nested: 0, position: "static" });
    await breakdown.click();
    await expect(breakdown).toHaveAttribute("aria-expanded", "true");
    await expect(flow.getByText("MVP", { exact: true })).toBeVisible();
    expect(await scrollInfo()).toMatchObject({ correctOrder: true, nested: 0, position: "static" });
    expect((await scrollInfo()).scrollRoom).toBeGreaterThan(0);
    await panel.evaluate(el => { el.scrollTop = 0; });
    const yBefore = (await summary.boundingBox()).y;
    await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
    expect((await scrollInfo()).scrollTop).toBeGreaterThan(0);
    expect((await summary.boundingBox()).y).toBeLessThan(yBefore);
    await expect(back).toBeInViewport();
    const capture = process.env.RIVALS_REVIEW_CAPTURE;
    if (capture) {
      await mkdir(capture, { recursive:true });
      await page.screenshot({ path:join(capture, `Battle-Rewards-${viewport.width}.png`), animations:"disabled", scale:"css" });
    }
    await back.click();
    await expect(flow).toHaveCount(0);
    await expect(page.locator(".app")).not.toHaveClass(/page-battle/);
  });
}
