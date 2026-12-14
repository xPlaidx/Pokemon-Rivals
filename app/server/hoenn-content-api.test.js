import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

import { ensureResearch } from "../shared/research-quests.js";
import { regionBadges } from "../shared/region-progress.js";
import { catalog } from "../shared/game-data.js";
import { HOENN_PROJECTS } from "../shared/hoenn-research.js";
import { gameWeek } from "../shared/reset-clock.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
test("account Hoenn investigations preserve region, spend tickets, and retain repeat legendary catches", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-hoenn-content-"));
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
  const before = (await call("me")).data;
  assert.equal(
    (await call("quests/encounter", { id: "regirock" })).status,
    400,
  );
  assert.equal((await call("me")).data.tickets, before.tickets);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const p = JSON.parse(
    db.prepare("SELECT data FROM users WHERE name=?").get("HoennQA").data,
  );
  p.regionsOpen = ["johto", "hoenn"];
  p.currentRegion = "kanto";
  p.regionChampions = ["johto"];
  p.trainerBattles = {
    trainers: {},
    rival: { done: ["champion", "champion-johto"] },
  };
  p.badges = regionBadges("hoenn")
    .slice(0, 7)
    .map((b) => b.id);
  p.tickets = 5;
  p.master = 2;
  p.party.push({ id: "old-regirock", species: "Regirock", level: 40, xp: 0, shiny: false },
    { id: "old-shiny-regirock", species: "Regirock", level: 40, xp: 0, shiny: true });
  ensureResearch(p);
  const s = p.quests.legends.regirock;
  s.discovered = true;
  s.firstClaimed = true;
  s.caughtCount = 2;
  s.progress = { visits: 2, typedDefeats: 5, activeClears: 1 };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify(p),
    "HoennQA",
  );
  db.close();
  const encounter = await call("quests/encounter", {
    id: "regirock",
    species: "Rayquaza",
    level: 100,
    region: "kanto",
  });
  assert.equal(encounter.status, 200);
  assert.equal(encounter.data.player.encounter.species, "Regirock");
  assert.equal(encounter.data.player.encounter.level, 40);
  assert.equal(encounter.data.player.encounter.region, "hoenn");
  assert.equal(encounter.data.player.tickets, 4);
  assert.equal(
    (await call("quests/encounter", { id: "regirock" })).status,
    409,
  );
  assert.equal((await call("me")).data.tickets, 4);
  const saved = (await call("me")).data;
  assert.equal(saved.encounter.legendaryQuest, "regirock");
  assert.equal(saved.quests.legends.regirock.attempts, 1);

  const first = await call("catch", { ball: "master" });
  assert.equal(first.status, 200);
  assert.match(first.data.message, /Added to your collection/);
  assert.equal(first.data.player.quests.legends.regirock.caughtCount, 3);
  assert.equal(first.data.player.quests.legends.regirock.chain, saved.encounter.shiny ? 0 : 1);
  assert.equal((await call("quests/encounter", { id: "regirock" })).status, 200);

  const replay = await call("catch", { ball: "master", huntRewards: true });
  assert.equal(replay.status, 200);
  assert.ok(replay.data.caught.id, "authoritative catch receipt");
  assert.match(replay.data.message, /saved for the end of your hunt/);
  const bank = replay.data.player.huntRewardBank;
  assert.ok(bank?.id);
  assert.ok(bank.amounts.money > 0);
  assert.equal(replay.data.player.pokemonCandies.Regirock, 1);
  assert.equal((await call("me")).data.huntRewardBank.id, bank.id);
  const settled = await call("hunt/finish", { id: bank.id });
  assert.equal(settled.status, 200);
  assert.equal(settled.data.huntRewardBank ?? null, null);
  assert.equal(settled.data.money, replay.data.player.money + bank.amounts.money);
  assert.equal((await call("hunt/finish", { id: bank.id })).data.money, settled.data.money);
  const reloaded = (await call("me")).data;
  const copies = reloaded.party.filter((c) => c.species === "Regirock");
  assert.equal(copies.length, 4);
  assert.equal(new Set(copies.map((c) => c.id)).size, 4);
  assert.equal(reloaded.quests.legends.regirock.caughtCount, 4);
  assert.equal(reloaded.pokemonCandies.Regirock, 2);

  await t.test("account Mart ignores old Soul Dew weekly stock records", async () => {
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    try {
      const player = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("HoennQA").data);
      player.badges = regionBadges("hoenn").map((badge) => badge.id);
      player.trainer.xp = trainerThreshold(100);
      player.pokedex.caught = Object.values(catalog.pokemon).slice(0, 200).map((species) => species.id);
      player.money = 50000;
      player.items.souldew = 1;
      player.mart = { bought: { [`souldew:${gameWeek()}`]: 1 } };
      player.oak.projects = Object.fromEntries(HOENN_PROJECTS.map((project) => [project.id, project.cost]));
      db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(player), "HoennQA");
    } finally {
      db.close();
    }
    const buy = (quantity) => call("mart/buy", { item: "souldew", quantity });
    assert.equal((await buy(2)).status, 200);
    assert.equal((await buy(1)).status, 200);
    const saved = (await call("me")).data;
    assert.equal(saved.items.souldew, 4);
    assert.equal(saved.money, 20000);
  });
});
