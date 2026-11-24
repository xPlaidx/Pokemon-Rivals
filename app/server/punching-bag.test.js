import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import {
  ITEMS,
  PROJECTS,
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
// These cover the Poké Mart sale of the EV tools; once the Tower is open they are Battle Tower prizes (see battle-tower.test.js).
process.env.RIVALS_TOWER_LIVE = "0";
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
test("Punching Bag research costs 4000 RP after vitamins, grants one once, and unlocks 20000 replacements", () => {
  const p = player();
  p.items = {};
  p.oak.projects.vitamins = 0;
  const project = PROJECTS.find((g) => g.id === "evreset");
  assert.match(projectLock(p, project), /Vitamin research/);
  assert.throws(() => buyItem(p, "punchingbag"), /Not on sale/);
  p.oak.projects.vitamins = 2400;
  assert.equal(projectLock(p, project), null);
  for (let n = 0; n < 16; n++)
    donateResearch(p, { id: "evreset", amount: 250 });
  assert.equal(p.research, 0);
  assert.equal(projectReady(p, "evreset"), true);
  ensureItems(p);
  assert.equal(p.items.punchingbag, 1);
  ensureItems(p);
  assert.equal(p.items.punchingbag, 1);
  assert.equal(martLock(p, "punchingbag"), null);
  assert.equal(MART.punchingbag.price, 20000);
  buyItem(p, "punchingbag");
  assert.equal(p.money, 20000);
  assert.equal(p.items.punchingbag, 2);
  buyItem(p, "punchingbag");
  assert.equal(p.money, 0);
  assert.throws(() => buyItem(p, "punchingbag"), /enough money/);
  assert.equal(p.items.punchingbag, 3);
});
test("one Punching Bag clears every EV and preserves identity, level, XP, IVs, nature and friendship", () => {
  const p = player(),
    c = p.party[0],
    before = structuredClone(c);
  assert.ok(hasEVs(c));
  useGrowthItem(p, "a", "punchingbag");
  assert.deepEqual(c.evs, Object.fromEntries(STAT_KEYS.map((k) => [k, 0])));
  assert.deepEqual({ ...c, evs: before.evs }, before);
  assert.equal(p.items.punchingbag, 1);
  assert.equal(
    valuesFor(c, dex).stats.atk,
    valuesFor({ ...before, evs: {} }, dex).stats.atk,
  );
  assert.throws(() => useGrowthItem(p, "a", "punchingbag"), /zero EVs/);
  assert.equal(p.items.punchingbag, 1);
});
test("invalid quantity, unavailable target and missing stock never consume Punching Bags or reset EVs", () => {
  for (const quantity of [0, 2, -1, 1.5, "1"]) {
    const p = player(),
      before = structuredClone(p.party[0]);
    assert.throws(
      () => useGrowthItem(p, "a", "punchingbag", quantity),
      /one Punching Bag/,
    );
    assert.deepEqual(p.party[0], before);
    assert.equal(p.items.punchingbag, 2);
  }
  const p = player();
  p.items.punchingbag = 0;
  assert.throws(() => useGrowthItem(p, "a", "punchingbag"), /do not own/);
  assert.ok(hasEVs(p.party[0]));
  p.items.punchingbag = 2;
  assert.throws(
    () => useGrowthItem(p, "foreign", "punchingbag"),
    /owned Pokémon/,
  );
  p.idleExpedition = { team: [{ ...p.party[0] }], away: ["a"] };
  assert.throws(() => useGrowthItem(p, "a", "punchingbag"), /available/);
  assert.ok(hasEVs(p.party[0]));
  assert.equal(p.items.punchingbag, 2);
});
test("EV reset clamps HP to its new maximum without healing, reviving or resetting recovery/status/PP", () => {
  for (const species of ["Pikachu", "Shedinja"])
    for (const hp of [0, 1, 999]) {
      const p = player(),
        c = p.party[0];
      c.species = species;
      c.cond = {
        hp,
        maxhp: valuesFor(c, dex).stats.hp,
        at: 12345,
        pp: { tackle: 2 },
        status: "par",
        statusUntil: 99999,
      };
      const before = structuredClone(c.cond);
      useGrowthItem(p, "a", "punchingbag");
      assert.equal(c.cond.maxhp, valuesFor(c, dex).stats.hp);
      assert.equal(c.cond.hp, Math.min(hp, c.cond.maxhp));
      assert.deepEqual(
        { ...c.cond, hp: before.hp, maxhp: before.maxhp },
        before,
      );
      if (hp === 0) assert.equal(conditionNow(c, 12345, dex).hp, 0);
    }
});
test("legacy zero-EV Pokémon cannot waste a bag and boxed Pokémon can use one", () => {
  const p = player();
  delete p.party[0].evs;
  assert.throws(() => useGrowthItem(p, "a", "punchingbag"), /zero EVs/);
  assert.equal(p.items.punchingbag, 2);
  p.party.push({
    id: "boxed",
    species: "Bulbasaur",
    level: 100,
    evs: { spe: 252 },
  });
  useGrowthItem(p, "boxed", "punchingbag");
  assert.equal(hasEVs(p.party[1]), false);
  assert.equal(p.items.punchingbag, 1);
});
test("Guest item use persists EV reset and consumed stock across reload", () => {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) || null,
      setItem: (k, v) => map.set(k, v),
    };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const save = JSON.parse(storage.getItem(GUEST_KEY));
  save.player.party[0].evs = { atk: 252, spe: 252, hp: 6 };
  save.player.items = { punchingbag: 1 };
  storage.setItem(GUEST_KEY, JSON.stringify(save));
  const result = client.api("items/candy", {
    id: save.player.party[0].id,
    item: "punchingbag",
  });
  assert.equal(hasEVs(result.party[0]), false);
  assert.equal(result.items.punchingbag, 0);
  const reload = createGuestClient(storage).api("me");
  assert.equal(hasEVs(reload.party[0]), false);
  assert.equal(reload.items.punchingbag, 0);
});
test("account buying and using Punching Bag validate server stock, price and target EVs", async (t) => {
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
    items: {},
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
  for (let n = 0; n < 16; n++)
    assert.equal(
      (await call("lab/donate", { id: "evreset", amount: 250 })).status,
      200,
    );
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
  p = (await call("mart/buy", { item: "punchingbag", quantity: 1, price: 1 }))
    .data;
  assert.equal(p.money, 20000);
  assert.equal(p.items.punchingbag, 1);
  assert.equal(
    (await call("items/candy", { item: "punchingbag", id: "a" })).status,
    400,
  );
  p = (await call("me")).data;
  assert.equal(p.items.punchingbag, 1);
  assert.equal(hasEVs(p.party[0]), false);
});
