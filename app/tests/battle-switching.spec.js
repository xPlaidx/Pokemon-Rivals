import { test, expect } from "@playwright/test";
import { Battle } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
function fixture(trapped = false) {
  const { store, client } = setup();
  let d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, {
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
  });
  d.player.trainerBattles.rival.done = [];
  d.player.party.forEach((c) => {
    c.level = 50;
    c.xp = 0;
  });
  store.setItem(GUEST_KEY, JSON.stringify(d));
  client.api("expedition", { region: "forest" });
  d = JSON.parse(store.getItem(GUEST_KEY));
  if (trapped) {
    const b = Battle.fromJSON(d.battle.state);
    b.p1.active[0].addVolatile(
      "trapped",
      b.p2.active[0],
      b.dex.moves.get("meanlook"),
    );
    b.p1.active[0].trapped = true;
    b.makeRequest("move");
    d.battle.state = b.toJSON();
    b.destroy();
  }
  return d;
}
async function enter(page, d) {
  await page.addInitScript((d) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "1.1.2");
    localStorage.setItem(
      "rivals.game-preferences.v1",
      JSON.stringify({ textSpeed: "instant", battleSpeed: "fast" }),
    );
    localStorage.setItem(
      "rivals.tipsSeen.v1",
      JSON.stringify([
        "idle",
        "gym",
        "trainers",
        "research",
        "quests",
        "journal",
        "pokemon",
        "oak-lab",
      ]),
    );
    window.battleMessages = [];
    window.addEventListener("rivals:battle-message", (e) =>
      window.battleMessages.push(e.detail),
    );
  }, d);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const got = page.getByRole("button", { name: "Got it", exact: true });
  if (await got.isVisible()) await got.click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /^Battles/ })
    .click();
}
const active = (page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("rivals.guest.v1")).battle.state.sides[0]
        .pokemon[0].set.rivalsId,
  );
test("party taps switch repeatedly to the selected request slot, including the sixth member", async ({
  page,
}) => {
  await enter(page, fixture());
  for (const slot of [6, 2, 4]) {
    await page
      .locator(".battle-tabs")
      .getByRole("button", { name: "Pokémon", exact: true })
      .click();
    const rows = page.locator(".switch-row");
    await expect(rows).toHaveCount(6);
    const name = (await rows.nth(slot - 1).innerText()).split("\n")[0];
    const id = await page.evaluate(
      (slot) =>
        JSON.parse(localStorage.getItem("rivals.guest.v1")).battle.state
          .sides[0].pokemon[slot - 1].set.rivalsId,
      slot,
    );
    await expect(rows.nth(slot - 1)).toBeEnabled();
    await rows.nth(slot - 1).click();
    await expect.poll(() => active(page)).toBe(id);
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await page.screenshot({ path: "work/battle-switching/success.png" });
});
test("rejected trapped switch keeps its explanation visible and a subsequent move remains usable", async ({
  page,
}) => {
  await enter(page, fixture(true));
  const before = await active(page);
  await page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Pokémon", exact: true })
    .click();
  await expect(page.locator(".switch-row").nth(1)).toBeEnabled();
  await page.locator(".switch-row").nth(1).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("trapped and can’t switch out");
  expect(await active(page)).toBe(before);
  expect(await page.evaluate(() => window.battleMessages.at(-1))).toContain(
    "trapped",
  );
  await page.setViewportSize({ width: 320, height: 740 });
  await alert.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "work/battle-switching/trapped-320.png" });
  await page.setViewportSize({ width: 852, height: 393 });
  await alert.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "work/battle-switching/trapped-852.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .locator(".battle-tabs")
    .getByRole("button", { name: "Fight", exact: true })
    .click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator(".battle-move").first()).toBeEnabled();
  await page.locator(".battle-move").first().click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const b = JSON.parse(localStorage.getItem("rivals.guest.v1")).battle;
        return b?.state.ended || b?.state.turn > 1;
      }),
    )
    .toBeTruthy();
});
