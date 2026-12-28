import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";
import { GUEST_KEY } from "../src/guest.js";

const nav = page => page.getByRole("navigation", { name: "Main navigation" });
const battles = page => nav(page).getByRole("button", { name: /^Battles/ });
const token = page => page.evaluate(() => localStorage.getItem("rivals.token"));
const retry = page => page.getByRole("button", { name: "Retry battles" });

async function startup(page, rooms, { unauthorized = false, solo = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const state = solo ? client.api("expedition", { region: "route-1", method: "land" }) : save;
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "room-test");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research", "friends"]));
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const calls = { rooms: 0, friends: 0 };
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "rooms") return rooms(route, ++calls.rooms);
    if (path === "me" && unauthorized) return route.fulfill({ status: 401, json: { error: "Expired" } });
    if (path === "friends") calls.friends++;
    const replies = {
      auth: { token: "new-room-test" }, me: state.player, battle: state.battle ?? null, "battle-rooms": [],
      friends: { friends: [{ name: "QA Friend", online: true }], incoming: [], outgoing: [] },
      alerts: { requests: [], outgoing: [], friends: [], challenges: [] },
    };
    await route.fulfill({ json: Object.hasOwn(replies, path) ? replies[path] : [] });
  });
  await page.goto("/");
  return calls;
}

for (const status of [503, 401, 200]) {
  test(`room listing ${status === 200 ? "malformed" : status} preserves Home and friends; retry recovers`, async ({ page }) => {
    let available = false;
    const calls = await startup(page, route => route.fulfill(available ? { json: [] } :
      { status, json: { error: "Room list unavailable" } }));
    await expect(page.locator(".screen-home")).toBeVisible();
    await battles(page).click();
    await expect(page.getByRole("button", { name: "Message QA Friend" })).toBeEnabled();
    await expect(retry(page)).toBeVisible();
    expect(await token(page)).toBe("room-test");
    const previous = calls.rooms;
    available = true;
    await retry(page).click();
    await expect(page.getByRole("region", { name: "Active battles" })).toHaveCount(0);
    expect(calls.rooms).toBeGreaterThan(previous);
    await expect(nav(page)).toBeVisible();
  });
}

test("a stalled room read does not delay Home or friends and is shared across tab changes", async ({ page }) => {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  try {
    const calls = await startup(page, async route => {
      await gate;
      await route.fulfill({ json: [] });
    });
    await expect(page.locator(".screen-home")).toBeVisible();
    await battles(page).click();
    await expect(page.getByRole("button", { name: "Message QA Friend" })).toBeEnabled();
    await expect(page.getByText("Checking active battles and invites…")).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => calls.friends).toBeGreaterThan(1);
    expect(calls.rooms).toBe(1);
    resume();
    await expect(page.getByRole("region", { name: "Active battles" })).toHaveCount(0);
    expect(await token(page)).toBe("room-test");
  } finally { resume(); }
});

test("authoritative /me 401 still expires the session", async ({ page }) => {
  const calls = await startup(page, route => route.fulfill({ json: [] }), { unauthorized: true });
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(await token(page)).toBeNull();
  expect(calls.rooms).toBe(0);
});

test("a room outage cannot block a restored solo encounter", async ({ page }) => {
  await startup(page, route => route.fulfill({ status: 503, json: {} }), { solo: true });
  await battles(page).click();
  await expect(page.locator(".move-grid button:not(:disabled)").first()).toBeVisible({ timeout: 10000 });
  expect(await token(page)).toBe("room-test");
});

test("retry restores an existing active room after the first read failed", async ({ page }) => {
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn));
    const { id } = await fixture.ok("battle-rooms", { format: "singles" }, 0, 201);
    await fixture.ok(`battle-rooms/${id}/join`, { seat: 1 }, 1);
    for (const index of [0, 1]) {
      const team = [0, 1, 2].map(j => `${fixture.names[index]}-${j}`);
      await fixture.ok(`battle-rooms/${id}/ready`, { team, source: "collection" }, index);
    }
    const active = await fixture.ok("rooms", undefined, 0);
    let available = false;
    await startup(page, route => route.fulfill(available ? { json: active } : { status: 503, json: {} }));
    await battles(page).click();
    await expect(retry(page)).toBeVisible();
    available = true;
    await retry(page).click();
    await expect(page.locator(".battle-layout")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("heading", { name: "Battles", exact: true })).toHaveCount(0);
  } finally { for (const close of cleanup.reverse()) await close(); }
});

test("a late 401 from a previous room check does not end a replacement session", async ({ page }) => {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  try {
    const calls = await startup(page, async route => {
      if (route.request().headers().authorization === "Bearer room-test") {
        await gate;
        return route.fulfill({ status: 401, json: { error: "Old session expired" } });
      }
      return route.fulfill({ json: [] });
    });
    await battles(page).click();
    await expect(page.getByText("Checking active battles and invites…")).toBeVisible();
    await page.locator(".battles-heading-actions").getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Log out", exact: true }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator('input[name="email"]').fill("fixture@example.test");
    await page.locator('input[name="password"]').fill("test-fixture-only");
    await page.getByRole("button", { name: "Continue adventure" }).click();
    await expect(page.locator(".screen-home")).toBeVisible();
    await expect.poll(() => calls.rooms).toBeGreaterThan(1);
    const stale = page.waitForResponse(r => new URL(r.url()).pathname === "/api/rooms" && r.status() === 401);
    resume();
    await (await stale).finished();
    await battles(page).click();
    await expect(page.getByRole("button", { name: "Message QA Friend" })).toBeEnabled();
    expect(await token(page)).toBe("new-room-test");
  } finally { resume(); }
});

test("a room timeout offers retry and keeps the same signed-in trainer", async ({ page }) => {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  try {
    await startup(page, async route => {
      await gate;
      await route.fulfill({ json: [] }).catch(() => {}); // The browser aborted this request.
    });
    await battles(page).click();
    await expect(page.getByRole("button", { name: "Message QA Friend" })).toBeEnabled();
    await expect(retry(page)).toBeVisible({ timeout: 9000 });
    expect(await token(page)).toBe("room-test");
  } finally { resume(); }
});

test.beforeEach(async({page})=>{
 await page.addLocatorHandler(page.getByRole('dialog',{name:'Delibird Special Delivery'}),d=>d.getByRole('button',{name:'Later'}).click())
 await page.addLocatorHandler(page.locator('dialog.world-event-announcement[open]'),d=>d.getByText('Got it',{exact:true}).click())
})
