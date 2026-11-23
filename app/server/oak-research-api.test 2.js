import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("account Oak research, candy EVs and Ability Pills enforce ownership and persist", async (t) => {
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
      id: "a",
      species: "Rattata",
      level: 20,
      xp: 0,
      growthVersion: 1,
      ability: "Run Away",
      abilitySlot: 0,
    },
    {
      id: "b",
      species: "Raticate",
      level: 20,
      xp: 0,
      growthVersion: 1,
      heldItem: "oranberry",
    },
    { id: "c", species: "Pidgey", level: 5, favorite: true },
  ];
  p.teamIds = ["a"];
  p.items = { abilitypill: 1 };
  p.pokemonCandies = { Rattata: 2 }; // Keep old stock and earn two new candies.
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify(p),
    "HoennQA",
  );
  db.close();
  assert.equal((await call("oak/release", { ids: ["a"] })).status, 400);
  assert.equal((await call("oak/release", { ids: ["b", "c"] })).status, 400);
  const released = await call("oak/release", { ids: ["b"] });
  assert.equal(released.status, 200);
  assert.equal(released.data.researchCandyRate, 2);
  assert.equal(released.data.pokemonCandies.Rattata, 4);
  assert.equal(
    released.data.pokemonCandies.Rattata - p.pokemonCandies.Rattata,
    2,
  );
  assert.equal(released.data.items.oranberry, 1);
  assert.equal((await call("oak/release", { ids: ["b"] })).status, 400);
  assert.equal(
    (await call("pokemon/candy", { id: "c", stat: "atk", quantity: 1 })).status,
    400,
  );
  const trained = await call("pokemon/candy", {
    id: "a",
    stat: "atk",
    quantity: 3,
  });
  assert.equal(trained.status, 200);
  assert.equal(trained.data.party[0].evs.atk, 12);
  const pill = await call("items/candy", { id: "a", item: "abilitypill" });
  assert.equal(pill.status, 200);
  assert.equal(pill.data.party[0].ability, "Guts");
  assert.equal(
    (await call("items/candy", { id: "a", item: "abilitypill" })).status,
    400,
  );
  const read = await call("me");
  assert.equal(read.data.party.length, 2);
  assert.equal(read.data.party[0].evs.atk, 12);
  assert.equal(read.data.party[0].ability, "Guts");
  assert.equal(read.data.pokemonCandies.Rattata, 1);
  const stored = new DatabaseSync(join(dir, "game.sqlite"));
  const saved = JSON.parse(
    stored.prepare("SELECT data FROM users WHERE name=?").get("HoennQA").data,
  );
  stored.close();
  assert.equal(saved.party[0].evs.atk, 12);
  assert.equal(saved.party[0].ability, "Guts");
});
