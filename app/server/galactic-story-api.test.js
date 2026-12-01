import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setup, battleChoice } from "./test-support/sinnoh-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { trainerList, trainerDef } from "../shared/trainers.js";
import { trainerPrize } from "../shared/money.js";
import { regionBadges } from "../shared/region-progress.js";
import galactic from "../shared/data/sinnoh-galactic-trainers.json" with { type: "json" };

test("Team Galactic's story is fought to the end through the real server, in order, paying prize money", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-galactic-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const ok = async (path, body) => { const r = await call(path, body); assert.equal(r.status, 200, `${path}: ${JSON.stringify(r.data)}`); return r.data; };
  token = (await ok("auth", { name: "JourneyQA", email: "galactic-story@example.test", password: "testing-password-123", register: true })).token;
  const seeded = setup();
  const fixture = JSON.parse(seeded.store.getItem(GUEST_KEY)).player;
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const stored = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("JourneyQA").data);
  Object.assign(stored, fixture);
  stored.badges = [...new Set([...stored.badges, ...regionBadges("sinnoh").map((b) => b.id)])];
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored), "JourneyQA");
  db.close();
  await ok("me");
  let p = await ok("region/open", { region: "sinnoh", starter: "Chimchar", level: 100, shiny: false });
  const areas = [...new Set(galactic.trainers.map((x) => x.area))];
  const ready = () => areas.flatMap((a) => trainerList(p, a).filter((x) => x.kind === "galactic" && x.state === "ready"));
  // Badge gating is covered in galactic-story.test.js; here the server's own rules decide what can be fought.
  const badgeIds = regionBadges("sinnoh").map((b) => b.id);
  assert.equal((await call("trainer/battle", { id: "sinnoh-galactic_boss_cyrus_distortion_world" })).status, 400);
  assert.deepEqual(ready().filter((x) => x.minBadges > 0), []);
  const won = [];
  for (let list = ready(); list.length; list = ready()) {
    const opp = list[0], money = p.money;
    let b = (await ok("trainer/battle", { id: opp.id })).battle;
    for (let turn = 0; !b.ended && turn < 400; turn++) {
      const r = await ok("move", { choice: battleChoice(b), winner: "JourneyQA" });
      b = r.battle; p = r.player;
    }
    assert.equal(b.winner, "JourneyQA", opp.id);
    assert.ok(p.trainerBattles.rival.done.includes(opp.id), opp.id);
    assert.ok(p.money - money >= trainerPrize(trainerDef(opp.id)), `${opp.id} paid ${p.money - money}`);
    const def = galactic.trainers.find((x) => x.id === opp.id);
    for (const r of def.requires || []) assert.ok(won.includes(r), `${opp.id} fought before ${r}`);
    won.push(opp.id);
  }
  assert.equal(won.length, galactic.trainers.filter((x) => !x.requiresChampion).length);
  // A fought story battle is not offered or accepted again.
  assert.equal((await call("trainer/battle", { id: won[0] })).status, 400);
  // Stark Mountain waits for the Champion; the League itself never needed a Galactic win.
  assert.equal((await call("trainer/battle", { id: "sinnoh-commander_mars_stark_mountain" })).status, 400);
});
