import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("registered vitamin batches clamp to the live cap and an older client can still send one dose", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-vitamin-api-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env,
    NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir,
    RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_NO_EVENTS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local account server startup timed out")), 15000);
    child.once("error", e => { clearTimeout(timer); reject(e); });
    child.once("exit", code => { clearTimeout(timer); reject(Error(`Local account server exited: ${code}`)); });
    child.stdout.on("data", d => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: await r.json() };
  };
  token = (await call("auth", { name: "LegacyQA", email: "trainer-legacy@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("LegacyQA").data);


  Object.assign(p, { starterPending: false, rivalPending: false });
  p.items = { protein: 12 };
  p.party[0].evs = { hp: 252, def: 242, atk: 1 };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "LegacyQA");
  db.close();
  assert.equal((await call("health")).data.vitaminBatch, 1);
  const id=p.party[0].id;
  const single=await call("items/candy", {id,item:"protein",quantity:1});
  assert.equal(single.status,200,JSON.stringify(single.data));
  assert.equal(single.data.party[0].evs.atk,11);
  assert.equal(single.data.items.protein,11);
  const batch=await call("items/candy", {id,item:"protein",quantity:10});
  assert.equal(batch.status,200,JSON.stringify(batch.data));
  assert.equal(batch.data.party[0].evs.atk,16);
  assert.equal(batch.data.items.protein,10);
  assert.equal((await call("items/candy", {id,item:"protein",quantity:10})).status,400);
  assert.equal((await call("me")).data.items.protein,10);
});
