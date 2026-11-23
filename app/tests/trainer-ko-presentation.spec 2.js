import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync, writeFileSync } from "node:fs";
for (const speed of [1, 3]) test(`trainer one-hit KOs drain the outgoing HUD before replacement at ${speed}x`, async ({ page }) => {
  page.setDefaultTimeout(20000);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], teamIds: ["qa-0"] });
  save.player.trainerBattles.rival.done = [];
  Object.assign(save.player.party[0], { species: "Wartortle", level: 100, xp: 0, moveIds: ["bite"], learnedMoveIds: ["bite"], abilitySlot: 0 });
  store.setItem(GUEST_KEY, JSON.stringify(save));
  client.api("trainer/battle", { id: "bug-catcher-greg" });
  const d = JSON.parse(store.getItem(GUEST_KEY));
  await page.addInitScript(({ d, speed }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.2.0");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ battleSpeed: speed, textSpeed: "instant", muteByDefault: true }));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "trainers", "gym", "idle", "quests", "journal", "research", "oak-lab"]));
  }, { d, speed });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  const move = page.getByRole("button", { name: /^Bite PP/ });
  await expect(move).toBeEnabled();
  mkdirSync("work/trainer-ko", { recursive: true });
  for (let turn = 0; turn < 2; turn++) {
    const old = await page.locator(".hp-panel.enemy").getAttribute("data-species");
    await page.evaluate(() => {
      window.koFrames = [];
      window.koSampling = true;
      const sample = () => {
        const h = document.querySelector(".hp-panel.enemy");
        const text = document.querySelector(".battle-message [role=status]")?.textContent || "";
        window.koFrames.push({ time: performance.now(), species: h?.dataset.species, hp: Number(h?.dataset.hp), text });
        if (window.koSampling) requestAnimationFrame(sample);
      };
      sample();
    });
    await move.click();
    await expect.poll(async () => page.locator(".hp-panel.enemy").getAttribute("data-species")).not.toBe(old);
    await expect(move).toBeEnabled();
    const frames = await page.evaluate(() => { window.koSampling = false; return window.koFrames; });
    writeFileSync(`work/trainer-ko/${speed}x-turn${turn}.json`, JSON.stringify({ old, frames }, null, 2));
    expect(frames.some(f => f.species === old && f.hp > 0 && f.hp < 100 && /used/.test(f.text))).toBe(true);
    const faint = frames.find(f => f.text.includes("fainted!"));
    expect(faint?.species).toBe(old);
    expect(faint.hp).toBeLessThanOrEqual(1);
    const switched = frames.findIndex(f => f.species !== old);
    expect(switched).toBeGreaterThan(frames.findIndex(f => f.text.includes("fainted!")));
    await page.screenshot({ path: `work/trainer-ko/${speed}x-turn${turn}.png` });
  }
});
