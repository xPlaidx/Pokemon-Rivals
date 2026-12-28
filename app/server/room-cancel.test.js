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

const roomsOf = async (srv, token) => (await srv.call("rooms", undefined, token)).data;

test("the host cancels a waiting singles challenge: the friend is told once and the room is gone", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["CxHost", "CxFriend"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("friends/challenge", { name: names[1], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal((await roomsOf(srv, tokens[1])).length, 1, "the friend sees the request");
  // Only the host can cancel; the invited friend cannot.
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[1])).status, 404);
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[0])).status, 200);
  const seen = await roomsOf(srv, tokens[1]);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].cancelled, true);
  assert.equal(seen[0].cancelledBy, names[0]);
  assert.deepEqual(await roomsOf(srv, tokens[0]), [], "the host has nothing left");
  // The friend clears the note and it does not come back; the code no longer works.
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[1])).status, 200);
  assert.deepEqual(await roomsOf(srv, tokens[1]), []);
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 404);
  // The host can start a fresh battle straight away.
  assert.equal((await call("friends/challenge", { name: names[1], mode: "rental" }, tokens[0])).status, 200);
});

test("the host cancels a singles battle in progress: both are free, with no record or reward", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["CxMidA", "CxMidB"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("friends/challenge", { name: names[1], mode: "rental" }, tokens[0]);
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/accept`, {}, tokens[1])).status, 200);
  const started = await call(`rooms/${room.data.id}/accept`, {}, tokens[0]);
  assert.equal(started.data.started, true, JSON.stringify(started.data));
  // The guest cannot cancel it; the host can.
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[1])).status, 403);
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[0])).status, 200);
  const note = (await roomsOf(srv, tokens[1])).find((r) => r.id === room.data.id);
  assert.equal(note.cancelled, true);
  assert.equal(note.cancelledMidBattle, true);
  assert.equal(note.battle, null);
  assert.notEqual((await call(`rooms/${room.data.id}/move`, { choice: "move 1" }, tokens[1])).status, 200, "the battle is gone");
  await call(`rooms/${room.data.id}/leave`, {}, tokens[1]);
  const me = await call("me", undefined, tokens[1]);
  assert.equal(me.status, 200);
  assert.equal(me.data.friendRecords?.[names[0]], undefined, "no win or loss recorded");
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[0])).status, 404, "already gone");
  // Neither trainer is stuck: both can open another battle.
  assert.equal((await call("friends/challenge", { name: names[0], mode: "rental" }, tokens[1])).status, 200);
});

test("the host cancels a triples room; a guest leaving only removes themselves", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["CxF1", "CxF2", "CxF3"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("ffa", { opponents: [names[1], names[2]], mode: "rental" }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 200);
  // A guest leaving does not close the room for the others.
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[1])).status, 200);
  assert.ok((await roomsOf(srv, tokens[0])).some((r) => r.id === room.data.id && !r.names.includes(names[1])));
  assert.ok((await roomsOf(srv, tokens[1])).some((r) => r.id === room.data.id && !r.cancelled), "still invited");
  assert.equal((await call("rooms/join", { code: room.data.id }, tokens[1])).status, 200);
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[1])).status, 403);
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[0])).status, 200);
  for (const token of tokens.slice(1)) {
    const note = (await roomsOf(srv, token)).find((r) => r.id === room.data.id);
    assert.equal(note?.cancelled, true, "everyone who was in or invited is told");
    assert.equal((await call(`rooms/${room.data.id}/decline`, {}, token)).status, 204);
    assert.deepEqual(await roomsOf(srv, token), []);
  }
  assert.deepEqual(await roomsOf(srv, tokens[0]), []);
});

test("a finished battle cannot be cancelled", { timeout: 60000 }, async (t) => {
  const srv = await server(t), names = ["CxEndA", "CxEndB"];
  const tokens = await trainers(srv, names);
  const { call } = srv;
  const room = await call("friends/challenge", { name: names[1], mode: "rental" }, tokens[0]);
  await call("rooms/join", { code: room.data.id }, tokens[1]);
  await call(`rooms/${room.data.id}/accept`, {}, tokens[1]);
  await call(`rooms/${room.data.id}/accept`, {}, tokens[0]);
  assert.equal((await call(`rooms/${room.data.id}/leave`, {}, tokens[1])).status, 200, "forfeit ends it");
  assert.equal((await call(`rooms/${room.data.id}/cancel`, {}, tokens[0])).status, 409);
});
