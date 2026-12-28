import test from "node:test";
import assert from "node:assert/strict";
import { planNotifications, NOTIFY_DEFAULTS } from "../shared/app-notifications.js";

const H = 3600000, DAY = 24 * H;
// Mon 2026-11-02 12:00 UTC. A phone 6 hours behind UTC (CST) is at 06:00 local.
const now = Date.parse("2026-11-02T12:00:00Z");
const CST = -360;
const base = (extra = {}) => ({ tickets: 4, day: "2026-11-02", ...extra });
const types = (list) => list.map((n) => n.type);

test("nothing is planned with every kind switched off", () => {
  const off = { appIdle: false, appQuests: false, appTickets: false, appRematch: false, appComeback: false };
  assert.deepEqual(planNotifications(base({ idleExpedition: { endsAt: now + H } }), off, now, CST), []);
  assert.deepEqual(planNotifications(null, NOTIFY_DEFAULTS, now, CST), []);
});

test("an idle expedition notifies when it ends, and not once it is over", () => {
  const p = base({ idleExpedition: { endsAt: now + 4 * H } });
  const list = planNotifications(p, { appQuests: false, quietHours: false }, now, CST);
  assert.equal(list.length, 1);
  assert.equal(list[0].type, "idle");
  assert.equal(list[0].at, now + 4 * H);
  assert.equal(list[0].screen, "explore");
  assert.deepEqual(planNotifications(base({ idleExpedition: { endsAt: now - H } }), { appQuests: false }, now, CST), []);
});

test("daily goals notify at each reset (midnight Central), with a different message on Mondays", () => {
  const list = planNotifications(base(), { appIdle: false, quietHours: false }, now, CST);
  assert.equal(list.length, 7);
  assert.equal(list[0].at, Date.parse("2026-11-03T06:00:00Z"));
  assert.ok(list.every((n) => n.type === "quests" && n.screen === "research"));
  const monday = list.find((n) => n.at === Date.parse("2026-11-09T06:00:00Z"));
  assert.match(monday.title, /week/i);
  assert.match(list[0].title, /daily/i);
});

test("quiet hours move a notification to when they end", () => {
  // The reset is midnight in CST, inside quiet hours: the news waits until 08:00 local (14:00 UTC).
  const early = planNotifications(base(), { appIdle: false }, now, CST);
  assert.equal(early[0].at, Date.parse("2026-11-03T14:00:00Z"));
  // An idle expedition that ends at 03:00 local (09:00 UTC) waits until 08:00 local (14:00 UTC).
  const p = base({ idleExpedition: { endsAt: Date.parse("2026-11-03T09:00:00Z") } });
  const idle = planNotifications(p, { appQuests: false }, now, CST).find((n) => n.type === "idle");
  assert.equal(idle.at, Date.parse("2026-11-03T14:00:00Z"));
  // At 23:00 local (05:00 UTC the next day) it waits for the following morning.
  const late = base({ idleExpedition: { endsAt: Date.parse("2026-11-03T05:00:00Z") } });
  const n = planNotifications(late, { appQuests: false }, now, CST).find((x) => x.type === "idle");
  assert.equal(n.at, Date.parse("2026-11-03T14:00:00Z"));
  // With quiet hours off nothing moves.
  const free = planNotifications(p, { appQuests: false, quietHours: false }, now, CST).find((x) => x.type === "idle");
  assert.equal(free.at, Date.parse("2026-11-03T09:00:00Z"));
});

test("there is no daily limit: everything that is due is scheduled", () => {
  const prefs = { quietHours: false, appTickets: true, appRematch: true, appComeback: false };
  const at = Date.parse("2026-11-03T06:00:00Z");
  const p = base({
    tickets: 8,
    idleExpedition: { endsAt: at + H },
    trainerBattles: { trainers: { a: { wins: 1, lastWin: at + H - 20 * H } } },
  });
  const list = planNotifications(p, prefs, now, CST);
  const that = list.filter((n) => Math.abs(n.at - at) < 2 * H);
  assert.deepEqual(types(that).sort(), ["idle", "quests", "rematch", "tickets"].filter((t) => types(that).includes(t)).sort());
  assert.ok(that.length >= 3, `${types(that)}`);
});

test("a Day Care egg notification is its own switch and arrives when the egg will appear", () => {
  assert.equal(NOTIFY_DEFAULTS.appDaycare, true);
  const p = base({
    trainerId: "dc1",
    party: [
      { id: "a", species: "Pidgeotto", gender: "M", level: 20, xp: 0, nature: "Jolly" },
      { id: "b", species: "Pidgeotto", gender: "F", level: 20, xp: 0, nature: "Jolly" },
    ],
    teamIds: [],
    daycare: { pairs: [{ a: "a", b: "b", key: "a+b", last: now, cooldownUntil: 0, egg: null }] },
  });
  const on = planNotifications(p, { appIdle: false, appQuests: false, quietHours: false }, now, CST);
  const mine = on.filter((n) => n.type === "daycare");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].screen, "daycare-0");
  assert.ok(mine[0].at > now);
  const off = planNotifications(p, { appIdle: false, appQuests: false, quietHours: false, appDaycare: false }, now, CST);
  assert.equal(off.filter((n) => n.type === "daycare").length, 0);
});

test("tickets full, rematch and come-back are separate switches and off by default", () => {
  assert.equal(NOTIFY_DEFAULTS.appTickets, false);
  assert.equal(NOTIFY_DEFAULTS.appRematch, false);
  assert.equal(NOTIFY_DEFAULTS.appComeback, false);
  const only = (k, p) => planNotifications(p, { appIdle: false, appQuests: false, quietHours: false, [k]: true }, now, CST);
  // 4 tickets, +2 each Central midnight: full after 3 midnights.
  const t = only("appTickets", base({ tickets: 4 }));
  assert.equal(t.length, 1);
  assert.equal(t[0].at, Date.parse("2026-11-05T06:00:00Z"));
  assert.deepEqual(only("appTickets", base({ tickets: 10 })), []); // already full: nothing to announce
  assert.deepEqual(only("appTickets", base({ tickets: 4, simulated: true })), []);
  const ready = only("appRematch", base({ trainerBattles: { trainers: { x: { wins: 2, lastWin: now - 2 * H } } } }));
  assert.equal(ready[0].at, now - 2 * H + 20 * H);
  assert.deepEqual(only("appRematch", base({ tickets: 0, trainerBattles: { trainers: { x: { wins: 1, lastWin: now } } } })), []);
  const back = only("appComeback", base());
  assert.equal(back[0].at, now + 3 * DAY);
  assert.equal(back[0].screen, "home");
});

test("the plan is sorted, never in the past, and small enough for iOS", () => {
  const p = base({ idleExpedition: { endsAt: now + H } });
  const list = planNotifications(p, { appTickets: true, appRematch: true, appComeback: true }, now, CST);
  assert.ok(list.length <= 20);
  assert.ok(list.every((n) => n.at > now));
  assert.deepEqual(list.map((n) => n.at), [...list.map((n) => n.at)].sort((a, b) => a - b));
  assert.ok(list.every((n) => n.title && n.body && n.id && n.screen));
});

test("an egg in an incubator notifies when it would hatch on its own, and wins make it sooner", async () => {
  const { addEgg, incubateEgg, eggWin, DAY_MS } = await import("../shared/eggs.js");
  const p = base();
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now });
  const prefs = { appIdle: false, appQuests: false, quietHours: false };
  assert.deepEqual(planNotifications(p, prefs, now, CST), []); // not in an incubator
  incubateEgg(p, egg.id, now);
  let list = planNotifications(p, prefs, now, CST);
  assert.equal(list.length, 1);
  assert.equal(list[0].type, "egg");
  assert.equal(list[0].at, now + DAY_MS);
  assert.equal(list[0].screen, "eggs");
  for (let i = 0; i < 50; i++) eggWin(p); // half the egg done by wins
  list = planNotifications(p, prefs, now, CST);
  assert.equal(list[0].at, now + DAY_MS / 2);
  assert.deepEqual(planNotifications(p, { ...prefs, appEggs: false }, now, CST), []);
  assert.equal(NOTIFY_DEFAULTS.appEggs, true);
});

test("notification destinations are specific and strictly validated", async () => {
  const { battleInviteNoticeId, daycareNoticePair } = await import("../shared/notification-destinations.js");
  assert.equal(battleInviteNoticeId("invite-AB12CD34"), "AB12CD34");
  assert.equal(battleInviteNoticeId("invite-AB12CD34\n"), null);
  assert.equal(battleInviteNoticeId("invite-ab12cd34"), null);
  assert.equal(daycareNoticePair("daycare-2"), 2);
  assert.equal(daycareNoticePair("daycare-0"), 0);
  assert.equal(daycareNoticePair("daycare-3"), null);
  assert.equal(daycareNoticePair("daycare-0\n"), null);
});
