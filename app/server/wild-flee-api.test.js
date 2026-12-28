import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("flee clears a tracked wild encounter atomically without losing banked rewards", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-target-hunt-api-"));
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



  const fixture = JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  const { badges, regionsOpen, regionChampions, trainerBattles, trainer } = fixture;
  Object.assign(p, { starterPending: false, rivalPending: false, badges, regionsOpen, regionChampions,
    trainerBattles, trainer, huntTarget: "Sneasel", huntChain: { species: "Sneasel", count: 7 },
    repel: { item: "repel", left: 4 },
    huntRewardBank: { id: "qa-banked-hunt", amounts: {money:123}, items: {}, pokemonCandies: {}, trainerXP: {}, fossils: [] },
  });
  p.pokedex = { seen: ["sneasel"], caught: ["sneasel"] };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "LegacyQA");
  db.close();

  const tzForHour = hour => {
    const utc = new Date();
    return ((utc.getUTCHours() * 60 + utc.getUTCMinutes() - hour * 60 + 2160) % 1440) - 720;
  };
  const route = { region: "johto-route-28", method: "land" };
  const day = await call(`expedition?tz=${tzForHour(14)}`, route);
  assert.equal(day.status, 400, JSON.stringify(day.data));
  assert.match(day.data.error, /Sneasel.*hunt is still saved/);
  const profile = (await call("me")).data;
  assert.deepEqual(profile.huntChain, { species: "Sneasel", count: 7 });
  assert.equal(profile.repel.left, 4);
  assert.ok(!profile.encounter);

  const night = await call(`expedition?tz=${tzForHour(22)}`, route);
  assert.equal(night.status, 200, JSON.stringify(night.data));
  assert.equal(night.data.player.encounter.species, "Sneasel");
  assert.equal(night.data.player.repel.left, 3);
  const ordinary = await call("flee", {});
  assert.equal(ordinary.status, 200);
  assert.equal(ordinary.data.huntTarget, "Sneasel");
  assert.equal(ordinary.data.huntChain, null);
  assert.equal(ordinary.data.encounter, null);
  const another = await call(`expedition?tz=${tzForHour(22)}`, route);
  assert.equal(another.status, 200, JSON.stringify(another.data));
  const leave = await call("flee?dex=local-v1", { stopTracking: true });
  assert.equal(leave.status, 200, JSON.stringify(leave.data));
  assert.equal(leave.data.huntTarget, null);
  assert.equal(leave.data.huntChain, null);
  assert.equal(leave.data.encounter, null);
  assert.equal(leave.data.huntRewardBank.ready, true);
  assert.equal(leave.data.huntRewardBank.amounts.money, 123);
  assert.ok(JSON.stringify(leave.data).length < JSON.stringify(ordinary.data).length);
  console.log("flee JSON bytes (legacy, compact)", JSON.stringify(ordinary.data).length, JSON.stringify(leave.data).length);
  const persisted = await call("me");
  assert.equal(persisted.data.huntTarget, null);
  assert.equal(persisted.data.encounter, null);
});
