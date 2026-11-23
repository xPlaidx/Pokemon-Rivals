import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { gunzipSync, brotliDecompressSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("online collection and move responses negotiate compression without changing game state", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-compression-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TEST_REGISTRATION: "1", RIVALS_TRUSTED_PROXY_IPS: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.once("error", reject);
    child.once("exit", code => { clearTimeout(timer); reject(Error(`Server exited ${code}`)); });
    child.stdout.on("data", data => {
      const m = String(data).match(/127\.0\.0\.1:(\d+)/);
      if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); }
    });
  });
  let token;
  const call = (path, body, encoding = "gzip") => new Promise((resolve, reject) => {
    const req = request(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Accept-Encoding": encoding, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    }, res => {
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => {
        try {
          const raw = Buffer.concat(chunks);
          const codec = res.headers["content-encoding"];
          const decoded = codec === "gzip" ? gunzipSync(raw) : codec === "br" ? brotliDecompressSync(raw) : raw;
          resolve({ status: res.statusCode, headers: res.headers, bytes: raw.length, data: JSON.parse(decoded) });
        } catch (error) { reject(error); }
      });
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
  const auth = await call("auth", { name: "Transport", email: "transport@example.test", password: "testing-password-123", register: true });
  assert.equal(auth.status, 200);
  assert.equal(auth.headers["content-encoding"], undefined, "auth tokens stay outside compression");
  token = auth.data.token;
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("Transport").data);
  p.rivalPending = false;
  p.party = Array.from({ length: 100 }, (_, i) => ({ ...structuredClone(p.party[0]), id: `mon-${i}` }));
  p.teamIds = p.party.slice(0, 6).map(c => c.id);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), p.name);
  db.close();
  const plain = await call("me", undefined, "identity");
  const gzip = await call("me");
  const br = await call("me", undefined, "br");
  assert.equal(plain.headers["content-encoding"], undefined);
  assert.equal(gzip.headers["content-encoding"], "gzip");
  assert.equal(br.headers["content-encoding"], "br");
  assert.match(gzip.headers.vary, /Accept-Encoding/i);
  assert.equal(gzip.headers["cache-control"], "no-store");
  // Separate requests have different observation times, but identical state.
  const state = data => JSON.parse(JSON.stringify(data, (key, value) => key === "asOf" ? 0 : value));
  assert.deepEqual(state(gzip.data), state(plain.data));
  assert.deepEqual(state(br.data), state(plain.data));
  assert.ok(gzip.bytes < plain.bytes * 0.3, `${gzip.bytes} compressed vs ${plain.bytes} plain bytes`);
  const start = await call("battle", {});
  assert.equal(start.status, 200);
  const move = await call("move", { choice: "move 1" });
  assert.equal(move.status, 200);
  assert.equal(move.headers["content-encoding"], "gzip");
  assert.equal(move.data.player.party.length, 100);
  assert.ok(move.data.battle.turn > start.data.turn);
  assert.ok(move.data.battle.events.some(event => event.kind === "move"));
  assert.equal(move.data.player.name, "Transport");
  assert.ok(move.bytes < plain.bytes * 0.3);
  token = "invalid";
  const denied = await call("me");
  assert.equal(denied.status, 401);
  assert.equal(denied.data.party, undefined);
  console.log(`100-mon collection: ${plain.bytes} bytes identity, ${gzip.bytes} gzip, ${br.bytes} brotli; move ${move.bytes} gzip bytes`);
});
