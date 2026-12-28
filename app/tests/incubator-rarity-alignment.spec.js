import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";
import { addEgg, incubateEgg } from "../shared/eggs.js";

for (const [mix, expected] of [
  [["uncommon","rare","common","legendary"],["Uncommon","Rare","Common","Legendary"]],
  [["rare","uncommon","uncommon","special"],["Rare","Uncommon","Uncommon","Special"]],
]) test("incubator rarity tags fit: "+mix.join(", "), async ({ page }) => {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [],
    eggs: { list: [], counter: 0, breed: {}, hatched: [], incubator: 2, shinyIncubator: true },
  });
  p.trainerBattles.rival.done = [];
  const now = Date.UTC(2026, 11, 17, 18);
  await page.clock.setFixedTime(now);
  for (const [slot, tier] of mix.entries()) {
    const egg = addEgg(p, { species: "Pidgey", tier: tier === "special" ? "rare" : tier, ...(tier === "special" ? {source:"special", exactSpecies:true} : {}), now });
    if (tier === "special") egg.special = true;
    incubateEgg(p, egg.id, now - 600_000, slot);
  }
  addEgg(p, { species: "Pidgey", tier: "uncommon", now });
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "simulated");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.appearance", "dark");
    localStorage.setItem("rivals.eggsIntroSeen", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","gym","trainers","research","quests","journal","idle","oak-lab","eggs"]));
    const p = data.player;
    localStorage.setItem(`rivals.egg-notice.v1:simulated:${p.trainerId || p.name}`, String(p.eggs.receivedCount || 0));
  }, { data, key: SIMULATED_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Pokémon/ }).click();
  await page.getByRole("button", { name: /^Eggs waiting:/ }).click();

  const dock = page.locator(".egg-incubator-dock");
  const slots = dock.locator(".incubator-slot");
  await expect(slots).toHaveCount(4);
  await expect(slots.locator(".rarity-pill")).toHaveText(expected);
  await expect(page.locator(".egg-square .rarity-pill").first()).toHaveText("Uncommon");

  for (const [width, height, fontSize] of [[393, 852, 100], [320, 650, 100], [375, 667, 125], [430, 932, 100], [852, 393, 100]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, fontSize);
    const metrics = await page.locator(".incubator-slot:has(.rarity-pill), .egg-square:has(.rarity-pill)").evaluateAll(nodes => nodes.map(node => {
      const pill = node.querySelector(".rarity-pill");
      const tag = pill.getBoundingClientRect();
      const art = node.querySelector(".incubator-art, .egg-art").getBoundingClientRect();
      const slot = node.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(pill);
      const text = range.getBoundingClientRect();
      return {
        label: pill.textContent,
        delta: tag.x + tag.width / 2 - art.x - art.width / 2,
        lines: range.getClientRects().length,
        inside: tag.left >= slot.left - 1 && tag.right <= slot.right + 1
          && text.left >= tag.left - 0.5 && text.right <= tag.right + 0.5,
        bounds: [slot.left, slot.right, tag.left, tag.right, text.left, text.right],
      };
    }));
    if (mix[3] === "special" && width === Number(process.env.EGG_PREVIEW_WIDTH || 320) && process.env.EGG_PREVIEW) {
      await page.screenshot({ path:process.env.EGG_PREVIEW, animations:"disabled" });
    }
    for (const { label, delta, lines, inside, bounds } of metrics) {
      expect(Math.abs(delta), `${label} alignment at ${width}px / ${fontSize}%`).toBeLessThan(1);
      expect(lines, `${label} lines at ${width}px / ${fontSize}%`).toBe(1);
      expect(inside, `${label} fits at ${width}px / ${fontSize}%: ${bounds}`).toBe(true);
    }
  }
});
