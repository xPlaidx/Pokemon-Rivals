import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { addEgg, DAY_MS } from "../shared/eggs.js";

test("account Special Egg awards and discovery acknowledgements persist with authoritative species", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-special-eggs-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env,
    NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir,
    RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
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
  token = (await call("auth", { name: "SpecialEggQA", email: "special-egg@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("SpecialEggQA").data);
  const at = Date.now(); const egg = addEgg(p, { species: "Pidgey", tier: "common", now: at - 2 * DAY_MS });
  egg.since = at - 2 * DAY_MS; p.eggs.specialHatchProgress = 19; // one short of the longest wait
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "SpecialEggQA"); db.close();
  const first = await call("me"); assert.equal(first.status, 200);
  const special = first.data.eggs.list.find(e => e.special); assert.ok(special);
  const reload = await call("me"); assert.equal(reload.data.eggs.list.filter(e => e.special).length, 1);
  assert.equal(reload.data.eggs.specialDiscoveries[0].eggId, special.id);
  assert.equal((await call("eggs/sell", { id: special.id })).status, 400);
  const acknowledged = await call("eggs/special-seen", { eggId: special.id, species: "Mew", tier: "legendary", specialHatchProgress: 10 });
  assert.equal(acknowledged.status, 200); assert.deepEqual(acknowledged.data.eggs.specialDiscoveries, []);
  assert.equal(acknowledged.data.eggs.list.find(e => e.id === special.id).species, special.species);
  assert.equal(acknowledged.data.eggs.specialHatchProgress, 0);
  assert.deepEqual((await call("me")).data.eggs.specialDiscoveries, []);
});
