import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("trainers can pick the same name: later ones get a #number, and each stays unique", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-names-"));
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
  const signUp = async (name, email) => {
    const r = await call("auth", { name, email, password, register: true });
    assert.equal(r.status, 200);
    return r.data.token;
  };
  const first = await signUp("Twin", "twin1@example.test");
  const second = await signUp("twin", "twin2@example.test"); // same name, any capitals
  const third = await signUp("Twin", "twin3@example.test");
  const names = [];
  for (const token of [first, second, third]) names.push((await call("me", undefined, token)).data.name);
  assert.equal(names[0], "Twin", "the first trainer keeps the plain name");
  assert.match(names[1], /^twin#\d{4}$/, "the next one gets a #number");
  assert.match(names[2], /^Twin#\d{4}$/);
  assert.equal(new Set(names.map((n) => n.toLowerCase())).size, 3, "all three names are unique");

  // Sign in is by email, so same-named trainers never get mixed up
  const again = await call("auth", { email: "twin2@example.test", password, register: false });
  assert.equal((await call("me", undefined, again.data.token)).data.name, names[1]);
  // The full name works too
  assert.equal((await call("auth", { name: names[2], password, register: false })).status, 200);

  // Friends are found by the full name
  assert.equal((await call("friends/request", { name: "Twin" }, second)).data.name, "Twin", "the plain name finds the first trainer");
  assert.equal((await call("friends/request", { name: names[2] }, second)).data.name, names[2], "the full name finds the right one");
  assert.equal((await call("friends/request", { name: "Twin#0000" }, second)).status, 404);
  assert.equal((await call("friends/request", { name: "bad name!" }, second)).status, 400);
  // A new trainer still cannot choose a name with a # in it
  assert.equal((await call("auth", { name: "Sneaky#1234", email: "s@example.test", password, register: true })).status, 400);
});
