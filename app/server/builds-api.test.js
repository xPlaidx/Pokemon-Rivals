import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { giveThree } from "./test-support/friend-team.js";

test("builds are saved on the account and worn in a friend battle without changing the Pokémon", { timeout: 60000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-builds-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local account server startup timed out")), 15000);
    child.once("error", (e) => { clearTimeout(timer); reject(e); });
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const names = ["BuildAlice", "BuildBob"];
  const tokens = [];
  for (const name of names) tokens.push((await call("auth", { name, email: `${name}@example.test`, password: "testing-password-123", register: true })).data.token);
  const idsOf = giveThree(dir, names);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const [i, name] of names.entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = [names[1 - i]];
    p.items = { ...p.items, liechiberry: 1 };
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  }
  db.close();
  const [a, b] = tokens;
  const me = (await call("me", undefined, a)).data;
  const mon = me.party.find((c) => c.id === idsOf("BuildAlice")[0]);
  const moves = ownedMoves(mon);
  // Saving a build needs an item you own and moves the Pokémon knows.
  const bad = await call("builds/save", { pokemonId: mon.id, item: "masterball", moves }, a);
  assert.equal(bad.status, 400);
  const saved = await call("builds/save", { pokemonId: mon.id, name: "Berry", item: "liechiberry", moves: moves.slice(0, 1) }, a);
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const build = saved.data.builds[0];
  assert.equal(build.item, "liechiberry");
  const team = await call("buildteams/save", { name: "Squad", slots: [{ pokemonId: mon.id, buildId: build.id }] }, a);
  assert.equal(team.data.buildTeams.length, 1);
  // A friend battle can bring the build; a build for a Pokémon that is not on the team is refused.
  const refused = await call("friends/challenge", { name: names[1], mode: "owned", style: "singles", team: idsOf("BuildAlice"), source: "collection", builds: { nobody: build.id } }, a);
  assert.equal(refused.status, 400);
  const room = await call("friends/challenge", { name: names[1], mode: "owned", style: "singles", team: idsOf("BuildAlice"), source: "collection", builds: { [mon.id]: build.id } }, a);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  await call("rooms/join", { code: room.data.id }, b);
  const accepted = await call(`rooms/${room.data.id}/accept`, { team: idsOf("BuildBob"), source: "collection", style: "singles" }, b);
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  const live = (await call("rooms", undefined, a)).data.find((r) => r.id === room.data.id);
  assert.ok(live.battle, "the battle starts");
  // The battle shows the build's move only, and the Pokémon and Bag are unchanged.
  const lead = live.battle.request.side.pokemon[0];
  assert.equal(lead.item, "liechiberry");
  assert.equal(live.battle.request.active[0].moves.length, 1);
  const after = (await call("me", undefined, a)).data;
  assert.equal(after.party.find((c) => c.id === mon.id).heldItem ?? null, mon.heldItem ?? null);
  assert.deepEqual(ownedMoves(after.party.find((c) => c.id === mon.id)), moves);
  assert.equal(after.items.liechiberry, 1);
  // Deleting the build clears it from the team.
  const gone = await call("builds/delete", { id: build.id }, a);
  assert.equal(gone.data.buildTeams[0].slots[0].buildId, null);
});
