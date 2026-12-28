import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const chime = "battle/se_shiny_entry.wav";
const cases = [
  { name: "shiny WebAudio", shiny: true, backend: "web", enabled: true },
  { name: "shiny iOS bridge", shiny: true, backend: "native", enabled: true },
  { name: "muted shiny", shiny: true, backend: "native", enabled: false },
  { name: "ordinary wild", shiny: false, backend: "native", enabled: true },
];
for (const { name, shiny, backend, enabled } of cases) {
  test(`${name}: the chime only plays after the shiny is on the field`, async ({ page }) => {
    const save = JSON.parse(setup().store.getItem(GUEST_KEY));
    Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [],
      encounter: null, huntTarget: null, huntChain: null, name: "Chime QA" });
    save.player.trainerBattles.rival.done = [];
    for (const mon of save.player.party) mon.shiny = false;
    await page.clock.setFixedTime(new Date("2026-12-04T15:00:00Z"));
    await page.emulateMedia({ reducedMotion: backend === "web" ? "no-preference" : "reduce" });
    await page.route("**/api/**", route => route.abort());
    await page.addInitScript(({ save, key, shiny, backend, enabled }) => {
      localStorage.setItem(key, JSON.stringify(save));
      Object.assign(localStorage, {
        "rivals.mode": "guest",
        "rivals.battleAudio": enabled ? "on" : "off",
        "rivals.whats-changed.v1": "999.9.9",
        "rivals.tipsSeen.v1": JSON.stringify(["items","journal","research","pokemon","quests","explore","battle","battle-shortcut"]),
      });
      // Deterministic local encounter; the rest uses the real app/battle engine.
      crypto.getRandomValues = array => { array.fill(shiny ? 0 : 511); return array; };
      window.shinyCue = [];
      const snapshot = e => {
        const canvas = document.querySelector(".battle-canvas");
        return { ...e, revealed: canvas?.dataset.entryOpponent, sparkled: canvas?.dataset.shinySparkle };
      };
      if (backend === "native") {
        Object.defineProperty(window, "webkit", { value: { messageHandlers: {
          rivalsAudio: { postMessage: async call => {
            if (call.action === "play") window.shinyCue.push(snapshot(call));
            return { ok: true, duration: 0.47 };
          } },
        } } });
      } else window.addEventListener("rivals:audio", e => window.shinyCue.push(snapshot(e.detail)));
    }, { save, key: GUEST_KEY, shiny, backend, enabled });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
    await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
    await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
    const canvas = page.locator(".battle-canvas");
    await expect(page.locator(".move-grid button").first()).toBeEnabled({ timeout: 20000 });
    const sounds = () => page.evaluate(path => window.shinyCue.filter(e => e.path === path), chime);
    if (shiny) await expect(canvas).toHaveAttribute("data-shiny-sparkle", "true");
    if (shiny && enabled) {
      await expect.poll(async () => (await sounds()).length).toBe(1);
      const [sound] = await sounds();
      // The renderer may clear its transient entry attribute as controls mount.
      expect(sound.revealed).not.toBe("pending");
      expect(sound.sparkled).toBe("true");
    } else expect(await sounds()).toEqual([]);
  });
}
