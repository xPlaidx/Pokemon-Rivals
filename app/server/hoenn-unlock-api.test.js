import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("account Hoenn unlock and trainer pictures enforce progression and grant one authoritative level-5 partner", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-hoenn-unlock-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.once("error", reject);
    child.stdout.on("data", d => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); }
    });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  token = (await call("auth", { name: "HoennQA", email: "hoenn@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  assert.equal((await call("region/open", { region: "hoenn", starter: "Mudkip" })).status, 400);
  assert.equal((await call("avatar", { id: "may" })).status, 400);
  {
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("HoennQA").data);
    p.trainerBattles = { rival: { done: ["champion"] } };
    p.regionsOpen = ["johto"]; p.regionChampions = ["johto"];
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "HoennQA"); db.close();
  }
  assert.equal((await call("avatar", { id: "brendan" })).status, 400);
  assert.equal((await call("region/open", { region: "hoenn", starter: "Charmander" })).status, 400);
  const before = (await call("me")).data;
  const opened = await call("region/open", { region: "hoenn", starter: "Mudkip", level: 99, shiny: true });
  assert.equal(opened.status, 200);
  const mon = opened.data.party.find(c => c.species === "Mudkip");
  assert.equal(mon.level, 5); assert.equal(mon.shiny, false); assert.equal(mon.region, "hoenn");
  assert.equal(opened.data.currentRegion, "hoenn");
  assert.equal(opened.data.tickets, before.tickets); assert.equal(opened.data.balls, before.balls);
  assert.equal((await call("avatar", { id: "may" })).status, 204);
  assert.equal((await call("avatar", { id: "brendan" })).status, 204);
  assert.equal((await call("region/open", { region: "hoenn", starter: "Torchic" })).status, 400);
  const after = (await call("me")).data;
  assert.equal(after.regionStarters.hoenn, "Mudkip");
  assert.equal(after.party.filter(c => c.species === "Mudkip").length, 1);
});
