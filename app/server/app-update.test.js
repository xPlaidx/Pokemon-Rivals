import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanUpdate, isNewerBuild } from "../shared/app-update.js";

test("update data is cleaned and bad data is rejected", () => {
  const ok = cleanUpdate({ build: 115, version: "0.1.09", displayVersion: "Beta 0.1.09", notes: ["A", " ", 5, "B"], url: "https://example.test/install" });
  assert.deepEqual(ok, { build: 115, version: "0.1.09", displayVersion: "Beta 0.1.09", notes: ["A", "B"], url: "https://example.test/install" });
  assert.equal(cleanUpdate({ build: 115, version: "0.1.09", url: "http://example.test/x" }), null, "https only");
  assert.equal(cleanUpdate({ build: 115, version: "0.1.09", url: "javascript:alert(1)" }), null);
  assert.equal(cleanUpdate({ build: "x", version: "1", url: "https://a.test" }), null);
  assert.equal(cleanUpdate({ build: 1.5, version: "1", url: "https://a.test" }), null);
  assert.equal(cleanUpdate({ build: 5, version: "", url: "https://a.test" }), null);
  assert.equal(cleanUpdate(null), null);
  assert.equal(cleanUpdate({ build: 5, version: "1", url: "https://a.test", notes: "nope" }).notes.length, 0);
  assert.equal(cleanUpdate({ build: 5, version: "1", url: "https://a.test" }).displayVersion, "1");
});

test("newer builds win even when the display version is the same", () => {
  const u = { build: 115 };
  assert.equal(isNewerBuild(u, 114), true);
  assert.equal(isNewerBuild(u, 115), false);
  assert.equal(isNewerBuild(u, 116), false);
  assert.equal(isNewerBuild(u, 0), false, "an unknown installed build never prompts");
  assert.equal(isNewerBuild(null, 114), false);
});

test("the server publishes app-update.json without any sign-in, and 404s when there is none", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-update-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "" },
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
        resolve(`http://127.0.0.1:${m[1]}`);
      }
    });
  });
  assert.equal((await fetch(`${base}/app-update/ios.json`)).status, 404);
  await writeFile(join(dir, "app-update.json"), JSON.stringify({ build: 200, version: "0.2.00", notes: ["Hello"], url: "https://example.test/install" }));
  const r = await fetch(`${base}/app-update/ios.json`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { build: 200, version: "0.2.00", displayVersion: "0.2.00", notes: ["Hello"], url: "https://example.test/install" });
  await writeFile(join(dir, "app-update.json"), "not json");
  assert.equal((await fetch(`${base}/app-update/ios.json`)).status, 404, "bad file never breaks the server");
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
