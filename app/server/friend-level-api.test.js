import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { Dex } from "@pkmn/sim";
import { valuesFor } from "../shared/pokemon-details.js";

test("account friend battles scale both complete teams to level 50 without changing owned Pokémon", { timeout: 40000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-friend-level-"));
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
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const tokens = [];
  for (const name of ["LevelAlice", "LevelBob"]) tokens.push((await call("auth", { name, email: `${name}@example.test`, password: "testing-password-123", register: true })).data.token);
  const watcher = (await call("auth", { name: "Watcher", email: "watcher@example.test", password: "testing-password-123", register: true })).data.token;
  const outsider = (await call("auth", { name: "Outsider", email: "outsider@example.test", password: "testing-password-123", register: true })).data.token;
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const [index, name] of ["LevelAlice", "LevelBob"].entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = [index ? "LevelAlice" : "LevelBob", "Watcher"];
    p.party = [5, 50, 100].map((level, i) => ({ ...p.party[0], id: `${name}-${i}`, species: ["Bulbasaur", "Charmander", "Squirtle"][i],
      level, xp: 7, growthVersion: 1, moveIds: ["tackle"], nature: "Adamant", friendship: 120,
      ivs: { hp: 17, atk: 23, def: 31, spa: 12, spd: 15, spe: 20 }, evs: { hp: 100, atk: 120, def: 40, spa: 0, spd: 20, spe: 80 } }));
    p.teamIds = p.party.map(c => c.id);
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  }
  const spectator = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("Watcher").data);
  spectator.friends = ["LevelAlice", "LevelBob"];
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(spectator), "Watcher");
  db.close();
  const before = [];
  for (const token of tokens) before.push((await call("me", undefined, token)).data.party);
  const room = await call("friends/challenge", { name: "LevelBob", mode: "owned", team: before[0].map(c => c.id), level: 100 }, tokens[0]);
  assert.equal(room.status, 200);
  await call("rooms/join", { code: room.data.id }, tokens[1]);
  const accepted = await call(`rooms/${room.data.id}/accept`, { team: before[1].map(c => c.id), level: 5 }, tokens[1]);
  assert.equal(accepted.status, 200); assert.ok(accepted.data.started);
  const live = await call("friends", undefined, watcher);
  assert.equal(live.data.liveBattles[0].id, room.data.id);
  assert.deepEqual((await call("friends", undefined, outsider)).data.liveBattles, []);
  const view = await call(`spectate/${room.data.id}`, undefined, watcher);
  assert.equal(view.status, 200);
  assert.deepEqual(view.data.trainers, ["LevelAlice", "LevelBob"]);
  assert.equal(view.data.sides.length, 2);
  assert.ok(view.data.sides.every(side => side[0].maxhp === 100));
  assert.doesNotMatch(JSON.stringify(view.data), /request|party|moves|ivs|evs|heldItem/);
  assert.equal((await call(`spectate/${room.data.id}`, undefined, outsider)).status, 404);
  assert.equal((await call(`spectate/${room.data.id}`, undefined, tokens[0])).status, 404);
  assert.notEqual((await call(`rooms/${room.data.id}/move`, { choice: "move 1" }, watcher)).status, 200);
  for (const [i, token] of tokens.entries()) {
    const r = (await call("rooms", undefined, token)).data.find(r => r.id === room.data.id);
    assert.equal(r.battle.self.level, 50); assert.equal(r.battle.opponent.level, 50);
    for (const [j, c] of r.battle.request.side.pokemon.entries()) {
      assert.match(c.details, /L50(?:,|$)/);
      const expected = valuesFor({ ...before[i][j], level: 50 }, Dex.mod("gen4")).stats;
      assert.equal(c.condition, `${expected.hp}/${expected.hp}`);
      for (const [key, value] of Object.entries(c.stats)) assert.equal(value, expected[key]);
      assert.deepEqual(c.moves, ["tackle"]);
    }
  }
  // Play it out to the end: Pokémon faint, and nobody's friendship (or anything else) changes.
  let ended = false, faints = false;
  for (let turn = 0; turn < 300 && !ended; turn++) {
    for (const token of tokens) {
      const r = (await call("rooms", undefined, token)).data.find(r => r.id === room.data.id);
      if (r.battle.ended) { ended = true; break; }
      const request = r.battle.request;
      if (!request || request.wait) continue;
      let choice = "move 1";
      if (request.forceSwitch) {
        faints = true;
        choice = `switch ${request.side.pokemon.findIndex(c => !c.active && !c.condition.endsWith(" fnt")) + 1}`;
      }
      const moved = await call(`rooms/${room.data.id}/move`, { choice }, token);
      if (moved.status === 200 && moved.data.battle?.ended) { ended = true; break; }
    }
  }
  assert.ok(ended && faints, "the battle finished with Pokémon fainting");
  for (const [i, token] of tokens.entries()) {
    const after = (await call("me", undefined, token)).data.party;
    for (const [j, c] of before[i].entries()) for (const key of ["level", "xp", "ivs", "evs", "moveIds", "friendship"])
      assert.deepEqual(after[j][key], c[key], key);
  }
});
