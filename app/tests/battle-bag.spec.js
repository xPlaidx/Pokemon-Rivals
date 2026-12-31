import { expect, test } from "@playwright/test";
import { Battle } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { createGuestClient, GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

function fixture(doubles = false) {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, {
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
    simRegionLock: doubles,
    simulated: doubles,
    finiteSupplies: true,
    balls: 8,
    great: 4,
    ultra: 2,
    master: 1,
    teamIds: p.teamIds.slice(0, doubles ? 4 : 2),
    items: {
      potion: 2,
      ether: 2,
      xattack: 1,
      netball: 3,
      waterstone: 2,
      rarecandy: 4,
      leftovers: 2,
    },
  });
  p.trainerBattles.rival.done = [];
  for (const mon of p.party) {
    mon.level = 40;
    mon.xp = 0;
  }
  if(doubles) p.party.slice(1).forEach(mon=>mon.heldItem=null);
  const key = doubles ? SIMULATED_KEY : GUEST_KEY;
  store.setItem(key, JSON.stringify(data));
  if (doubles)
    createGuestClient(store, { simulated: true }).api("simulated/friend", {
      rival: "maya",
      style: "doubles",
    });
  else client.api("expedition", { region: "forest" });
  const started = JSON.parse(store.getItem(key));
  const engine = Battle.fromJSON(started.battle.state);
  engine.p1.pokemon[1].hp -= 25;
  engine.makeRequest("move");
  started.battle.state = engine.toJSON();
  engine.destroy();
  return { save: started, key, doubles };
}
async function enter(page, doubles = false) {
  await page.route("**/api/**", (route) => route.abort());
  await page.addInitScript(({ save, key, doubles }) => {
    localStorage.setItem("rivals.mode", doubles ? "simulated" : "guest");
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem(
      "rivals.game-preferences.v1",
      JSON.stringify({ textSpeed: "instant", battleSpeed: "fast" }),
    );
    localStorage.setItem(
      "rivals.tipsSeen.v1",
      JSON.stringify([
        "pokemon",
        "journal",
        "research",
        "idle",
        "expeditions",
        "oak-lab",
        "friends",
      ]),
    );
  }, fixture(doubles));
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /^Battles/ })
    .click();
  const tabs = page.locator(".battle-tabs");
  await tabs.getByRole("button", { name: "Bag", exact: true }).click();
  return {
    bag: page.getByRole("region", { name: "Battle Bag" }),
    read: () =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)),
        doubles ? SIMULATED_KEY : GUEST_KEY,
      ),
    tabs,
  };
}
function row(bag, item) {
  return bag.locator(`.compact-item-entry[data-item-id="${item}"]`);
}

test("wild Battle Bag collapses and remembers each pocket; opening a ball doesn’t throw it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const { bag, tabs, read } = await enter(page);
  const balls = bag.getByRole("button", { name: "Poké Balls", exact: true });
  await expect(balls).toHaveAttribute("aria-expanded", "true");
  await balls.click();
  await expect(balls).toHaveAttribute("aria-expanded", "false");
  await expect(row(bag, "netball")).toBeHidden();
  await expect(row(bag, "potion")).toBeVisible();
  await tabs.getByRole("button", { name: "Fight", exact: true }).click();
  await tabs.getByRole("button", { name: "Bag", exact: true }).click();
  await expect(balls).toHaveAttribute("aria-expanded", "false");
  await expect(bag.getByRole("searchbox")).toHaveCount(0);
  for (const absent of ["waterstone", "rarecandy", "leftovers"])
    await expect(row(bag, absent)).toHaveCount(0);
  await balls.click();
  const master = row(bag, "master");
  await master.getByRole("button", { name: /^Master Ball/ }).click();
  await expect(
    master.getByRole("button", { name: "Throw Master Ball" }),
  ).toBeVisible();
  expect((await read()).player.master).toBe(1);
  await page.setViewportSize({ width: 852, height: 393 });
  await expect(
    master.getByRole("button", { name: "Throw Master Ball" }),
  ).toBeVisible();
  expect(await bag.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  );
  await master.getByRole("button", { name: "Throw Master Ball" }).click();
  await expect.poll(async () => (await read()).player.master).toBe(0);
});

test("Potion targets show only the battle party and don't spend an item until chosen", async ({
  page,
}) => {
  const { bag, read } = await enter(page);
  const potion = row(bag, "potion");
  await potion.getByRole("button", { name: /^Potion/ }).click();
  await potion.getByRole("button", { name: "Use Potion", exact: true }).click();
  const picker = page.locator(".battle-item-recipients");
  await expect(picker.getByRole("button", { name: /Mewtwo/ })).toBeDisabled();
  await expect(picker.getByRole("button", { name: /Dragonite/ })).toBeEnabled();
  await expect(
    picker.getByRole("button", { name: /Tyranitar|Lugia/ }),
  ).toHaveCount(0);
  expect((await read()).player.items.potion).toBe(2);
  await picker.getByRole("button", { name: "Back to Bag" }).click();
  await potion.getByRole("button", { name: /^Potion/ }).click();
  await potion.getByRole("button", { name: "Use Potion", exact: true }).click();
  await picker.getByRole("button", { name: /Dragonite/ }).click();
  await expect.poll(async () => (await read()).player.items.potion).toBe(1);
});

test("Doubles has no catch items and hides the last X Attack once queued", async ({
  page,
}) => {
  const { bag, tabs, read } = await enter(page, true);
  await expect(
    bag.getByRole("button", { name: "Poké Balls", exact: true }),
  ).toHaveCount(0);
  await expect(row(bag, "netball")).toHaveCount(0);
  const item = row(bag, "xattack");
  await item.getByRole("button", { name: /^X Attack/ }).click();
  await item.getByRole("button", { name: "Use X Attack", exact: true }).click();
  const picker = page.locator(".battle-item-recipients");
  await expect(
    picker.getByRole("button", { name: /Tyranitar/ }),
  ).toBeDisabled();
  await expect(
    picker.getByRole("button", { name: /Ho-Oh|Zapdos/ }),
  ).toHaveCount(0);
  await picker.getByRole("button", { name: /Mewtwo/ }).click();
  expect((await read()).player.items.xattack).toBe(1);
  await tabs.getByRole("button", { name: "Bag", exact: true }).click();
  await expect(item).toHaveCount(0);
  await expect(row(bag, "potion")).toBeVisible();
});
