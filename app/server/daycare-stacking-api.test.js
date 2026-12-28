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

test("Day Care online collection supports stacked eggs and older single-egg clients", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-daycare-api-"));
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
  const now = Date.now();
  const waiting = ["common", "rare", "uncommon"].map((tier, i) => ({ species: "Pidgey", tier, nature: "Bold", madeAt: now - (i + 1) * 3600000 }));
  p.daycare = { pairs: [{ a: null, b: null, last: now, eggs: waiting, egg: waiting[0], cooldownUntil: now + 99999999 }] };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), p.name);
  db.close();
  const single = await call("daycare/collect", { pair: 0 });
  assert.equal(single.status, 200);
  assert.equal(single.data.daycare.pairs[0].eggs.length, 2);
  assert.equal(single.data.eggs.list.length, 1);
  assert.equal(single.data.eggs.list[0].tier, "common");
  const all = await call("daycare/collect", { pair: 0, all: true });
  assert.equal(all.status, 200);
  assert.equal(all.data.daycare.pairs[0].eggs.length, 0);
  assert.equal(all.data.daycare.pairs[0].egg, null);
  assert.equal(all.data.daycare.pairs[0].cooldownUntil, undefined);
  assert.deepEqual(all.data.eggs.list.map(e => e.tier), ["common", "rare", "uncommon"]);
  const again = await call("daycare/collect", { pair: 0, all: true });
  assert.equal(again.status, 400);
  const loaded = await call("me");
  assert.equal(loaded.data.eggs.list.length, 3);
  assert.equal(loaded.data.daycare.pairs[0].eggs.length, 0);

  // The same account can train an incompatible breeding pair without spawning eggs.
  const withPair = new DatabaseSync(join(dir, "game.sqlite"));
  const trainedSave = JSON.parse(withPair.prepare("SELECT data FROM users WHERE name=?").get(p.name).data);
  trainedSave.party.push(
    { id:"leaf", species:"Bulbasaur", gender:"F", level:100, moveIds:["vinewhip","charm","tackle","growl"] },
    { id:"partner", species:"Eevee", gender:"F", level:100, moveIds:["curse","tackle","growl","quickattack"] },
  );
  Object.assign(trainedSave.daycare.pairs[0], { a:"leaf", b:"partner" });
  withPair.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(trainedSave), p.name);
  withPair.close();
  const choices = [
    {id:"leaf", donor:"partner", move:"curse", equip:"charm"},
    {id:"partner", donor:"leaf", move:"charm", equip:null},
  ];
  const rejected = await call("daycare/review-training", { pair:0, choices:[choices[0], {...choices[1], move:"surf"}] });
  assert.equal(rejected.status,400);
  const trained = await call("daycare/review-training", { pair:0, choices });
  assert.equal(trained.status,200,JSON.stringify(trained.data.error));
  assert.deepEqual(trained.data.party.find(mon => mon.id === "leaf").moveIds, ["vinewhip","curse","tackle","growl"]);
  assert.deepEqual(trained.data.party.find(mon => mon.id === "partner").daycareMoveIds, ["charm"]);
  assert.ok(!trained.data.party.find(mon => mon.id === "partner").moveIds.includes("charm"));
  const reload = await call("me");
  assert.ok(reload.data.party.find(mon => mon.id === "partner").learnedMoveIds.includes("charm"));
  assert.equal(reload.data.eggs.list.length, 3);

  // Replacing a slot validates the still-occupying Pokémon before touching party state.
  const incoming = reload.data.teamIds[0];
  const stale = await call("daycare/swap", {pair:0, slot:"b", id:incoming, expected:"old-slot"});
  assert.equal(stale.status,400);
  const unchanged = await call("me");
  assert.equal(unchanged.data.daycare.pairs[0].b,"partner");
  assert.deepEqual(unchanged.data.teamIds,reload.data.teamIds);
  const swapped = await call("daycare/swap", {pair:0, slot:"b", id:incoming, expected:"partner"});
  assert.equal(swapped.status,200,JSON.stringify(swapped.data.error));
  const after = await call("me");
  assert.equal(after.data.daycare.pairs[0].a,"leaf");
  assert.equal(after.data.daycare.pairs[0].b,incoming);
  assert.deepEqual(after.data.teamIds,reload.data.teamIds.map(id => id === incoming ? "partner" : id));
  assert.equal(after.data.eggs.list.length,3);

  // Real account training checks intermediate evolution egg moves and saves to Tutor.
  const bellyDb = new DatabaseSync(join(dir, "game.sqlite"));
  const bellySave = JSON.parse(bellyDb.prepare("SELECT data FROM users WHERE name=?").get(p.name).data);
  bellySave.party.push(
    {id:"snorlax", species:"Snorlax", gender:"M", level:100, moveIds:["bellydrum"]},
    {id:"azu", species:"Azumarill", gender:"F", level:100, moveIds:["tackle"]},
  );
  Object.assign(bellySave.daycare.pairs[0], {a:"snorlax", b:"azu", mode:"training"});
  bellyDb.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(bellySave), p.name);
  bellyDb.close();
  const bellyTraining = await call("daycare/review-training", {
    pair:0, choices:[{id:"azu", donor:"snorlax", move:"bellydrum", equip:null}],
  });
  assert.equal(bellyTraining.status, 200, JSON.stringify(bellyTraining.data.error));
  const azu = (await call("me")).data.party.find(mon => mon.id === "azu");
  assert.deepEqual(azu.moveIds, ["tackle"]);
  assert.ok(azu.daycareMoveIds.includes("bellydrum"));


  // HGSS-only egg move is now available to an already evolved recipient.
  const gen4Db = new DatabaseSync(join(dir, "game.sqlite"));
  const gen4Save = JSON.parse(gen4Db.prepare("SELECT data FROM users WHERE name=?").get(p.name).data);
  gen4Save.party.push(
    {id:"wailmer",species:"Wailmer",gender:"M",level:50,moveIds:["waterspout"],learnedMoveIds:["waterspout"]},
    {id:"octillery",species:"Octillery",gender:"F",level:50,moveIds:["surf","icebeam","fireblast","energyball"],learnedMoveIds:[]}
  );
  Object.assign(gen4Save.daycare.pairs[0],{a:"wailmer",b:"octillery",mode:"training"});
  gen4Db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(gen4Save),p.name);
  gen4Db.close();
  const waterSpout = await call("daycare/review-training",{pair:0,choices:[{id:"octillery",donor:"wailmer",move:"waterspout",equip:null}]});
  assert.equal(waterSpout.status,200,JSON.stringify(waterSpout.data.error));
  const octillery = (await call("me")).data.party.find(mon=>mon.id==="octillery");
  assert.deepEqual(octillery.moveIds,["surf","icebeam","fireblast","energyball"]);
  assert.ok(octillery.daycareMoveIds.includes("waterspout"));
  assert.ok(octillery.learnedMoveIds.includes("waterspout"));
});
