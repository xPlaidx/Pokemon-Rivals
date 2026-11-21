import { test, expect } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
// Use a disposable backend and point the Vite proxy at the same API.
const api = process.env.RIVALS_SOCIAL_TEST_API;
const testDb = process.env.RIVALS_SOCIAL_TEST_DB;
test.skip(!api || !testDb, "Requires disposable social API and SQLite fixture paths");
async function call(path, body, token) {
  const r = await fetch(api + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const d = r.status === 204 ? null : await r.json();
  expect(r.ok, `${path}: ${JSON.stringify(d)}`).toBe(true);
  return d;
}
function fixture(name) {
  const p = JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  p.name = name;
  p.currentRegion = "kanto";
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = [];
  p.trainerBattles.rival.done = [];
  return p;
}
async function account(name) {
  const r = await call("auth", {
    name,
    email: `${name.toLowerCase()}@example.test`,
    password: "testing-password-123",
    register: true,
  });
  const db = new DatabaseSync(
    testDb,
  );
  const old = JSON.parse(
    db.prepare("SELECT data FROM users WHERE name=?").get(name).data,
  );
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify({ ...old, ...fixture(name), trainerId: old.trainerId }),
    name,
  );
  db.close();
  return r.token;
}
async function enter(page, token) {
  page.setDefaultTimeout(10000);
  await page.addInitScript(
    ({ token }) => {
      localStorage.removeItem("rivals.mode");
      localStorage.setItem("rivals.token", token);
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "friends",
          "trainers",
          "research",
          "quests",
          "journal",
          "gym",
          "idle",
        ]),
      );
    },
    { token },
  );
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
test("friends exchange escaped messages, retry safely, clear unread and continue chatting during a battle", async ({
  page,
}) => {
  const suffix = Date.now().toString().slice(-7),
    alice = `ChatA${suffix}`,
    bob = `ChatB${suffix}`,
    a = await account(alice),
    b = await account(bob);
  await call("friends/request", { name: bob }, a);
  await call("friends/respond", { name: alice, accept: true }, b);
  await call(
    "messages/send",
    {
      name: alice,
      text: "Ready for a battle?",
      clientId: "browser-incoming-1",
    },
    b,
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, a);
  await nav(page)
    .getByRole("button", { name: /^Battles/ })
    .click();
  const messageButton = page.getByRole("button", {
    name: `Message ${bob}`,
    exact: true,
  });
  await expect(messageButton).toContainText("(1)");
  await messageButton.click();
  const dialog = page.getByRole("dialog", { name: "Messages", exact: true });
  await expect(dialog).toContainText("Ready for a battle?");
  await expect
    .poll(
      async () => (await call("alerts", undefined, a)).messages?.length || 0,
    )
    .toBe(0);
  const text = '<img src=x onerror="window.chatXSS=1"> hello!';
  await dialog
    .getByRole("textbox", { name: "Message", exact: true })
    .fill(text);
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByText(text, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.chatXSS)).toBeUndefined();
  let first = true;
  const attempts = [];
  await page.route("**/api/messages/send?*", async (route) => {
    attempts.push(route.request().postDataJSON().clientId);
    if (first) {
      first = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await dialog
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Retry this once");
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    dialog.getByText("Retry this once", { exact: true }),
  ).toBeVisible();
  expect(attempts[0]).toBe(attempts[1]);
  expect(
    (await call(`messages?with=${bob}`, undefined, a)).messages.filter(
      (m) => m.text === "Retry this once",
    ),
  ).toHaveLength(1);
  await page.unroute("**/api/messages/send?*");
  for (const size of [
    { width: 320, height: 740 },
    { width: 852, height: 393 },
    { width: 393, height: 852 },
  ]) {
    await page.setViewportSize(size);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.screenshot({ path: "/private/tmp/rivals-friend-messages.png" });
  await dialog
    .getByRole("button", { name: "Close messages", exact: true })
    .click();
  await page
    .locator(".friend-row")
    .filter({
      has: page.getByRole("button", { name: `Message ${bob}`, exact: true }),
    })
    .getByRole("button", { name: "Battle", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: `Battle ${bob}`, exact: true })
    .getByRole("button", { name: /^Battle ·/ })
    .click();
  const room = (await call("rooms", undefined, a)).find(
    (r) => r.invited === bob,
  );
  await call("rooms/join", { code: room.id }, b);
  await call(`rooms/${room.id}/accept`, {}, b);
  await expect(page.locator(".battle-stage")).toBeVisible({ timeout: 30000 });
  const before = (await call("rooms", undefined, a)).find(
    (r) => r.id === room.id,
  ).battle;
  expect(before.turn).toBeGreaterThan(0);
  await page.locator(".battle-message-button").click();
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Still playing");
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    dialog.getByText("Still playing", { exact: true }),
  ).toBeVisible();
  expect(
    (await call("rooms", undefined, a)).find((r) => r.id === room.id).battle
      .turn,
  ).toBe(before.turn);
  await dialog
    .getByRole("button", { name: "Close messages", exact: true })
    .click();
  await expect(page.locator(".battle-stage")).toBeVisible();
  expect(errors).toEqual([]);
  await call(`rooms/${room.id}/leave`, {}, a);
});
test("notification settings show one social category and one healing category", async ({
  page,
}) => {
  const p = fixture("SettingsQA");
  await page.addInitScript(
    ({ p }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(
        "rivals.guest.v1",
        JSON.stringify({ version: 1, player: p }),
      );
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
    },
    { p },
  );
  await page.goto("/");
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("button", { name: /^Trainer ID/ }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(
    page.getByText("Friend requests, battles & messages", { exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Party fully healed", { exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Friend requests & battles", { exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "/private/tmp/rivals-notification-settings.png",
  });
});

test("natural full-party recovery schedules one phone alert and announces once on foreground catch-up", async ({
  page,
}) => {
  const p = fixture("HealingQA"),
    at = Date.now();
  p.party[0].cond = { hp: 1, at: at - 30 * 60000 + 60000, pp: {} };
  await page.addInitScript(
    ({ p }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(
        "rivals.guest.v1",
        JSON.stringify({ version: 1, player: p }),
      );
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
      localStorage.setItem(
        "rivals.game-preferences.v1",
        JSON.stringify({
          appNotices: true,
          appHealing: true,
          quietHours: false,
        }),
      );
      window.healNotices = [];
      window.scheduledHealing = [];
      window.addEventListener("rivals:notice", (e) =>
        window.healNotices.push(e.detail),
      );
      Object.defineProperty(window, "webkit", {
        configurable: true,
        value: {
          messageHandlers: {
            rivalsNotifications: {
              postMessage: async (msg) => {
                if (msg?.action === "schedule")
                  window.scheduledHealing.push(msg.items);
                return msg?.action === "pending" ? "" : true;
              },
            },
          },
        },
      });
    },
    { p },
  );
  await page.goto("/");
  await expect(nav(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.scheduledHealing
            .flat()
            .filter((n) => n.id.startsWith("party-healed:")).length,
      ),
    )
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () =>
        window.healNotices.filter(
          (n) => n.title === "Your party is fully healed",
        ).length,
    ),
  ).toBe(0);
  await page.clock.setFixedTime(new Date(at + 120000));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.healNotices.filter(
            (n) => n.title === "Your party is fully healed",
          ).length,
      ),
    )
    .toBe(1);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  expect(
    await page.evaluate(
      () =>
        window.healNotices.filter(
          (n) => n.title === "Your party is fully healed",
        ).length,
    ),
  ).toBe(1);
  await page.screenshot({
    path: "/private/tmp/rivals-party-healed-notice.png",
  });
});
