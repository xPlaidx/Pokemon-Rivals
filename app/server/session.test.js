import test from "node:test";
import assert from "node:assert/strict";

const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
};

test("the login token survives a relaunch, is tied to its server, and is cleared on logout", async () => {
  globalThis.localStorage = memory();
  globalThis.sessionStorage = memory();
  const { getToken, saveToken, clearToken, rememberTrainer, lastTrainer } = await import("../src/session.js");
  localStorage.setItem("rivals.server", "https://a.example");
  assert.equal(getToken(), "");
  saveToken("tok-123");
  assert.equal(getToken(), "tok-123", "a later launch finds it again");
  localStorage.setItem("rivals.server", "https://b.example");
  assert.equal(getToken(), "", "a different server never gets the old token");
  assert.equal(localStorage.getItem("rivals.token"), null, "and it is thrown away");
  localStorage.setItem("rivals.server", "https://a.example");
  saveToken("tok-456");
  clearToken();
  assert.equal(getToken(), "");
  rememberTrainer("TestAlice");
  assert.equal(lastTrainer(), "TestAlice");
});

test("backups never contain the login token or its server, and restoring one keeps the current sign-in", async () => {
  const storage = memory();
  storage.setItem("rivals.guest.v1", '{"player":{}}');
  storage.setItem("rivals.token", "secret");
  storage.setItem("rivals.token.server", "https://a.example");
  const { collectEntries, restoreBackup } = await import("../src/backup.js");
  const entries = collectEntries(storage);
  assert.ok(entries["rivals.guest.v1"]);
  assert.equal(entries["rivals.token"], undefined);
  assert.equal(entries["rivals.token.server"], undefined);
  restoreBackup(storage, { save: { entries: { "rivals.guest.v1": '{"player":{"x":1}}' } } });
  assert.equal(storage.getItem("rivals.token"), "secret", "restoring a save does not sign the player out");
  assert.equal(storage.getItem("rivals.guest.v1"), '{"player":{"x":1}}');
});
