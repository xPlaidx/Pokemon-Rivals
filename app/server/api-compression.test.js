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
  p.starterPending = false;
  p.master = 2;
  p.money = 50000;
  p.trainerBattles = { rival: { done: ["champion"] } };
  p.tower = { bp: 100, best: 7 };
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
  const lean = await call("me?dex=local-v1", undefined, "identity");
  assert.equal(lean.status, 200);
  assert.ok(plain.data.party.every(mon => mon.referenceData?.levelUp));
  const withoutReference = data => ({ ...data, party: data.party.map(({ referenceData, ...mon }) => mon) });
  assert.deepEqual(state(lean.data), state(withoutReference(plain.data)));
  assert.ok(lean.bytes < plain.bytes * 0.8, `reference-only saving: ${plain.bytes} → ${lean.bytes} bytes`);
  const unrecognized = await call("me?dex=unknown", undefined, "identity");
  assert.deepEqual(state(unrecognized.data), state(plain.data));

  // New clients omit only the species reference bundle on confirmed shop/claim
  // writes; existing clients and all mutable player data are unchanged.
  const buyFull = await call("mart/buy", { item: "potion", quantity: 1 }, "identity");
  const buyLean = await call("mart/buy?dex=local-v1", { item: "potion", quantity: 1 }, "identity");
  assert.equal(buyFull.status, 200);
  assert.equal(buyLean.status, 200);
  assert.ok(buyFull.data.party.every(mon => mon.referenceData));
  assert.deepEqual(state(buyLean.data.party), state(withoutReference(buyFull.data).party));
  assert.equal(buyLean.data.items.potion, buyFull.data.items.potion + 1);
  assert.equal(buyLean.data.money, buyFull.data.money - 300);
  assert.ok(buyLean.bytes < buyFull.bytes * 0.8);
  console.log(`100-mon purchase: ${buyFull.bytes} → ${buyLean.bytes} decoded bytes`);
  const sale = await call("mart/sell?dex=local-v1", { item: "potion", quantity: 1 });
  assert.equal(sale.status, 200);
  assert.equal(sale.data.items.potion, buyFull.data.items.potion);
  assert.ok(sale.data.party.every(mon => !Object.hasOwn(mon, "referenceData")));

  const claim = await call("frontier/goals/claim?dex=local-v1", { ids: ["tower-round"] });
  assert.equal(claim.status, 200);
  assert.equal(claim.data.bp, 5);
  assert.equal(claim.data.player.tower.bp, 105);
  assert.equal(claim.data.player.tower.goalClaims["tower-round"], true);
  assert.equal(claim.data.player.party.length, 100);
  assert.ok(claim.data.player.party.every(mon => !Object.hasOwn(mon, "referenceData")));
  const repeated = await call("frontier/goals/claim", { ids: ["tower-round"] });
  assert.equal(repeated.data.bp, 0);
  assert.ok(repeated.data.player.party.every(mon => mon.referenceData));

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
  // Existing installs still get the full response on moves (above). The opt-in
  // expedition/catch/move endpoints keep the active battle and all owned Pokémon.
  assert.ok(move.data.player.party.every(mon => mon.referenceData));
  const withoutDex = ({ player }) => player.party.every(mon => !Object.hasOwn(mon, "referenceData"));
  await call("flee", {});
  const wild = await call("expedition?dex=local-v1", { region: "forest" });
  assert.equal(wild.status, 200);
  assert.ok(withoutDex(wild.data));
  assert.equal(wild.data.battle.kind, "wild");
  const caught = await call("catch?dex=local-v1", { ball: "master" });
  assert.equal(caught.status, 200);
  assert.ok(withoutDex(caught.data));
  assert.equal(caught.data.player.party.length, 101);
  assert.equal(caught.data.player.master, 1);
  assert.equal(caught.data.battle, null);
  assert.ok(caught.data.caught.species);
  await call("battle", {});
  const leanMove = await call("move?dex=local-v1", { choice: "move 1" });
  assert.equal(leanMove.status, 200);
  assert.ok(withoutDex(leanMove.data));
  assert.equal(leanMove.data.player.party.length, 101);
  console.log(`100-mon collection without static dex reference: ${lean.bytes} vs ${plain.bytes} decoded bytes`);
  token = "invalid";
  const denied = await call("me");
  assert.equal(denied.status, 401);
  assert.equal(denied.data.party, undefined);
  console.log(`100-mon collection: ${plain.bytes} bytes identity, ${gzip.bytes} gzip, ${br.bytes} brotli; move ${move.bytes} gzip bytes`);
});
