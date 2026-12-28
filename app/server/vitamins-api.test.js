import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
test("the Bag vitamin route respects both EV caps and preserves stock on a rejected use", { timeout: 60000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-vitamins-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local account server startup timed out")), 15000);
    child.once("error", (e) => { clearTimeout(timer); reject(e); });
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const name = "VitaminPlayer";
  const auth = await call("auth", { name, email: "vitamins@example.test", password: "testing-password-123", register: true });
  assert.ok(auth.data.token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
  const c = p.party[0];
  c.evs = { hp: 247, atk: 252, def: 0, spa: 0, spd: 0, spe: 0 };
  p.items = { ...p.items, hpup: 2, iron: 2 };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  db.close();

  const use = (item) => call("items/candy", { id: c.id, item, quantity: 1 }, auth.data.token);
  const hp = await use("hpup");
  assert.equal(hp.status, 200, JSON.stringify(hp.data));
  assert.equal(hp.data.party[0].evs.hp, 252);
  assert.equal(hp.data.items.hpup, 1);
  assert.equal((await use("hpup")).status, 400);
  const def = await use("iron");
  assert.equal(def.status, 200);
  assert.equal(def.data.party[0].evs.def, 6);
  assert.equal((await use("iron")).status, 400);
  const saved = (await call("me", undefined, auth.data.token)).data;
  assert.equal(saved.items.hpup, 1);
  assert.equal(saved.items.iron, 1);
  assert.equal(Object.values(saved.party[0].evs).reduce((a,b) => a+b, 0), 510);
});
