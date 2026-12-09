import { test, expect } from "@playwright/test";
import { Battle, PRNG } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";

function confusedEncounter() {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", master: 1, balls: 10 });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("expedition", { region: "route-1", method: "land" });
  const saved = JSON.parse(store.getItem(GUEST_KEY));
  const wild = saved.player.encounter;
  wild.shiny = false;
  saved.player.huntTarget = wild.species;
  saved.player.huntChain = { species: wild.species, count: 74 };
  const original = crypto.getRandomValues;
  try {
    crypto.getRandomValues = (values) => values.fill(99999);
    // Select a deterministic battle seed in which the missed ball is followed by confusion self-KO.
    for (let seed = 1; seed <= 50; seed++) {
      const battle = Battle.fromJSON(saved.battle.state);
      const foe = battle.p2.active[0];
      foe.hp = 1;
      foe.addVolatile("confusion");
      foe.volatiles.confusion.time = 4;
      battle.prng = new PRNG([seed, 2, 3, 4]);
      const fixture = JSON.stringify({ ...saved, battle: { ...saved.battle, state: battle.toJSON() } });
      battle.destroy();
      store.setItem(GUEST_KEY, fixture);
      const result = createGuestClient(store).api("catch", { ball: "basic" });
      if (result.battle?.ended && result.battle.events.some((event) => event.kind === "faint") && result.battle.events.some((event) => /hurt itself in its confusion/i.test(event.residualText || ""))) {
        expect(result.caught).toBeNull();
        expect(result.player.encounter).toBeNull();
        return JSON.parse(fixture);
      }
    }
    throw Error("Could not seed a confusion self-KO");
  } finally {
    crypto.getRandomValues = original;
  }
}

for (const success of [false, true]) {
  test(success ? "a real catch advances the hunt before confusion can act" : "a missed ball and confusion self-KO never show a catch", async ({ page }) => {
    const data = confusedEncounter();
    const wild = data.player.encounter;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(({ data, key, success }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.huntMode", "on");
      localStorage.setItem("rivals.huntIntroSeen", "1");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ catchShortcut: success ? "master" : "basic" }));
      window.crypto.getRandomValues = (values) => values.fill(99999);
    }, { data, key: GUEST_KEY, success });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
    await expect(page.getByLabel("Shiny chain 74", { exact: true })).toBeVisible();
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready");
    const phases = await page.locator(".battle-canvas").evaluateHandle(el => {
      const seen = [];
      new MutationObserver(records => {
        seen.push(...records.map(r => r.oldValue), el.dataset.capturePhase);
      }).observe(el, { attributes: true, attributeFilter: ["data-capture-phase"], attributeOldValue: true });
      return seen;
    });
    await page.getByRole("button", success ? { name: /^Master Ball, / } : { name: /^(Catch · Throw )?Poké Ball/ }).first().click();
    await expect.poll(() => phases.jsonValue()).toContain(success ? "caught" : "breakout");
    if (!success) expect(await phases.jsonValue()).not.toContain("caught");
    const player = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
    expect(player.party.some(mon => mon.id === wild.id)).toBe(success);
    expect(player.huntChain?.count || 0).toBe(success ? 75 : 0);
  });
}
