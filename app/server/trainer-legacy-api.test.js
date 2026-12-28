import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { readPokemonLegacy } from "../shared/trainer-legacy.js";
import { addEgg, DAY_MS } from "../shared/eggs.js";

test("registered Trainer Legacy records an authoritative hatch and ignores forged legacy fields", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-trainer-legacys-"));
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
  token = (await call("auth", { name: "LegacyQA", email: "trainer-legacy@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("LegacyQA").data);

  const at = Date.now(); const egg = addEgg(p, { species: "Pidgey", tier: "common", now: at - 2 * DAY_MS });
  egg.since = at - 2 * DAY_MS;
  egg.slot = 0;
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "LegacyQA");
  db.close();
  const response = await call("eggs/steps", {steps:1,from:at-60000,to:at,trainerLegacy:{hall:[{id:"forged",region:"sinnoh"}]}});
  assert.equal(response.status,200);
  const reload = await call("me");
  assert.equal(reload.status,200);
  assert.equal(reload.data.trainerLegacy.hall.length,0);
  const hatch = reload.data.trainerLegacy.events.find(row => row.kind === "hatch");
  assert.ok(hatch);
  const species = reload.data.party.find(mon => mon.id === hatch.monId).species;
  assert.equal(species,hatch.species);
  assert.deepEqual(readPokemonLegacy(reload.data,hatch.monId).memories.map(row=>row.kind),["hatch"]);
});
