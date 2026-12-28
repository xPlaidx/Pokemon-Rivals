import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setup, battleChoice } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("signed-in Castle and Arcade use server authority from setup to results", { timeout: 30_000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-frontier-expansion-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: {
    ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1",
    RIVALS_DATA_DIR: dir, RIVALS_TEST_REGISTRATION: "1", RIVALS_TRUSTED_PROXY_IPS: "",
  }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local game server did not start.")), 15_000);
    child.once("error", err => { clearTimeout(timer); reject(err); });
    child.once("exit", code => { clearTimeout(timer); reject(Error(`Local server exited (${code}).`)); });
    child.stdout.on("data", data => {
      const found = String(data).match(/127\.0\.0\.1:(\d+)/);
      if (found) { clearTimeout(timer); resolve(`http://127.0.0.1:${found[1]}/api/`); }
    });
  });
  let token;
  const call = async (path, body, status = 200) => {
    const r = await fetch(base + path, {
      method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(7000),
    });
    const data = await r.json();
    assert.equal(r.status, status, `${path}: ${data.error || ""}`);
    return data;
  };
  assert.equal((await call("health")).frontierExpansion, 1);
  const name = "FrontierExpansionQA";
  const auth = await call("auth", { name, email: "frontier-expansion@example.test", password: "test-password-12345", register: true });
  token = auth.token;
  const { store } = setup();
  const fixture = JSON.parse(store.getItem(GUEST_KEY)).player;
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
  p.trainerBattles = { rival: { done: ["champion"] } };
  p.party = fixture.party.map(m => ({ ...m, heldItem: null }));
  p.teamIds = p.party.slice(0, 3).map(m => m.id);
  p.starterPending = false;
  p.rivalPending = false;
  p.tower = { bp: 22, best: 3 };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  db.close();
  assert.equal((await call("me")).frontierExpansion, 1);
  let expected = 22;
  for (const facility of ["castle", "arcade"]) {
    const { player } = await call(`${facility}/start`, { ids: p.teamIds });
    const run = player.tower[facility].run;
    if (facility === "arcade") {
      await call("arcade/next", { lead: p.teamIds[0] }, 400);
      const stop = await call("arcade/stop", { tile: null, battle: 1, runId: run.id });
      const retry = await call("arcade/stop", { tile: (stop.player.tower.arcade.run.tile + 1) % 6, battle: 1, runId: run.id });
      assert.equal(retry.player.tower.arcade.run.tile, stop.player.tower.arcade.run.tile);
    }
    let state = await call(`${facility}/next`, { lead: p.teamIds[0] });
    assert.equal(state.battle.tower.facility, facility);
    assert.equal(state.battle.self.level, 50);
    for (let i = 0; !state.battle.ended && i < 100; i++) state = await call("move", { choice: battleChoice(state.battle) });
    assert.equal(state.battle.tower.result.bp, 1);
    assert.equal(state.player.tower.bp, ++expected);
    assert.equal(state.player.tower[facility].totalWins, 1);
    if (facility === "castle") {
      const receipt = state.player.tower.castle.run;
      assert.equal(receipt.cp, 8);
      assert.equal(Object.keys(receipt.team[0].state.pp).length > 0, true);
      const updated = await call("castle/service", { action: "scout", battle: 2, runId: run.id });
      assert.equal(updated.player.tower.castle.run.cp, 5);
      assert.equal(updated.player.tower.castle.run.scouted.length, 3);
    }
    await call(`${facility}/leave`, {});
    assert.equal((await call("me")).tower[facility].run, null);
  }
});
