import assert from "node:assert/strict";
import { test } from "node:test";
import { registerPush, unregisterPush } from "../src/push.js";

const token = "a".repeat(64);
const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture(t, reply = async () => token) {
  const window = new EventTarget(), document = new EventTarget();
  document.hidden = false;
  window.webkit = { messageHandlers: { rivalsNotifications: {
    postMessage: request => request.action === "registerPush" ? reply() : Promise.resolve(),
  } } };
  let stop;
  const register = (...args) => (stop = registerPush(...args));
  globalThis.window = window;
  globalThis.document = document;
  t.after(async () => {
    stop?.();
    await unregisterPush(async () => {});
    delete globalThis.window;
    delete globalThis.document;
  });
  return { window, document, register };
}

test("an opted-in phone recovers from a transient push registration failure once", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { window, document, register } = fixture(t);
  const registrations = [];
  register(async (path, body) => {
    assert.equal(path, "push/register");
    registrations.push(body);
    if (registrations.length === 1) throw Error("temporarily offline");
  }, { friends: true, updates: false, gifts: false });
  await settle();
  assert.equal(registrations.length, 1);
  t.mock.timers.tick(2500);
  await settle();
  assert.deepEqual(registrations, Array(2).fill({ token, friends: true, updates: false, gifts: false }));
  window.dispatchEvent(new CustomEvent("rivals:push-token", { detail: { token } }));
  window.dispatchEvent(new Event("online"));
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  assert.equal(registrations.length, 2, "success is not polled or repeated");
});

test("after the bounded retry, returning to the foreground or reconnecting can recover push", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { window, document, register } = fixture(t);
  let registrations = 0, connected = false;
  const stop = register(async () => {
    registrations++;
    if (!connected) throw Error("network unavailable");
  });
  await settle();
  t.mock.timers.tick(2500);
  await settle();
  t.mock.timers.tick(60_000);
  await settle();
  assert.equal(registrations, 2, "retries stop rather than polling");
  document.hidden = true;
  window.dispatchEvent(new Event("online"));
  await settle();
  assert.equal(registrations, 2, "nothing retries in the background");
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  assert.equal(registrations, 3);
  connected = true;
  window.dispatchEvent(new Event("online"));
  await settle();
  assert.equal(registrations, 4);
  stop();
  window.dispatchEvent(new Event("online"));
  await settle();
  assert.equal(registrations, 4);
});

test("a late native token never registers after the player opts out", async (t) => {
  let respond;
  const { window, document, register } = fixture(t, () => new Promise(resolve => { respond = resolve; }));
  let registrations = 0;
  const stop = register(async () => { registrations++; });
  stop();
  respond(token);
  window.dispatchEvent(new CustomEvent("rivals:push-token", { detail: { token } }));
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  assert.equal(registrations, 0);
});
