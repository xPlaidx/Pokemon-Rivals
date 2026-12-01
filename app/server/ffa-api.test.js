import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

// Three-way battles on a real account server: three people, and one person with trainer AIs in the other seats.
async function server(t, extraEnv = {}) {
  const dir = await mkdtemp(join(tmpdir(), "rivals-ffa-"));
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
// What the three-way controls send for a request: a replacement, or the first usable move aimed at the first opponent.
function choiceFor(view) {
  const request = view.battle.request;
  if (!request || request.wait || view.battle.waiting || view.battle.eliminated) return null;
  if (request.forceSwitch) {
    const i = request.side.pokemon.findIndex((c) => !c.active && !c.condition.endsWith(" fnt"));
    return i < 0 ? null : `switch ${i + 1}`;
  }
  const k = Math.max(0, request.active[0].moves.findIndex((m) => !m.disabled && m.pp !== 0));
  const aim = ["normal", "any", "adjacentFoe", "randomNormal"].includes(request.active[0].moves[k].target) ? ` ${view.battle.foes[0].loc}` : "";
  return `move ${k + 1}${aim}`;
}

test("three people play a three-way battle to the end and each gets one result", { timeout: 90000 }, async (t) => {
  const srv = await server(t), names = ["Ffa1", "Ffa2", "Ffa3"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("ffa", { opponents: [names[1], names[2]], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal(room.data.started, false, "waits for the invited friends");
  assert.deepEqual(room.data.invites, [names[1], names[2]]);
  // The invited friends see it, join, and the battle starts when the last one says yes.
  for (const [i, token] of [[1, tokens[1]], [2, tokens[2]]]) {
    const waiting = (await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id);
    assert.ok(waiting && waiting.ffa, "the invitation is listed");
    assert.equal((await call("rooms/join", { code: room.data.id }, token)).status, 200);
    assert.equal((await call(`rooms/${room.data.id}/accept`, {}, token)).status, 200);
  }
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[0])).data.started, true);
  // A stranger can neither join nor look.
  const [stranger] = await (async () => [(await call("auth", { name: "Stranger", email: "stranger@example.test", password: "testing-password-123", register: true })).data.token])();
  assert.equal((await call("rooms/join", { code: room.data.id }, stranger)).status, 403);
  let ended = false, locked = 0;
  for (let step = 0; step < 300 && !ended; step++) {
    for (const token of tokens) {
      const view = (await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id);
      assert.equal(view.battle.format, "ffa");
      assert.equal(view.battle.seats.length, 3);
      if (view.battle.ended) { ended = true; break; }
      const choice = choiceFor(view);
      if (!choice) continue;
      const moved = await call(`rooms/${room.data.id}/move`, { choice }, token);
      assert.equal(moved.status, 200, `${choice}: ${JSON.stringify(moved.data)}`);
      // The same choice cannot be sent twice in a turn.
      const again = await call(`rooms/${room.data.id}/move`, { choice }, token);
      if (again.status === 409) locked++;
    }
  }
  assert.ok(ended, "the battle ended");
  assert.ok(locked > 0, "a locked choice is refused");
  const views = [];
  for (const token of tokens) views.push((await call("rooms", undefined, token)).data.find((r) => r.id === room.data.id).battle);
  assert.equal(new Set(views.map((v) => v.winner)).size, 1, "everyone sees the same winner");
  assert.deepEqual(views[0].placements.map((p) => p.place), [1, 2, 3]);
  // Each person's friend record changed once for each other person.
  const db = new DatabaseSync(join(srv.dir, "game.sqlite"));
  for (const name of names) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    const total = Object.values(p.friendRecords || {}).reduce((n, r) => n + r.wins + r.losses, 0);
    assert.equal(total, 2, `${name} has one result against each of the other two`);
    assert.equal(p.rewards.filter((r) => r === room.data.id).length, 1, "settled exactly once");
  }
  db.close();
  // Leaving after the end changes nothing.
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200);
});

test("one person with two trainer AIs starts at once, and a person who leaves is out while the rest play on", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["Solo1", "Solo2"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("ffa", { opponents: ["ai", "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal(room.data.started, true, "no friends to wait for");
  assert.deepEqual(room.data.battle.seats.map((s) => s.ai), [false, true, true]);
  assert.equal((await call("ffa", { opponents: ["ai", "ai"], mode: "rental" }, tokens[0])).status, 409, "already in a battle");
  // One friend and one AI: the room waits for the friend; if the friend declines, the AI takes the seat and it starts.
  const self = await call("ffa", { opponents: [names[1], "ai"], mode: "rental" }, tokens[1]);
  assert.equal(self.status, 400, "you cannot be your own opponent");
  // Bad requests are refused.
  assert.equal((await call("ffa", { opponents: ["ai"] }, tokens[1])).status, 400);
  assert.equal((await call("ffa", { opponents: [names[0], names[0]] }, tokens[1])).status, 400);
  assert.equal((await call("ffa", { opponents: ["Nobody", "ai"] }, tokens[1])).status, 403);
  // Playing a few turns: the AIs answer for themselves.
  let view = room.data;
  for (let i = 0; i < 3 && !view.battle.ended; i++) {
    const choice = choiceFor(view);
    if (!choice) break;
    const moved = await call(`rooms/${room.data.id}/move`, { choice }, tokens[0]);
    assert.equal(moved.status, 200);
    view = moved.data;
    if (i === 0) assert.ok(view.battle.turn >= 2 || view.battle.log.some((l) => l.startsWith("|faint|")), "the turn ran as soon as the person chose");
  }
  // Leaving: out at once, the AIs finish the battle, the person is last.
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200);
  const after = (await call("rooms", undefined, tokens[0])).data.find((r) => r.id === room.data.id);
  assert.equal(after.battle.ended, true);
  assert.equal(after.battle.placements[2].name, "Solo1");
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[0])).status, 200, "leaving twice is harmless");
});

test("a declined invitation hands the seat to a trainer AI", { timeout: 30000 }, async (t) => {
  const srv = await server(t), names = ["Dec1", "Dec2"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("ffa", { opponents: [names[1], "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200);
  assert.equal(room.data.started, false);
  assert.equal((await call(`rooms/${room.data.id}/decline`, {}, tokens[1])).status, 204);
  const after = (await call("rooms", undefined, tokens[0])).data.find((r) => r.id === room.data.id);
  assert.equal(after.started, true, "the AI took the empty seat and the host plays");
  assert.deepEqual(after.battle.seats.map((s) => s.ai), [false, true, true]);
});

test("a room with two people has a turn timer: the idle one is played for, then forfeits", { timeout: 60000 }, async (t) => {
  const srv = await server(t, { RIVALS_FFA_TURN_MS: "1000" }), names = ["Timer1", "Timer2"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("ffa", { opponents: [names[1], "ai"], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal(room.data.deadline, null, "no timer before the battle starts");
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[1])).status, 200);
  const started = await call(`rooms/${room.data.id}/accept`, {}, tokens[0]);
  assert.equal(started.data.started, true);
  const view = async (i) => (await call("rooms", undefined, tokens[i])).data.find((r) => r.id === room.data.id);
  // Only Timer1 ever chooses. Timer2 is played for once, then forfeits.
  let last = null;
  for (let i = 0; i < 40; i++) {
    const v = await view(0);
    last = v;
    if (v.battle.ended || v.battle.seats[1].out) break;
    const choice = choiceFor(v);
    if (choice) await call(`rooms/${room.data.id}/move`, { choice }, tokens[0]);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  assert.equal(last.battle.seats[1].out || last.battle.ended, true, "the idle person was put out by the timer");
  assert.equal(typeof (await view(0)).deadline === "number" || last.battle.ended, true);
  const other = await view(1);
  assert.equal(other.battle.eliminated || other.battle.ended, true, "and sees they are out");
});
