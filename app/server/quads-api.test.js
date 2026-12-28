import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

// Quads (2v2 multi battles) on a real account server: four people, and one person with trainer AIs in the other seats.
async function server(t, extraEnv = {}) {
  const dir = await mkdtemp(join(tmpdir(), "rivals-quads-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1", ...extraEnv }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.once("error", reject);
    child.once("exit", (code) => reject(Error(`Server exited: ${code}`)));
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  return { dir, call };
}
async function trainers(srv, names) {
  const tokens = [];
  for (const name of names) tokens.push((await srv.call("auth", { name, email: `${name}@example.test`, password: "testing-password-123", register: true })).data.token);
  const db = new DatabaseSync(join(srv.dir, "game.sqlite"));
  for (const name of names) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = names.filter((n) => n !== name);
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  }
  db.close();
  return tokens;
}
// What the Quads controls send for a request: a replacement, or the first usable move aimed at the first opponent.
function choiceFor(view) {
  const request = view.battle.request;
  if (!request || request.wait || view.battle.waiting || view.battle.eliminated) return null;
  if (request.forceSwitch) {
    const i = request.side.pokemon.findIndex((c) => !c.active && !c.condition.endsWith(" fnt"));
    return i < 0 ? null : `switch ${i + 1}`;
  }
  const moves = request.active[0].moves;
  const k = Math.max(0, moves.findIndex((m) => !m.disabled && m.pp !== 0 && ["normal", "any", "adjacentFoe", "randomNormal"].includes(m.target)));
  const aim = ["normal", "any", "adjacentFoe", "randomNormal"].includes(moves[k].target) ? ` ${view.battle.foes[0].loc}` : "";
  return `move ${k + 1}${aim}`;
}

test("four people play a Quads battle to the end, teams are fixed by the host, and each gets one result", { timeout: 120000 }, async (t) => {
  const srv = await server(t), names = ["Qd1", "Qd2", "Qd3", "Qd4"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  // Partner Qd2, opponents Qd3 and Qd4.
  const room = await call("quads", { opponents: [names[1], names[2], names[3]], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal(room.data.started, false, "waits for the invited friends");
  assert.equal(room.data.style, "quads");
  assert.deepEqual(room.data.invites, [names[1], names[2], names[3]]);
  for (const token of tokens.slice(1)) {
    const waiting = (await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id);
    assert.ok(waiting && waiting.quads, "the invitation is listed");
    assert.equal((await call("rooms/join", { code: room.data.id }, token)).status, 200);
    assert.equal((await call(`rooms/${room.data.id}/accept`, {}, token)).status, 200);
  }
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[0])).data.started, true);
  const first = (await call("rooms", undefined, tokens[0])).data.find((r) => r.id === room.data.id).battle;
  assert.equal(first.format, "quads");
  assert.equal(first.partner, "Qd2");
  assert.deepEqual(first.seats.filter((s) => s.team === "mine").map((s) => s.trainer).sort(), ["Qd1", "Qd2"]);
  assert.equal(first.foes.length, 2);
  let ended = false, locked = 0;
  for (let step = 0; step < 400 && !ended; step++) {
    for (const token of tokens) {
      const view = (await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id);
      assert.equal(view.battle.seats.length, 4);
      if (view.battle.ended) { ended = true; break; }
      const choice = choiceFor(view);
      if (!choice) continue;
      const moved = await call(`rooms/${room.data.id}/move`, { choice }, token);
      assert.equal(moved.status, 200, `${choice}: ${JSON.stringify(moved.data)}`);
      const again = await call(`rooms/${room.data.id}/move`, { choice }, token);
      if (again.status === 409) locked++;
    }
  }
  assert.ok(ended, "the battle ended");
  assert.ok(locked > 0, "a locked choice is refused");
  const views = [];
  for (const token of tokens) views.push((await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id).battle);
  assert.deepEqual(views[0].placements.map((p) => p.place), [1, 1, 2, 2]);
  assert.equal(views[0].won, views[1].won, "partners share the result");
  assert.notEqual(views[0].won, views[2].won);
  const db = new DatabaseSync(join(srv.dir, "game.sqlite"));
  for (const [i, name] of names.entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    const records = p.friendRecords || {};
    const partner = names[i ^ 1];
    assert.equal((records[partner]?.wins ?? 0) + (records[partner]?.losses ?? 0), 0, `${name} has no record against their partner`);
    const total = Object.values(records).reduce((n, r) => n + r.wins + r.losses, 0);
    assert.equal(total, 2, `${name} has one result against each opponent`);
    assert.equal(p.rewards.filter((r) => r === room.data.id).length, 1, "settled exactly once");
  }
  db.close();
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200);
});

test("Quads with one person and three trainer AIs starts at once; leaving ends only that person's part", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["QSolo1", "QSolo2"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("quads", { opponents: ["ai", "ai", "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal(room.data.started, true, "no friends to wait for");
  assert.deepEqual(room.data.battle.seats.map((s) => s.ai), [false, true, true, true]);
  assert.equal(room.data.battle.seats.find((s) => s.ally).ai, true, "the partner is a trainer AI");
  assert.equal((await call("quads", { opponents: ["ai", "ai", "ai"], mode: "rental" }, tokens[0])).status, 409, "already in a battle");
  assert.equal((await call("quads", { opponents: ["ai", "ai"] }, tokens[1])).status, 400);
  assert.equal((await call("quads", { opponents: [names[1], "ai", "ai"] }, tokens[1])).status, 400, "not your own partner");
  assert.equal((await call("quads", { opponents: ["Nobody", "ai", "ai"] }, tokens[1])).status, 403);
  let view = room.data;
  for (let i = 0; i < 2 && !view.battle.ended; i++) {
    const choice = choiceFor(view);
    if (!choice) break;
    const moved = await call(`rooms/${room.data.id}/move`, { choice }, tokens[0]);
    assert.equal(moved.status, 200);
    view = moved.data;
  }
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200);
  const after = (await call("rooms", undefined, tokens[0])).data.find((r) => r.id === room.data.id);
  assert.equal(after.battle.ended, true, "AIs finish the battle");
  assert.equal(after.battle.eliminated, true);
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200, "leaving twice is harmless");
});

test("a declined Quads invitation hands the seat to a trainer AI, and the partner stays", { timeout: 30000 }, async (t) => {
  const srv = await server(t), names = ["QDec1", "QDec2", "QDec3"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("quads", { opponents: [names[1], names[2], "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200);
  assert.equal((await call(`rooms/${room.data.id}/decline`, {}, tokens[1])).status, 204);
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[2])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[2])).status, 200);
  const after = (await call(`rooms/${room.data.id}/accept`, {}, tokens[0])).data;
  assert.equal(after.started, true);
  const seats = after.battle.seats;
  assert.equal(seats.find((s) => s.ally).ai, true, "the declined partner is an AI");
  assert.deepEqual(seats.map((s) => s.trainer).filter((n) => names.includes(n)).sort(), ["QDec1", "QDec3"]);
});

test("a Quads room has a turn timer: an idle person is played for, then forfeits while their partner fights on", { timeout: 60000 }, async (t) => {
  const srv = await server(t, { RIVALS_FFA_TURN_MS: "1000" }), names = ["QTim1", "QTim2"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("quads", { opponents: [names[1], "ai", "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[1])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[0])).data.started, true);
  const view = async (i) => (await call("rooms", undefined, tokens[i])).data.find((r) => r.id === room.data.id);
  let last = null;
  for (let i = 0; i < 40; i++) {
    const v = await view(0);
    last = v;
    const partner = v.battle.seats.find((s) => s.ally);
    if (v.battle.ended || partner.out) break;
    const choice = choiceFor(v);
    if (choice) await call(`rooms/${room.data.id}/move`, { choice }, tokens[0]);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  assert.equal(last.battle.seats.find((s) => s.ally).out || last.battle.ended, true, "the idle partner was put out by the timer");
  const idle = await view(1);
  assert.equal(idle.battle.eliminated || idle.battle.ended, true);
  if (!last.battle.ended) assert.equal(last.battle.seats.find((s) => s.self).out, false, "the other partner is still fighting");
});
