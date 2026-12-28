import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

test("hundreds of Pokémon can be released or gathered from in one request", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-large-release-"));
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
  token = (await call("auth", { name: "BulkQA", email: "bulk@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("BulkQA").data);
  const extra = Array.from({ length: 600 }, () => ({ id: randomUUID(), species: "Rattata", level: 5 }));
  extra[0].heldItem = "oranberry";
  extra[1].favorite = true;
  p.party = [{ id: "keep", species: "Rattata", level: 5 }, ...extra];
  p.teamIds = ["keep"];
  delete p.boxSlots;
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), "BulkQA");
  db.close();
  const ids = extra.map((c) => c.id);
  assert.ok(JSON.stringify({ ids }).length > 20000);
  assert.equal((await call("items/gather", { ids })).status, 200);
  const before = (await call("me")).data;
  const protectedBatch = await call("pokemon/release", { ids, closeGaps: true, protectFavorites: true });
  assert.equal(protectedBatch.status, 400);
  assert.match(protectedBatch.data.error, /Unstar favorites/);
  const after = (await call("me")).data;
  const roster = (state) => state.party.map(({ id, favorite, heldItem, species, level }) => ({ id, favorite, heldItem, species, level }));
  assert.deepEqual(roster(after), roster(before));
  assert.deepEqual(after.teamIds, before.teamIds);
  assert.deepEqual(after.boxSlots, before.boxSlots);
  assert.deepEqual(after.items, before.items);
  assert.deepEqual(after.pokemonCandies, before.pokemonCandies);
  const released = await call("pokemon/release", { ids, closeGaps: true, protectFavorites: false });
  assert.equal(released.status, 200, released.data.error);
  assert.deepEqual(released.data.party.map((c) => c.id), ["keep"]);
});
