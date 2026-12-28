import { totalExperience } from "../shared/pokemon-growth.js";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, scryptSync } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
test("persistent accounts, authoritative battles, private rentals and reward settlement", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-api-"));
  const password = "testing-password-123";
  const database = join(dir, "game.sqlite");
  const legacySave = JSON.stringify({ name: "Legacy", tickets: 4, party: [] });
  const legacySalt = "legacy-salt";
  {
    const db = new DatabaseSync(database);
    db.exec("PRAGMA journal_mode=WAL; CREATE TABLE users(name TEXT PRIMARY KEY,salt TEXT,hash TEXT,data TEXT)");
    db.prepare("INSERT INTO users VALUES (?, ?, ?, ?)").run(
      "Legacy", legacySalt, scryptSync(password, legacySalt, 64).toString("hex"), legacySave,
    );
    db.close();
  }
  let child, base;
  async function start(allowRegistration = false, mail = false) {
    child = spawn(process.execPath, [
      ...(mail ? ["--import", join(dir, "mock-brevo.mjs")] : []),
      "server/index.js",
    ], {
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: "0",
        RIVALS_HOST: "127.0.0.1",
        RIVALS_DATA_DIR: dir,
        RIVALS_TRUSTED_PROXY_IPS: "",
        RIVALS_TEST_REGISTRATION: allowRegistration ? "1" : "",
        RIVALS_EMAIL_CODES: mail ? "1" : "",
        RIVALS_OPEN_REGISTRATION: mail ? "1" : "",
        RIVALS_BREVO_VERIFY_TEMPLATE: "1",
        RIVALS_BREVO_RESET_TEMPLATE: "2",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    base = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Server startup timed out")),
        15000,
      );
      child.once("error", reject);
      child.once("exit", (code) => reject(Error("Server exited " + code)));
      child.stdout.on("data", (data) => {
        const m = String(data).match(/127\.0\.0\.1:(\d+)/);
        if (m) {
          clearTimeout(timer);
          resolve(`http://127.0.0.1:${m[1]}/api/`);
        }
      });
    });
  }
  async function stop() {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
  }
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  async function call(path, body, token, headers = {}) {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json(), headers: r.headers };
  }
  const registration = { name: "Alice", email: " Alice@Example.Test ", password, register: true };
  await start();
  assert.equal((await call("auth", registration)).status, 403);
  assert.match((await call("auth", { name: "Legacy", password })).data.token, /^[a-f0-9]{64}$/);
  {
    const db = new DatabaseSync(database, { readOnly: true });
    const row = db.prepare("SELECT data, email FROM users WHERE name = 'Legacy'").get();
    assert.equal(row.email, null);
    assert.equal(row.data, legacySave);
    db.close();
  }
  await stop();
  await start(true);
  for (const invalid of [
    { email: undefined },
    { email: "double..dot@example.test" },
    { email: "trainer@-example.test" },
    { email: "trainer\n@example.test" },
    { email: "trainer@éxample.test" },
    { name: ["Alice"] },
    { password: "short" },
    { starter: "Pikachu" },
    { register: "true" },
  ]) {
    assert.equal((await call("auth", { ...registration, ...invalid })).status, 400);
  }
  const created = await call("auth", registration);
  assert.equal(created.status, 200);
  const a = created.data.token;
  // Signing in works with the account's email address (any capitalisation) as well as the trainer name.
  {
    const byEmail = await call("auth", { email: " ALICE@example.test ", password, register: false });
    assert.equal(byEmail.status, 200);
    assert.match(byEmail.data.token, /^[a-f0-9]{64}$/);
    assert.equal((await call("auth", { email: "alice@example.test", password: "incorrect-password", register: false })).status, 401);
    assert.equal((await call("auth", { email: "nobody@example.test", password, register: false })).status, 401);
    assert.equal((await call("auth", { email: "not-an-email", password, register: false })).status, 400);
  }
  const duplicateEmail = await call("auth", { ...registration, name: "Different", email: "ALICE@example.test" });
  assert.equal(duplicateEmail.status, 409);
  assert.match(duplicateEmail.data.error, /email/);
  const duplicateName = await call("auth", { ...registration, email: "different@example.test" });
  assert.equal(duplicateName.status, 200, "trainers may share a name now");
  assert.match((await call("me", undefined, duplicateName.data.token)).data.name, /^Alice#\d{4}$/, "the later one gets a #number");
  const simultaneous = await Promise.all([
    call("auth", { ...registration, name: "First", email: "race@example.test" }),
    call("auth", { ...registration, name: "Second", email: "RACE@example.test" }),
  ]);
  assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [200, 409]);
  {
    const db = new DatabaseSync(database);
    assert.equal(db.prepare("SELECT email FROM users WHERE name = 'Alice'").get().email, "alice@example.test");
    assert.throws(
      () => db.prepare("INSERT INTO users(name, email) VALUES (?, ?)").run("SqlDuplicate", "Alice@Example.Test"),
      /UNIQUE constraint failed/,
    );
    db.close();
  }
  const b = (
    await call("auth", {
      name: "Bobby",
      email: "bobby@example.test",
      password,
      starter: "Squirtle",
      register: true,
    })
  ).data.token;
  assert.ok(a && b);
  assert.equal(
    (await call("box/name", { index: 0, name: "Kanto team" }, a)).data
      .boxNames[0],
    "Kanto team",
  );
  assert.equal(
    (await call("box/name", { index: 999, name: "invalid" }, a)).status,
    400,
  );
  assert.equal((await call("me", undefined, a)).data.boxNames[0], "Kanto team");
  assert.equal((await call("me")).status, 401);
  let p = (await call("me", undefined, a)).data;
  assert.equal(p.tickets, 7);
  assert.equal(p.party.length, 1);
  assert.equal(
    (await call("pokemon/name", { id: p.party[0].id, name: "Sprout" }, a)).data
      .party[0].nickname,
    "Sprout",
  );
  assert.equal(
    (await call("pokemon/name", { id: p.party[0].id, name: "Foreign" }, b))
      .status,
    400,
  );
  assert.equal(p.trainer.xp, 0);
  assert.deepEqual(p.pokedex.caught, [], "the placeholder partner is not in the Pokédex until the starter is chosen");
  {
    // Gym badges gate locations; this test is about approach levels, so give Alice them all.
    const db = new DatabaseSync(join(dir, "game.sqlite")),
      saved = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("Alice").data);
    saved.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(saved), "Alice");
    db.close();
  }
  for (const path of ["expedition", "idle/start"]) {
    const locked = await call(
      path,
      {
        region: "route-19",
        method: "super-rod",
        balls: 1,
        trainer: { xp: 999999 },
      },
      a,
    );
    assert.equal(locked.status, 400);
    assert.match(locked.data.error, /Trainer Lv/);
  }
  assert.equal((await call("me", undefined, a)).data.tickets, 7);

  assert.equal(
    (await call("party", { ids: [p.party[0].id], boxSlots: ["foreign"] }, a))
      .status,
    400,
  );
  assert.equal(
    (
      await call(
        "party",
        { ids: [p.party[0].id], boxSlots: Array(30).fill(null) },
        a,
      )
    ).data.boxSlots.length,
    720, // 30 boxes of 6 by 4
  );

  assert.equal((await call("track", { species: "Pikachu" }, a)).status, 400);
  assert.equal(
    (await call("track", { species: "Bulbasaur" }, a)).data.huntTarget,
    "Bulbasaur",
  );
  assert.equal((await call("research", { id: p.party[0].id }, a)).status, 410);
  assert.equal((await call("me", undefined, a)).data.research, 0);

  assert.equal((await call("party", { ids: ["invented"] }, a)).status, 400);
  assert.equal((await call("party", { ids: [] }, a)).status, 400);
  assert.equal((await call("expedition", { region: "fake" }, a)).status, 400);
  assert.equal((await call("me", undefined, a)).data.tickets, 7);
  const unavailableHunt = await call("expedition", { region: "forest" }, a);
  assert.equal(unavailableHunt.status, 400);
  assert.match(unavailableHunt.data.error, /Bulbasaur.*hunt is still saved/);
  const preservedHunt = await call("me", undefined, a);
  assert.equal(preservedHunt.data.huntTarget, "Bulbasaur");
  assert.ok(!preservedHunt.data.encounter);
  {
    const db = new DatabaseSync(database);
    const saved = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("Alice").data);
    saved.pokedex.caught.push("caterpie");
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(saved), "Alice");
    db.close();
  }
  assert.equal((await call("track", { species: "Caterpie" }, a)).data.huntTarget, "Caterpie");
  const wild = await call("expedition", { region: "forest" }, a);
  assert.equal(wild.status, 200);
  assert.equal(wild.data.player.tickets, 7); // active play is free
  assert.equal(wild.data.player.party[0].xp, 0);
  assert.equal(wild.data.battle.kind, "wild");
  assert.equal(wild.data.battle.opponent.species, "Caterpie");
  assert.equal(
    Object.values(wild.data.player.areaEncounters.counts["forest"]).reduce(
      (n, c) => n + c.active + c.idle,
      0,
    ),
    1,
  );
  assert.equal((await call("track", { species: "Bulbasaur" }, a)).status, 409);
  const stopHunt = await call("track", { species: null }, a);
  assert.equal(stopHunt.status, 200);
  assert.equal(stopHunt.data.huntTarget, null);
  assert.equal(stopHunt.data.encounter.id, wild.data.player.encounter.id);

  assert.equal((await call("expedition", { region: "forest" }, a)).status, 409);
  assert.equal(
    (await call("move", { choice: "move 99", damage: 999 }, a)).status,
    400,
  );
  assert.equal((await call("move", { choice: "move 2" }, a)).status, 200);
  const capture = await call("catch", { ball: "basic" }, a);
  assert.equal(capture.status, 200);
  assert.equal(capture.data.player.balls, 9);
  assert.ok(capture.data.message);
  // First catch of a species pays 30 research; another copy of one you own pays 15.
  const ownedSpecies = wild.data.player.party.some(
    (c) => c.species === wild.data.battle.opponent.species,
  );
  assert.equal(
    capture.data.player.research,
    capture.data.player.encounter ? 0 : ownedSpecies ? 15 : 30,
  );
  if (capture.data.battle) assert.ok(capture.data.player.encounter);
  else assert.equal(capture.data.player.encounter, null);
  await call("flee", {}, a);
  const itemFixtureDb = new DatabaseSync(join(dir, "game.sqlite"));
  const itemFixture = JSON.parse(
    itemFixtureDb.prepare("SELECT data FROM users WHERE name = ?").get("Alice")
      .data,
  );
  itemFixture.items.xattack = 1;
  itemFixtureDb
    .prepare("UPDATE users SET data = ? WHERE name = ?")
    .run(JSON.stringify(itemFixture), "Alice");
  itemFixtureDb.close();
  const room = (await call("rooms", { mode: "rental" }, a)).data;
  assert.equal(
    (await call(`rooms/${room.id}/accept`, {}, a)).data.started,
    false,
  );
  assert.equal((await call("rooms/join", { code: room.id }, b)).status, 200);
  assert.equal(
    (await call(`rooms/${room.id}/move`, { choice: "move 1" }, b)).status,
    400,
  );
  const started = (await call(`rooms/${room.id}/accept`, {}, b)).data;
  assert.equal(started.started, true);
  assert.equal(started.battle.self.level, 50);
  assert.equal(started.battle.request.side.name, "Bobby");
  assert.equal(started.battle.request.side.pokemon.length, 3);
  const ra = (await call("rooms", undefined, a)).data[0];
  assert.equal(ra.battle.request.side.name, "Alice");
  assert.ok(!ra.battle.log.some((x) => /\|-damage\|/.test(x)));
  assert.equal(
    (await call(`rooms/${room.id}/move`, { choice: "move 1" }, a)).status,
    200,
  );
  assert.equal(
    (await call(`rooms/${room.id}/move`, { choice: "move 1" }, a)).status,
    409,
  );
  const turn = (await call(`rooms/${room.id}/move`, { choice: "move 1" }, b))
    .data;
  assert.equal(turn.battle.turn, 2);
  const queuedItem = await call(
    `rooms/${room.id}/item`,
    { item: "xattack" },
    a,
  );
  assert.equal(queuedItem.status, 200);
  assert.equal(queuedItem.data.player.items.xattack, 1);
  assert.ok(
    !queuedItem.data.room.battle.log.some((line) =>
      line.includes("used X Attack"),
    ),
  );
  const itemTurn = await call(`rooms/${room.id}/move`, { choice: "move 1" }, b);
  assert.equal(itemTurn.status, 200);
  assert.ok(
    itemTurn.data.battle.events.some((e) => e.text === "Alice used X Attack!"),
  );
  assert.equal((await call("me", undefined, a)).data.items.xattack, 0);

  const beforeForfeit = (await call("me", undefined, a)).data;
  const beforeWin = (await call("me", undefined, b)).data;
  await call(`rooms/${room.id}/leave`, {}, a);
  const afterForfeit = (await call("me", undefined, a)).data;
  for (const key of ["tickets", "balls", "great", "research", "candies"])
    assert.equal(afterForfeit[key], beforeForfeit[key], `forfeit ${key}`);
  assert.deepEqual(
    afterForfeit.party.map((c) => [c.id, c.level, c.xp]),
    beforeForfeit.party.map((c) => [c.id, c.level, c.xp]),
  );
  // Friend battles are just for fun: the winner gets no tickets, balls or EXP.
  let reward = (await call("me", undefined, b)).data;
  assert.equal(reward.tickets, beforeWin.tickets);
  assert.equal(reward.balls, beforeWin.balls);
  assert.equal(reward.great, beforeWin.great);
  assert.equal(reward.party[0].xp, beforeWin.party[0].xp);
  assert.equal(reward.party[0].level, beforeWin.party[0].level);
  await call(`rooms/${room.id}/leave`, {}, a);
  assert.equal((await call("me", undefined, b)).data.tickets, beforeWin.tickets);
  await stop();
  const lifetime = 60 * 24 * 60 * 60 * 1000;
  const hashToken = (token) => createHash("sha256").update(token).digest("hex");
  const bHash = hashToken(b);
  const sessionDb = new DatabaseSync(database);
  t.after(() => sessionDb.close());
  const findSession = sessionDb.prepare("SELECT * FROM sessions WHERE token_hash = ?");
  const original = findSession.get(bHash);
  assert.equal(original.name, "Bobby");
  assert.equal(original.expires_at - original.last_used_at, lifetime);
  assert.ok(original.last_used_at >= original.created_at);
  assert.equal(findSession.get(b), undefined);
  sessionDb.prepare(`
    UPDATE sessions SET created_at = ?, last_used_at = ?, expires_at = ?
    WHERE token_hash = ?
  `).run(original.created_at - 86400000, original.last_used_at - 86400000, original.expires_at - 86400000, bHash);
  await start();
  assert.equal((await call("me", undefined, b)).status, 200);
  const renewed = findSession.get(bHash);
  assert.equal(renewed.created_at, original.created_at - 86400000);
  assert.ok(renewed.last_used_at > original.last_used_at - 86400000);
  assert.equal(renewed.expires_at - renewed.last_used_at, lifetime);
  const again = (await call("auth", { name: "Bobby", password })).data.token;
  assert.equal((await call("logout", {}, b)).status, 204);
  assert.equal(findSession.get(bHash), undefined);
  const expired = (await call("auth", { name: "Bobby", password })).data.token;
  const expiredHash = hashToken(expired);
  sessionDb.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").run(Date.now() - 1, expiredHash);
  assert.equal((await call("me", undefined, expired)).status, 401);
  assert.ok(findSession.get(expiredHash).expires_at < Date.now());
  reward = (await call("me", undefined, again)).data;
  assert.equal(reward.tickets, beforeWin.tickets);
  assert.equal(reward.party[0].xp, beforeWin.party[0].xp);
  assert.deepEqual(reward.friends, ["Alice"]);
  assert.equal((await call("me", undefined, b)).status, 401);
  const idle = await call(
    "idle/start",
    { region: "forest", balls: 5, great: 0, seed: 1, startedAt: 0 },
    again,
  );
  assert.equal(idle.status, 200);
  assert.equal(idle.data.tickets, beforeWin.tickets - 1);
  assert.equal(idle.data.balls, reward.balls - 5);
  assert.equal(idle.data.idleExpedition.seed, undefined);
  assert.ok(idle.data.idleExpedition.startedAt > 0);
  const deadline = idle.data.idleExpedition.endsAt;
  assert.equal(
    (await call("idle/start", { region: "forest" }, again)).status,
    400,
  );
  const manual = await call("expedition", { region: "forest" }, again);
  assert.equal(manual.status, 200);
  assert.equal(manual.data.player.tickets, beforeWin.tickets - 1);
  assert.equal(manual.data.player.idleExpedition.endsAt, deadline);
  await call("flee", {}, again);
  const elsewhere = await call("expedition", { region: "route-1" }, again);
  assert.equal(elsewhere.status, 200);
  assert.equal(elsewhere.data.player.idleExpedition.id, idle.data.idleExpedition.id);
  assert.equal(elsewhere.data.player.idleExpedition.endsAt, deadline);
  assert.equal(elsewhere.data.player.idleExpedition.region, "forest");
  assert.equal((await call("idle/start", { region: "route-1", balls: 0 }, again)).status, 409);
  await call("flee", {}, again);
  // Only test fixture state is time-shifted; clients cannot supply the clock/seed.
  const fixture = new DatabaseSync(join(dir, "game.sqlite"));
  const stored = JSON.parse(
    fixture.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data,
  );
  // A scheduled encounter wipes this weak team with hours still on the timer.
  const weak = { ...stored.idleExpedition.team[0], species: "Magikarp", level: 5, moves: ["splash"] };
  stored.idleExpedition.team = [weak];
  Object.assign(stored.party.find((c) => c.id === weak.id), weak);
  stored.idleExpedition.start[weak.id].hp = 1;
  stored.idleExpedition.seed = 1234;
  stored.idleExpedition.startedAt -= 600001;
  stored.idleExpedition.endsAt -= 600001;
  assert.ok(stored.idleExpedition.endsAt > Date.now());
  fixture
    .prepare("UPDATE users SET data=? WHERE name=?")
    .run(JSON.stringify(stored), "Bobby");
  fixture.close();
  await stop();
  await start();
  // Startup sweep must leave a fainted team away before its deadline.
  const waitingDb = new DatabaseSync(join(dir, "game.sqlite"));
  const waiting = JSON.parse(waitingDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data);
  assert.ok(waiting.idleExpedition);
  assert.equal(waiting.idleSummary, undefined);
  waiting.idleExpedition.startedAt -= 14400001;
  waiting.idleExpedition.endsAt -= 14400001;
  const returnTime = waiting.idleExpedition.endsAt;
  waitingDb.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(waiting), "Bobby");
  waitingDb.close();
  await stop();
  await start();
  // The due sweep returns the team, once, without an authenticated request.
  const settledDb = new DatabaseSync(join(dir, "game.sqlite"));
  const swept = JSON.parse(settledDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data);
  settledDb.close();
  assert.equal(swept.idleExpedition, null);
  assert.equal(swept.idleSummary.reason, "Party fainted");
  assert.equal(swept.idleSummary.encounters.length, 1);
  assert.equal(swept.idleSummary.endedAt, returnTime);
  assert.equal(findSession.get(expiredHash), undefined);
  assert.equal((await call("me", undefined, b)).status, 401);
  const resumed = (await call("auth", { name: "Bobby", password })).data.token;
  const completed = (await call("me", undefined, resumed)).data;
  assert.equal(completed.idleExpedition, null);
  assert.ok(completed.idleSummary.encounters.length > 0);
  assert.equal(completed.idleSummary.acknowledged, false);
  assert.equal(
    (await call("me", undefined, resumed)).data.research,
    completed.research,
  );
  assert.equal(
    (await call("idle/ack", { id: "foreign" }, resumed)).status,
    400,
  );
  assert.equal(
    (await call("idle/ack", { id: completed.idleSummary.id }, resumed)).data
      .idleSummary.acknowledged,
    true,
  );
  // Test-only roster fixture verifies six-member authority without adding account test endpoints.
  const rosterDb = new DatabaseSync(join(dir, "game.sqlite"));
  const rosterPlayer = JSON.parse(
    rosterDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data,
  );
  for (let i = 1; i < 6; i++)
    rosterPlayer.party.push({
      id: `qa-six-${i}`,
      species: "Pidgey",
      level: 65,
      xp: 0,
    });
  rosterPlayer.trainerBattles = { ...(rosterPlayer.trainerBattles || {}), rival: { done: ["champion"] } };
  rosterPlayer.teamIds = rosterPlayer.party.slice(-5).map((c) => c.id);
  rosterPlayer.teamIds.unshift(rosterPlayer.party[0].id);
  rosterDb
    .prepare("UPDATE users SET data=? WHERE name=?")
    .run(JSON.stringify(rosterPlayer), "Bobby");
  // Friend battles need three Pokémon each: Alice gets two more.
  const alicePlayer = JSON.parse(rosterDb.prepare("SELECT data FROM users WHERE name=?").get("Alice").data);
  alicePlayer.party = [0, 1, 2].map((i) => ({ ...alicePlayer.party[0], id: `alice-extra-${i}` }));
  alicePlayer.teamIds = alicePlayer.party.map((c) => c.id);
  rosterDb.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(alicePlayer), "Alice");
  rosterDb.close();
  const fullWild = await call("expedition", { region: "route-1" }, resumed);
  assert.equal(fullWild.status, 200);
  assert.equal(fullWild.data.battle.request.side.pokemon.length, 6);
  const six = await call("move", { choice: "switch 6" }, resumed);
  assert.equal(six.status, 200);
  assert.equal(six.data.battle.self.level, 65);
  await call("flee", {}, resumed);
  const beforeEmpty = (await call("me", undefined, resumed)).data.tickets;
  assert.equal(
    (await call("expedition", { region: "pewter-gym" }, resumed)).status,
    400,
  );
  assert.equal(
    (await call("me", undefined, resumed)).data.tickets,
    beforeEmpty,
  );
  // Trainer battles: the first fight is free, forfeiting counts as a loss with a short wait.
  const trainerStart = await call("trainer/battle", { id: "bug-catcher-rick" }, resumed);
  assert.equal(trainerStart.status, 200);
  assert.equal(trainerStart.data.battle.kind, "trainer");
  assert.equal(trainerStart.data.battle.opponent.trainer, "Bug Catcher Rick");
  assert.equal(
    (await call("trainer/battle", { id: "bug-catcher-sammy" }, resumed)).status,
    409,
  );
  await call("flee", {}, resumed);
  // No waiting after a loss: the same trainer can be challenged again at once.
  assert.equal(
    (await call("trainer/battle", { id: "bug-catcher-rick" }, resumed)).status,
    200,
  );
  await call("flee", {}, resumed);
  assert.equal(
    (await call("trainer/battle", { id: "champion" }, resumed)).status,
    400,
  );
  const challenger = (await call("auth", { name: "Alice", password })).data
    .token;
  const teamOf = async (token) => (await call("me", undefined, token)).data.teamIds.slice(0, 3);
  const owned = (await call("rooms", { mode: "owned", team: await teamOf(resumed) }, resumed)).data;
  await call(`rooms/${owned.id}/accept`, {}, resumed);
  await call("rooms/join", { code: owned.id }, challenger);
  await call(`rooms/${owned.id}/accept`, { team: await teamOf(challenger) }, challenger);
  const ownedView = (await call("rooms", undefined, resumed)).data.find(
    (r) => r.id === owned.id,
  );
  assert.equal(ownedView.battle.request.side.pokemon.length, 3);
  await call(`rooms/${owned.id}/leave`, {}, resumed);
  assert.equal(
    (await call("quests/encounter", { id: "zapdos" }, resumed)).status,
    400,
  );
  assert.equal(
    (
      await call(
        "quests/claim",
        {
          period: "daily",
          key: "spoofed",
          id: "explore",
          rewards: { research: 9999 },
        },
        resumed,
      )
    ).status,
    400,
  );
  const questDb = new DatabaseSync(join(dir, "game.sqlite"));
  const questPlayer = JSON.parse(
    questDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data,
  );
  questPlayer.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh"];
  questPlayer.quests.legends.zapdos.discovered = true;
  // Investigation finished; permit research objectives are complete too.
  questPlayer.quests.legends.zapdos.firstClaimed = true;
  questPlayer.quests.legends.zapdos.progress = {
    typedDefeats: 5,
    visits: 2,
    activeClears: 1,
    lastExpedition: "qa",
  };
  questDb
    .prepare("UPDATE users SET data=? WHERE name=?")
    .run(JSON.stringify(questPlayer), "Bobby");
  questDb.close();
  const legendary = await call(
    "quests/encounter",
    { id: "zapdos", species: "Mewtwo", level: 100 },
    resumed,
  );
  assert.equal(legendary.status, 200);
  assert.equal(legendary.data.battle.opponent.species, "Zapdos");
  assert.equal(legendary.data.battle.opponent.level, 50);
  await stop();
  await start();
  const questSession = (await call("auth", { name: "Bobby", password })).data
    .token;
  const restoredLegendary = await call("battle", undefined, questSession);
  assert.equal(restoredLegendary.data.opponent.species, "Zapdos");
  await call("flee", {}, questSession);
  assert.equal(
    (await call("quests/encounter", { id: "zapdos" }, questSession)).status,
    400,
  );
  const itemDb = new DatabaseSync(join(dir, "game.sqlite"));
  const itemPlayer = JSON.parse(
    itemDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data,
  );
  itemPlayer.items = { potion: 3, oranberry: 1, rarecandy: 1 };
  itemPlayer.research = 200;
  itemPlayer.oak = { projects: {}, trades: {} };
  // Funding a project needs its level and Pokédex requirements met.
  itemPlayer.pokedex = { ...(itemPlayer.pokedex || {}), caught: Array.from({ length: 30 }, (_, i) => `mon${i}`) };
  itemPlayer.trainer = { ...(itemPlayer.trainer || {}), xp: 200000 };
  itemDb
    .prepare("UPDATE users SET data=? WHERE name=?")
    .run(JSON.stringify(itemPlayer), "Bobby");
  itemDb.close();
  const owner = itemPlayer.teamIds[0];
  assert.equal(
    (
      await call(
        "lab/donate",
        { id: "ultra", amount: 50, price: 0 },
        questSession,
      )
    ).status,
    200,
  );
  assert.equal((await call("me", undefined, questSession)).data.research, 150);
  assert.equal(
    (
      await call(
        "mart/buy",
        { item: "ultra", price: 0, unlocked: true },
        questSession,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call("items/equip", { id: owner, item: "oranberry" }, questSession))
      .status,
    200,
  );
  assert.equal(
    (
      await call(
        "items/equip",
        { id: "foreign", item: "oranberry" },
        questSession,
      )
    ).status,
    400,
  );
  await call("expedition", { region: "route-1" }, questSession);
  assert.equal(
    (
      await call(
        "items/use",
        { id: owner, item: "potion", heal: 99999 },
        questSession,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call("items/equip", { id: owner, item: null }, questSession)).status,
    409,
  );
  assert.equal(
    (await call("me", undefined, questSession)).data.items.potion,
    3,
  );
  await call("flee", {}, questSession);
  assert.equal(
    (await call("items/equip", { id: owner, item: null }, questSession)).status,
    200,
  );
  const quantityDb = new DatabaseSync(join(dir, "game.sqlite"));
  const quantityPlayer = JSON.parse(
    quantityDb.prepare("SELECT data FROM users WHERE name=?").get("Bobby").data,
  );
  quantityPlayer.research = 500;
  quantityPlayer.money = 1000;
  quantityPlayer.trainer.xp = 514800;
  quantityPlayer.pokedex.caught = Array.from(
    { length: 40 },
    (_, i) => `entry${i}`,
  );
  quantityPlayer.oak = {
    projects: { supplies: 600, ultra: 1000, curios: 2000 },
    trades: {},
  };
  quantityPlayer.items.potion = 0;
  quantityDb
    .prepare("UPDATE users SET data=? WHERE name=?")
    .run(JSON.stringify(quantityPlayer), "Bobby");
  quantityDb.close();
  const purchase = await call(
    "mart/buy",
    { item: "potion", quantity: 2, price: 0, cost: 0 },
    questSession,
  );
  assert.equal(purchase.status, 200);
  assert.equal(purchase.data.items.potion, 2);
  assert.equal(purchase.data.money, 400, "the server's price (₽300 each), not the client's");
  assert.equal(purchase.data.research, 500);
  for (const quantity of [0, -1, 1.5, 100, "2", null]) {
    assert.equal(
      (await call("mart/buy", { item: "potion", quantity }, questSession))
        .status,
      400,
    );
  }
  assert.equal((await call("me", undefined, questSession)).data.money, 400);
  assert.equal((await call("mart/buy", { item: "rarecandy", quantity: 1 }, questSession)).status, 400);
  assert.equal((await call("mart/buy", { item: "potion", quantity: 2 }, questSession)).status, 400, "not enough money");
  const sold = await call("mart/sell", { item: "potion", quantity: 2 }, questSession);
  assert.equal(sold.status, 200);
  assert.equal(sold.data.money, 700, "sold back at half price");
  const wrong = await call("auth", { name: "Alice", password: "incorrect-password" });
  assert.equal(wrong.status, 401);
  assert.equal((await call("auth", { ...registration, name: "NewPlayer" })).status, 403);
  await stop();
  await start();
  for (let i = 1; i <= 20; i++) {
    const attempt = await call("auth", {}, undefined, { "X-Forwarded-For": `198.51.100.${i}` });
    assert.equal(attempt.status, 400);
  }
  const limited = await call("auth", {}, undefined, { "X-Forwarded-For": "198.51.100.21" });
  assert.equal(limited.status, 429);
  assert.match(limited.headers.get("retry-after"), /^[1-9][0-9]?$/);

  await stop();
  const mailLog = join(dir, "mock-mail.json");
  await writeFile(join(dir, ".brevo-api-key"), "test-key", { mode: 0o600 });
  await writeFile(join(dir, ".email-code-secret"), "1".repeat(64), { mode: 0o600 });
  await writeFile(join(dir, "mock-brevo.mjs"), `
    import assert from "node:assert/strict";
    import { writeFileSync } from "node:fs";
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(options.headers["api-key"], "test-key");
      writeFileSync(${JSON.stringify(mailLog)}, options.body);
      return new Response(null, { status: 201 });
    };
  `);
  await start(false, true);
  const signup = { ...registration, name: "Verified", email: "verified@example.test" };
  assert.equal((await call("auth", signup)).status, 400);
  assert.equal((await call("auth/verification", { email: signup.email })).status, 204);
  const verification = JSON.parse(await readFile(mailLog, "utf8"));
  assert.equal(verification.templateId, 1);
  assert.deepEqual(verification.to, [{ email: signup.email }]);
  const verified = await call("auth", { ...signup, code: verification.params.verify_code });
  assert.equal(verified.status, 200);
  assert.equal((await call("auth", { ...signup, name: "Replay", code: verification.params.verify_code })).status, 409);
  assert.equal((await call("auth/recovery", { email: "alice@example.test" })).status, 204);
  assert.deepEqual(JSON.parse(await readFile(mailLog, "utf8")), verification);
  assert.equal((await call("auth/recovery", { email: signup.email })).status, 204);
  const recovery = JSON.parse(await readFile(mailLog, "utf8"));
  assert.equal(recovery.templateId, 2);
  const reset = { email: signup.email, code: recovery.params.reset_code, password: "replacement-password" };
  assert.equal((await call("auth/reset", reset)).status, 204);
  assert.equal((await call("auth/reset", reset)).status, 400);
  assert.equal((await call("me", undefined, verified.data.token)).status, 401);
  assert.equal((await call("auth", { name: signup.name, password })).status, 401);
  assert.equal((await call("auth", { name: signup.name, password: reset.password })).status, 200);

});
