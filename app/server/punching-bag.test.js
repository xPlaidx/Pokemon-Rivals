import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import {
  ITEMS,
  PROJECTS,
  PROJECT_BONUS,
  projectLock,
  projectReady,
  donateResearch,
  ensureItems,
  useGrowthItem,
  hasEVs,
} from "../shared/items.js";
import { buyItem, martLock, MART } from "../shared/mart.js";
import { STAT_KEYS } from "../shared/individuals.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { conditionNow } from "../shared/condition.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { KANTO_DEX_IDS } from "../shared/kanto-dex.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const dex = Dex.mod("gen3");
function player() {
  return {
    name: "TrainingQA",
    trainer: { xp: trainerThreshold(18) },
    badges: ["boulder", "cascade"],
    pokedex: { caught: [...KANTO_DEX_IDS].slice(0, 30), seen: [] },
    party: [
      {
        id: "a",
        species: "Pikachu",
        level: 50,
        xp: 123,
        ivs: { hp: 21, atk: 9 },
        nature: "Jolly",
        friendship: 123,
        evs: { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 10 },
      },
    ],
    teamIds: ["a"],
    items: { punchingbag: 2 },
    money: 40000,
    research: 4000,
    oak: {
      projects: {
        supplies: PROJECTS.find((p) => p.id === "supplies").cost,
        vitamins: 2400,
      },
      trades: {},
    },
  };
}
test("Punching Bag research is gone: the Mart does not sell the Bag and it cannot be funded", () => {
  const p = player();
  p.items = {};
  assert.equal(PROJECTS.find((g) => g.id === "evreset"), undefined);
  assert.equal(PROJECT_BONUS.evreset, undefined);
  assert.throws(() => donateResearch(p, { id: "evreset", amount: 250 }), /Choose a project/);
  assert.equal(martLock(p, "punchingbag"), "Now a Battle Tower prize");
  assert.throws(() => buyItem(p, "punchingbag"), /Not on sale|doesn't sell/);
});
test("points left in an unfinished Punching Bag research come back once; a finished one is not refunded", () => {
  const p = player();
  p.items = {};
  p.research = 100;
  p.oak.projects.evreset = 1500;
  ensureItems(p);
  ensureItems(p);
  assert.equal(p.research, 1600);
  assert.equal(p.oak.projects.evreset, undefined);
  const done = player();
  done.items = {};
  done.research = 100;
  done.oak.projects.evreset = 4000;
  done.oak.bonuses = { evreset: true };
  ensureItems(done);
  assert.equal(done.research, 100);
});
test("account use of a Punching Bag validates server stock and target EVs, and the Mart refuses to sell it", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-punching-bag-"));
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
    return { status: r.status, data: await r.json() };
  };
  token = (
    await call("auth", {
      name: "PunchQA",
      email: "punch@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  t.after(() => db.close());
  const stored = JSON.parse(
      db.prepare("SELECT data FROM users WHERE name=?").get("PunchQA").data,
    ),
    fixture = player();
  Object.assign(stored, {
    ...fixture,
    name: "PunchQA",
    items: { punchingbag: 1 },
    trainerId: stored.trainerId,
    starterPending: false,
    rivalPending: false,
  });
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify(stored),
    "PunchQA",
  );
  assert.equal(
    (await call("mart/buy", { item: "punchingbag", quantity: 1, price: 1 }))
      .status,
    400,
  );
  assert.equal((await call("lab/donate", { id: "evreset", amount: 250 })).status, 400);
  let p = (await call("me")).data;
  assert.equal(p.items.punchingbag, 1);
  const used = await call("items/candy", { item: "punchingbag", id: "a" });
  assert.equal(used.status, 200);
  assert.equal(hasEVs(used.data.party[0]), false);
  assert.equal(used.data.items.punchingbag, 0);
  assert.equal(
    (await call("items/candy", { item: "punchingbag", id: "a" })).status,
    400,
  );
  p = (await call("me")).data;
  assert.equal(p.items.punchingbag, 0);
  assert.equal(hasEVs(p.party[0]), false);
});
