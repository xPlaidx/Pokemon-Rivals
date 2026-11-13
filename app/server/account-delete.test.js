import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("deleting an account removes it completely and frees the email and trainer name", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-delete-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    child.kill();
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const password = "testing-password-123";
  const doomed = { name: "Doomed", email: "Doomed@Example.Test", password, register: true };
  const made = await call("auth", doomed);
  assert.equal(made.status, 200);
  const token = made.data.token;
  assert.equal((await call("me", undefined, token)).data.rivalPending, true, "a new trainer must still name their rival");
  assert.equal((await call("account/delete", { password: "wrong-password-1" }, token)).status, 403);
  assert.equal((await call("me", undefined, token)).status, 200, "a wrong password deletes nothing");
  assert.equal((await call("account/delete", { password }, token)).status, 204);
  assert.equal((await call("me", undefined, token)).status, 401, "the old session is gone");
  assert.equal((await call("auth", { email: "doomed@example.test", password, register: false })).status, 401);
  const again = await call("auth", doomed);
  assert.equal(again.status, 200, "the same email and name can sign up again");
  const fresh = (await call("me", undefined, again.data.token)).data;
  assert.equal(fresh.starterPending, true, "and it is a brand-new trainer");
  assert.equal(fresh.party.length, 1);
});
