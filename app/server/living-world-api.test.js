import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("registered holiday payouts require Beta opt-in and cannot pay twice", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-living-world-api-"));
  const time = Date.parse("2027-01-01T09:00:00Z");
  const boot = `import c from "node:crypto"; import {syncBuiltinESMExports} from "node:module";
    Date.now=()=>${time}; c.randomInt=(min,max)=>max===undefined?0:min; syncBuiltinESMExports();`;
  const child = spawn(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(boot), "server/index.js"], { env: { ...process.env,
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
  const call = async (path, body, beta = false) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(beta ? { "X-Rivals-Living-World": "1" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: await r.json() };
  };
  token = (await call("auth", { name: "LegacyQA", email: "trainer-legacy@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("LegacyQA").data);


  Object.assign(p, { tzOffset: 360, starterPending: false, rivalPending: false, balls: 50 });
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "LegacyQA");
  db.close();
  assert.equal((await call("health")).data.livingWorld, 2);
  let wild = await call("expedition?tz=360", { region: "route-1", method: "land" });
  assert.equal(wild.status, 200, JSON.stringify(wild.data));
  let caught = await call("catch?tz=360", { ball: "basic" });
  assert.ok(caught.data.caught);
  assert.equal(caught.data.eventRewards, undefined);
  assert.equal(caught.data.player.balls, wild.data.player.balls - 1);
  wild = await call("expedition?tz=360", { region: "route-1", method: "land" }, true);
  assert.equal(wild.status, 200, JSON.stringify(wild.data));
  caught = await call("catch?tz=360", { ball: "basic" }, true);
  assert.ok(caught.data.caught);
  assert.equal(caught.data.player.balls, wild.data.player.balls - 1);
  assert.deepEqual(caught.data.eventRewards, [{id:"first-catch", name:"First Catch", given:{money:1200}}]);
  wild = await call("expedition?tz=360", { region: "route-1", method: "land" }, true);
  assert.equal(wild.status, 200);
  caught = await call("catch?tz=360", { ball: "basic" }, true);
  assert.ok(caught.data.caught);
  assert.equal(caught.data.eventRewards, undefined);
  assert.equal(caught.data.player.balls, wild.data.player.balls - 1);
  assert.equal((await call("me")).data.livingWorldRewards["first-catch:2027"], time);
});
