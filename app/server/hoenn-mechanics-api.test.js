import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("account Hoenn items and special evolutions validate authoritative state and persist exactly once", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-hoenn-mechanics-"));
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
  p.regionsOpen = ["johto", "hoenn"];
  p.regionChampions = ["hoenn"];
  p.party = [
    {
      id: "fish",
      species: "Feebas",
      region: "hoenn",
      level: 5,
      xp: 0,
      beauty: 160,
    },
    { id: "bug", species: "Nincada", region: "hoenn", level: 19, xp: 0 },
  ];
  p.teamIds = ["fish", "bug"];
  p.items = { beautytreat: 2, rarecandy: 2 };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify(p),
    "HoennQA",
  );
  db.close();
  const feed = await call("items/candy", {
    id: "fish",
    item: "beautytreat",
    quantity: 1,
    beauty: 255,
  });
  assert.equal(feed.status, 200);
  assert.equal(feed.data.party.find((c) => c.id === "fish").beauty, 200);
  const before = (await call("me")).data;
  const reject = await call("items/candy", {
    id: "bug",
    item: "beautytreat",
    quantity: 1,
  });
  assert.equal(reject.status, 400);
  assert.equal(
    (await call("me")).data.items.beautytreat,
    before.items.beautytreat,
  );
  const evolve = await call("items/candy", {
    id: "fish",
    item: "rarecandy",
    quantity: 1,
  });
  assert.equal(evolve.status, 200);
  assert.equal(
    evolve.data.party.find((c) => c.id === "fish").species,
    "Milotic",
  );
  const split = await call("items/candy", {
    id: "bug",
    item: "rarecandy",
    quantity: 1,
  });
  assert.equal(split.status, 200);
  assert.equal(split.data.party.find((c) => c.id === "bug").species, "Ninjask");
  assert.equal(
    split.data.party.filter((c) => c.species === "Shedinja").length,
    1,
  );
  const again = (await call("me")).data;
  assert.equal(again.party.filter((c) => c.species === "Shedinja").length, 1);
  assert.equal(again.items.rarecandy, 0);
});
