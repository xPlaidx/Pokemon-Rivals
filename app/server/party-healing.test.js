import test from "node:test";
import assert from "node:assert/strict";
import { partyRecovery, healingNotice } from "../shared/party-healing.js";
import { planNotifications } from "../shared/app-notifications.js";
const player = () => ({
  name: "HealQA",
  teamIds: ["a", "b"],
  party: ["a", "b"].map((id) => ({
    id,
    cond: { hp: 10, at: 1000 },
    condition: {
      asOf: 1000,
      hp: 10,
      maxhp: 20,
      fullInMs: id === "a" ? 5000 : 10000,
      statusMs: 0,
    },
  })),
});
const storage = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k),
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
};
test("party recovery waits for the last HP/PP/status deadline and schedules one local notification", () => {
  const p = player();
  assert.equal(partyRecovery(p, 2000).deadline, 11000);
  p.party[0].condition.statusMs = 15000;
  assert.equal(partyRecovery(p, 2000).deadline, 16000);
  const list = planNotifications(
    p,
    { appQuests: false, appIdle: false, quietHours: false },
    2000,
    0,
  );
  assert.equal(list.filter((n) => n.type === "healing").length, 1);
  assert.equal(list.find((n) => n.type === "healing").at, 16000);
  assert.equal(
    planNotifications(
      p,
      { appQuests: false, appIdle: false, appHealing: false },
      2000,
      0,
    ).length,
    0,
  );
});
test("healing notices arm only injured parties, announce once, survive reopening, and skip held or away members", () => {
  const p = player(),
    store = storage();
  assert.equal(healingNotice(p, store, 2000), false);
  assert.equal(healingNotice(p, store, 6000), false);
  assert.equal(healingNotice(p, store, 11001), true);
  assert.equal(healingNotice(p, store, 12000), false);
  assert.equal(
    healingNotice(player(), storage(), 12000),
    false,
    "no historical popup on first use",
  );
  for (const change of [
    { encounter: { id: "active-wild" } },
    { gymRun: { active: true } },
    { leagueRun: { active: true } },
    { idleExpedition: { away: ["a"] } },
    { simulated: true },
  ])
    assert.equal(partyRecovery({ ...player(), ...change }, 2000), null);
  const held = player();
  held.party[0].condition.recoveryHeld = true;
  assert.equal(partyRecovery(held, 2000), null);
});

test("fresh full-health snapshots newer than the UI clock cannot arm a false recovery alert", () => {
  const p = player();
  for (const c of p.party)
    c.condition = { asOf: 5000, hp: 20, maxhp: 20, fullInMs: 0, statusMs: 0 };
  assert.equal(partyRecovery(p, 4000).ready, true);
  assert.equal(healingNotice(p, storage(), 4000), false);
});

test("quiet hours defer the single party notification and changing party damage replaces its identity", () => {
  const now = Date.UTC(2026, 10, 20, 23, 0),
    p = player();
  for (const c of p.party) c.condition.asOf = now;
  const prefs = {
    appQuests: false,
    appIdle: false,
    quietHours: true,
    quietStart: 22,
    quietEnd: 8,
  };
  const n = planNotifications(p, prefs, now, 0).find(
    (n) => n.type === "healing",
  );
  assert.equal(n.at, Date.UTC(2026, 10, 21, 8, 0));
  const before = n.id;
  p.party[0].cond.at++;
  assert.notEqual(
    planNotifications(p, prefs, now, 0).find((n) => n.type === "healing").id,
    before,
  );
});
