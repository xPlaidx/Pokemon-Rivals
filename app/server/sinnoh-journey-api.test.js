import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import {
  setup,
  battleChoice,
} from "./test-support/sinnoh-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { nextGoal } from "../shared/next-goal.js";
import { trainerList, trainerStatus } from "../shared/trainers.js";
import { levelCapIn } from "../shared/region-progress.js";

test("authoritative account completes Sinnoh, rejects skips and recovers a League retry across server restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-sinnoh-journey-"));
  let child, base, token;
  async function stop() {
    if (child && child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
  }
  async function start() {
    child = spawn(process.execPath, ["server/index.js"], {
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
    base = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Server startup timed out")),
        15000,
      );
      child.once("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
      child.stdout.on("data", (d) => {
        const match = String(d).match(/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(`http://127.0.0.1:${match[1]}/api/`);
        }
      });
    });
  }
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  await start();
  async function call(path, body) {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  }
  async function ok(path, body) {
    const r = await call(path, body);
    assert.equal(r.status, 200, `${path}: ${JSON.stringify(r.data)}`);
    return r.data;
  }
  token = (
    await ok("auth", {
      name: "JourneyQA",
      email: "sinnoh-journey@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).token;
  assert.ok(token);
  const seeded = setup(), oldBadges = seeded.oldBadges;
  const fixture = JSON.parse(seeded.store.getItem(GUEST_KEY)).player;
  // Seed only the pre-Sinnoh history and QA team. Every Sinnoh win below is earned
  // via the real HTTP move endpoint and server engine, never by writing progress.
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  const stored = JSON.parse(
    db.prepare("SELECT data FROM users WHERE name=?").get("JourneyQA").data,
  );
  Object.assign(stored, fixture);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(
    JSON.stringify(stored),
    "JourneyQA",
  );
  db.close();
  const closed = await ok("me");
  assert.equal(
    (await call("trainer/battle", { id: "rival-sinnoh-1" })).status,
    400,
  );
  assert.equal((await ok("me")).tickets, closed.tickets);
  let p = await ok("region/open", {
    region: "sinnoh",
    starter: "Chimchar",
    level: 100,
    shiny: true,
  });
  assert.equal(p.party.find((c) => c.species === "Chimchar").level, 5);
  const visited = [];
  let retried = false,
    restarted = false,
    turns = 0;
  for (let step = 0; step < 160; step++) {
    const goal = nextGoal(p);
    if (goal.kind === "dex") break;
    if (goal.kind === "league" && !p.leagueRun?.active) {
      const tickets = p.tickets;
      p = await ok("league/start", {});
      assert.equal(p.tickets, tickets - 1);
      assert.equal(
        (await call("trainer/battle", { id: "champion-sinnoh", step: 4 }))
          .status,
        400,
      );
      assert.equal((await ok("me")).tickets, p.tickets);
    } else if (!p.leagueRun?.active && !p.gymRun?.active) {
      const healed = await call("center/heal", {});
      if (healed.status === 200) p = await ok("me");
      else assert.match(JSON.stringify(healed), /full strength/);
    }
    const opponent = trainerList(p, goal.area).find(
      (t) => t.state === "ready" && !t.rematch,
    );
    assert.ok(opponent, JSON.stringify(goal));
    let b = (
      await ok("trainer/battle", {
        id: opponent.id,
        party: [{ species: "Magikarp", level: 1 }],
      })
    ).battle;
    if (opponent.id === "sinnoh-aaron" && !retried) {
      const tickets = p.tickets;
      await ok("flee", {});
      p = await ok("me");
      assert.equal(p.leagueRun.active, false);
      assert.equal(p.leagueRun.outcome, "lost");
      assert.equal(p.tickets, tickets);
      assert.equal(
        (await call("trainer/battle", { id: "sinnoh-bertha" })).status,
        400,
      );
      retried = true;
      continue;
    }
    const tickets = p.tickets;
    for (let turn = 0; !b.ended && turn < 400; turn++) {
      const result = await ok("move", {
        choice: battleChoice(b),
        winner: "JourneyQA",
      });
      b = result.battle;
      p = result.player;
      turns++;
    }
    assert.equal(b.winner, "JourneyQA", opponent.id);
    visited.push(opponent.id);
    assert.deepEqual(
      p.badges.filter((id) => oldBadges.includes(id)),
      oldBadges,
    );
    if (opponent.kind === "elite") assert.equal(p.tickets, tickets);
    if (opponent.id === "sinnoh-aaron" && !restarted) {
      const conditions = p.party.map((c) => c.cond);
      await stop();
      await start();
      p = await ok("me");
      assert.equal(p.leagueRun.active, true);
      assert.equal(p.leagueRun.region, "sinnoh");
      assert.equal(p.leagueRun.step, 1);
      assert.equal(p.tickets, tickets);
      assert.deepEqual(
        p.party.map((c) => c.cond),
        conditions,
      );
      restarted = true;
    }
  }
  const { roadTrainersLeft } = await import("../shared/trainers.js");
  assert.deepEqual(roadTrainersLeft(p, "sinnoh"), []);
  assert.ok(visited.length >= 65);
  assert.ok(retried && restarted);
  assert.ok(p.regionChampions.includes("sinnoh"));
  assert.equal(levelCapIn(p, "sinnoh"), 100);
  assert.equal(trainerStatus(p, "champion-sinnoh").state, "done");
  const rewards = JSON.stringify([
    p.items,
    p.money,
    p.tickets,
    p.trainerBattles,
  ]);
  assert.equal(
    (await call("trainer/battle", { id: "champion-sinnoh" })).status,
    400,
  );
  assert.equal(
    (await call("region/open", { region: "sinnoh", starter: "Piplup" })).status,
    400,
  );
  p = await ok("me");
  assert.equal(
    JSON.stringify([p.items, p.money, p.tickets, p.trainerBattles]),
    rewards,
  );
  console.log(
    `Sinnoh account journey: ${visited.length} actual wins, ${turns} turns, League forfeit/retry and server restart.`,
  );
});
