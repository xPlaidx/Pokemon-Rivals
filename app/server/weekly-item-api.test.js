import { trainerThreshold } from "../shared/trainer-progress.js";
import { PROJECTS } from "../shared/items.js";
import { catalog } from "../shared/game-data.js";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
// These cover the Poké Mart sale of the EV tools; once the Tower is open they are Battle Tower prizes (see battle-tower.test.js).
process.env.RIVALS_TOWER_LIVE = "0";

test("account unlock capabilities and EV Reset Band validate, spend and persist authoritatively", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-oak-api-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      RIVALS_HOST: "127.0.0.1",
      RIVALS_DATA_DIR: dir,
      RIVALS_TRUSTED_PROXY_IPS: "",
      RIVALS_TEST_REGISTRATION: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Server startup timed out")),
      15000,
    );
    child.once("error", reject);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  token = (
    await call("auth", {
      name: "HoennQA",
      email: "hoenn@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(
    db.prepare("SELECT data FROM users WHERE name=?").get("HoennQA").data,
  );
  p.party = [
    {
      id: "rat",
      species: "Rattata",
      level: 20,
      xp: 0,
      growthVersion: 1,
      evs: { hp: 100, atk: 100, def: 20, spa: 0, spd: 0, spe: 0 },
    },
  ];
  p.teamIds = ["rat"];
  p.items = {};
  p.money = 50000;
  p.oak = { projects: {}, bonuses: {}, trades: {} };
  p.trainer = {
    xp: trainerThreshold(12),
    sources: {},
    areas: [],
    monLevels: {},
  };
  p.areaQuests = {
    version: 2,
    legacyRods: ["old-rod"],
    claimed: {},
    catches: [],
    baitCatches: [],
    superCatches: [],
  };
  const write = () =>
    db
      .prepare("UPDATE users SET data=? WHERE name=?")
      .run(JSON.stringify(p), "HoennQA");
  write();
  let view = await call("me");
  assert.ok(!view.data.fieldMethods.kanto.includes("good-rod"));
  assert.equal(view.data.itemUnlocks.evresetband, false);
  assert.equal(
    (await call("mart/buy", { item: "evresetband", quantity: 1 })).status,
    400,
  );
  p.areaQuests.claimed["vermilion-fisherman"] = { at: Date.now() };
  write();
  view = await call("me");
  assert.ok(
    view.data.fieldMethods.kanto.includes("good-rod"),
    "new server explicitly authorizes earned rod at Lv.12",
  );
  p.trainer.xp = trainerThreshold(50);
  p.badges = ["boulder", "cascade"];
  p.pokedex ??= { seen: [], caught: [] };
  p.pokedex.caught = Object.values(catalog.pokemon)
    .slice(0, 100)
    .map((s) => s.id);
  p.oak = {
    projects: Object.fromEntries(PROJECTS.map((g) => [g.id, g.cost])),
    bonuses: Object.fromEntries(PROJECTS.map((g) => [g.id, true])),
    trades: {},
  };
  write();
  db.close();
  const bought = await call("mart/buy", { item: "evresetband", quantity: 2 });
  assert.equal(bought.status, 200);
  assert.equal(bought.data.money, 44000);
  assert.equal(bought.data.items.evresetband, 2);
  assert.equal(bought.data.itemUnlocks.evresetband, true);
  assert.equal(
    (
      await call("items/candy", {
        id: "rat",
        item: "evresetband",
        stat: "bogus",
      })
    ).status,
    400,
  );
  const reset = await call("items/candy", {
    id: "rat",
    item: "evresetband",
    stat: "atk",
  });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.party[0].evs.atk, 0);
  assert.equal(reset.data.party[0].evs.hp, 100);
  assert.equal(reset.data.party[0].evs.def, 20);
  assert.equal(reset.data.items.evresetband, 1);
  assert.equal(
    (await call("items/candy", { id: "rat", item: "evresetband", stat: "atk" }))
      .status,
    400,
  );
  const read = await call("me");
  assert.equal(read.data.items.evresetband, 1);
  assert.equal(read.data.party[0].evs.atk, 0);
});
