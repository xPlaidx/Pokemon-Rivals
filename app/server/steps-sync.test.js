import test from "node:test";
import assert from "node:assert/strict";

const mem = new Map();
const calls = [];
let health = { total: 0, fail: false }, motion = 0;
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = {
  webkit: { messageHandlers: { rivalsSteps: { postMessage: async (m) => {
    if (m.action === "status") return { available: true, health: true, motion: true, authorization: "authorized" };
    if (m.action === "healthAccess") return { health: true };
    if (m.action === "health") { if (health.fail) throw Error("no"); return { steps: health.total(m.from, m.to) }; }
    if (m.action === "query") return { steps: motion };
    return null;
  } } } },
};
const steps = await import("../src/steps.js");
const api = async (path, body) => { calls.push({ path, ...body }); return { ok: true, body }; };
const at = (h, m = 0, d = 23) => new Date(2026, 10, d, h, m).getTime();
const reset = () => { mem.clear(); calls.length = 0; motion = 0; health = { total: () => 0, fail: false }; };

test("Health step totals are handed over as increases, so a wearable that syncs late is still counted", async () => {
  reset();
  let day = 0;
  health.total = (from, to) => day; // steps so far today, wherever the window starts at midnight
  await steps.enableSteps("t1", at(8)); // 0 steps so far
  assert.equal(steps.stepsEnabled(), true);
  day = 1500;
  await steps.syncSteps({ trainerId: "t1", api, now: at(10) });
  assert.deepEqual(calls.map((c) => c.steps), [1500]);
  assert.equal(calls[0].from, at(8));
  day = 1500; // nothing new
  await steps.syncSteps({ trainerId: "t1", api, now: at(11) });
  assert.equal(calls.length, 1, "nothing new, nothing sent");
  day = 4200; // a tracker synced hours of earlier steps
  await steps.syncSteps({ trainerId: "t1", api, now: at(14) });
  assert.deepEqual(calls.map((c) => c.steps), [1500, 2700]);
});
test("steps already in Health when it is turned on are not counted", async () => {
  reset();
  health.total = () => 6000;
  await steps.enableSteps("t2", at(9));
  await steps.syncSteps({ trainerId: "t2", api, now: at(10) });
  assert.equal(calls.length, 0);
});
test("when Health shows nothing the phone's own counter is used instead, never both added together", async () => {
  reset();
  health.total = () => 0;
  await steps.enableSteps("t3", at(9));
  motion = 800;
  await steps.syncSteps({ trainerId: "t3", api, now: at(10) });
  assert.deepEqual(calls.map((c) => c.steps), [800]);
  reset();
  health.total = () => 3000;
  await steps.enableSteps("t4", at(9));
  health.total = () => 3500;
  motion = 400; // the same walk, counted by the phone too
  await steps.syncSteps({ trainerId: "t4", api, now: at(10) });
  assert.deepEqual(calls.map((c) => c.steps), [500], "the larger of the two (Health 500 vs phone 400), not 900");
});
test("midnight: steps from the end of yesterday and the start of today are both counted", async () => {
  reset();
  let yesterday = 5000, today = 0;
  health.total = (from, to) => (from < at(0, 0, 24) ? yesterday : today);
  await steps.enableSteps("t5", at(21)); // yesterday so far: 5000 already seen
  yesterday = 6200; today = 700;
  await steps.syncSteps({ trainerId: "t5", api, now: at(7, 0, 24) });
  assert.deepEqual(calls.map((c) => c.steps), [1900], "1200 more yesterday + 700 today");
});
test("a failed send is retried next time instead of being lost", async () => {
  reset();
  let total = 0;
  health.total = () => total;
  await steps.enableSteps("t6", at(9));
  total = 900;
  const failing = async () => { throw Error("battle"); };
  await assert.rejects(() => steps.syncSteps({ trainerId: "t6", api: failing, now: at(10) }));
  await steps.syncSteps({ trainerId: "t6", api, now: at(10, 30) });
  assert.deepEqual(calls.map((c) => c.steps), [900]);
});
