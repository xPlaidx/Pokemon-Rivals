import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("friend requests, the friends list, challenging a friend, and removing a friend", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-friends-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    child.kill();
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const password = "testing-password-123";
  const signUp = async (name) => {
    const r = await call("auth", { name, email: `${name.toLowerCase()}@example.test`, password, register: true });
    assert.equal(r.status, 200);
    return r.data.token;
  };
  const [alice, bob, cara, dave] = [await signUp("Alice"), await signUp("Bob"), await signUp("Cara"), await signUp("Dave")];
  const list = async (token) => (await call("friends", undefined, token)).data;

  // Requests
  assert.equal((await call("friends/request", { name: "Nobody" }, alice)).status, 404);
  assert.equal((await call("friends/request", { name: "alice" }, alice)).status, 400, "not yourself, in any capitalisation");
  assert.equal((await call("friends/request", { name: "bad name!" }, alice)).status, 400);
  assert.deepEqual((await call("friends/request", { name: "bob" }, alice)).data, { status: "sent", name: "Bob" }, "names are matched without caring about capitals");
  assert.equal((await call("friends/request", { name: "Bob" }, alice)).status, 409, "no duplicate requests");
  assert.deepEqual((await list(alice)).outgoing, ["Bob"]);
  assert.deepEqual((await list(bob)).incoming, ["Alice"]);
  assert.deepEqual((await call("alerts", undefined, bob)).data, { requests: ["Alice"], outgoing: [], friends: [], challenges: [], trades: [] }, "the app can check for new requests cheaply");
  assert.equal((await call("friends/challenge", { name: "Bob", mode: "owned" }, alice)).status, 403, "only friends can be challenged");

  // Accepting
  assert.equal((await call("friends/respond", { name: "Cara", accept: true }, bob)).status, 404, "no such request");
  assert.deepEqual((await call("friends/respond", { name: "Alice", accept: true }, bob)).data, { status: "friends", name: "Alice" });
  const aliceList = await list(alice);
  assert.deepEqual(aliceList.friends.map((f) => f.name), ["Bob"]);
  assert.equal(aliceList.friends[0].online, true, "someone who just used the app shows as online");
  assert.deepEqual([aliceList.incoming, aliceList.outgoing], [[], []]);
  assert.deepEqual((await list(bob)).friends.map((f) => f.name), ["Alice"]);
  // Public cards use the friend's unique, permanent Dex and unlocked regions,
  // independently of the viewing trainer and the number of duplicate Pokémon.
  {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    try {
      const original = db.prepare("SELECT data FROM users WHERE name=?").get("Bob").data;
      try {
        const theirs = JSON.parse(original);
        theirs.party = Array.from({length:260}, (_, i) => ({...theirs.party[0], id:`duplicate-${i}`}));
        theirs.pokedex = {seen:["bulbasaur","pikachu","chikorita","treecko","mew"],caught:["bulbasaur","bulbasaur","pikachu","chikorita","treecko"]};
        for (const [regionsOpen, caught, total] of [[[],2,151], [["johto"],3,251], [["johto","hoenn"],4,386]]) {
          theirs.regionsOpen = regionsOpen;
          db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(theirs), "Bob");
          const card = (await list(alice)).friends.find(f => f.name === "Bob").card;
          assert.deepEqual(card.pokedex, {caught,total});
          assert.equal(card.pokemon, 260, "older clients retain their existing field");
          assert.deepEqual(Object.keys(card.pokedex).sort(), ["caught","total"], "only summary counts are public");
        }
      } finally {
        db.prepare("UPDATE users SET data=? WHERE name=?").run(original, "Bob");
      }
    } finally { db.close(); }
  }

  assert.equal((await call("friends/request", { name: "Bob" }, alice)).status, 409, "already friends");

  // Asking someone who already asked you makes you friends
  await call("friends/request", { name: "Alice" }, cara);
  assert.deepEqual((await call("friends/request", { name: "Cara" }, alice)).data, { status: "friends", name: "Cara" });
  assert.deepEqual((await list(cara)).friends.map((f) => f.name), ["Alice"]);

  // Declining and cancelling
  await call("friends/request", { name: "Bob" }, dave);
  assert.equal((await call("friends/respond", { name: "Dave", accept: false }, bob)).data.status, "declined");
  assert.deepEqual([(await list(bob)).incoming, (await list(dave)).outgoing], [[], []]);
  await call("friends/request", { name: "Cara" }, dave);
  await call("friends/cancel", { name: "Cara" }, dave);
  assert.deepEqual([(await list(cara)).incoming, (await list(dave)).outgoing], [[], []]);

  // Challenging a friend: only they see it and can join
  assert.equal((await call("friends/challenge", { name: "Bob", mode: "chess" }, alice)).status, 400);
  const made = await call("friends/challenge", { name: "Bob", mode: "owned" }, alice);
  assert.equal(made.status, 200);
  assert.equal(made.data.invited, "Bob");
  assert.deepEqual(made.data.consent, ["Alice"], "the challenger has already agreed");
  const seen = (await call("rooms", undefined, bob)).data;
  assert.equal(seen.length, 1, "the invited friend sees the challenge");
  assert.equal(seen[0].id, made.data.id);
  assert.deepEqual((await call("alerts", undefined, bob)).data.challenges, [{ id: made.data.id, host: "Alice", mode: "owned", avatar: "red" }]);
  // The chosen trainer picture is stored on the server and shows on friends' lists.
  assert.equal((await call("avatar", { id: "nobody" }, alice)).status, 400);
  assert.equal((await call("avatar", { id: "red" }, alice)).status, 204);
  const aliceCard = (await call("friends", undefined, bob)).data.friends.find((f) => f.name === "Alice");
  assert.equal(aliceCard.avatar, "red");
  assert.ok(aliceCard.card.level >= 1 && Array.isArray(aliceCard.card.badgeIds) && typeof aliceCard.card.pokemon === "number");
  assert.equal((await call("alerts", undefined, bob)).data.challenges[0].avatar, "red");
  assert.deepEqual((await call("alerts", undefined, alice)).data.challenges, [], "the challenger has nothing waiting");
  assert.equal((await call("rooms", undefined, cara)).data.length, 0, "other friends do not");
  assert.equal((await call("rooms/join", { code: made.data.id }, cara)).status, 403, "only the invited friend can join");
  assert.equal((await call("friends/challenge", { name: "Cara", mode: "owned" }, alice)).status, 409, "one open challenge at a time");
  const joined = await call("rooms/join", { code: made.data.id }, bob);
  assert.equal(joined.status, 200);
  const started = await call(`rooms/${made.data.id}/accept`, {}, bob);
  assert.equal(started.status, 200);
  assert.equal(started.data.started, true, "both agreed, so the battle starts");

  // Win/loss records: leaving a battle counts as a loss for the one who left
  assert.deepEqual((await list(alice)).friends[0].record, { wins: 0, losses: 0 }, "no result yet");
  await call(`rooms/${made.data.id}/leave`, {}, alice);
  assert.deepEqual((await list(alice)).friends.find((f) => f.name === "Bob").record, { wins: 0, losses: 1 });
  assert.deepEqual((await list(bob)).friends.find((f) => f.name === "Alice").record, { wins: 1, losses: 0 });

  for (const [token, friend, won] of [[alice, "Bob", false], [bob, "Alice", true]]) {
    const [activity] = (await call("alerts", undefined, token)).data.friendActivity;
    assert.deepEqual({ kind: activity.kind, friend: activity.friend, won: activity.won }, { kind: "battle", friend, won });
    assert.ok(Number.isFinite(activity.at));
  }


  // Declining a challenge
  const second = (await call("friends/challenge", { name: "Cara", mode: "owned" }, alice)).data;
  assert.equal((await call(`rooms/${second.id}/decline`, {}, bob)).status, 404, "only the invited friend can decline");
  assert.equal((await call(`rooms/${second.id}/decline`, {}, cara)).status, 204);
  assert.equal((await call("rooms", undefined, cara)).data.length, 0, "a declined challenge disappears for them");

  // Party battles: the challenger picks up to 3 of their own party Pokémon
  await call(`rooms/${second.id}/leave`, {}, alice);
  const mine = (await call("me", undefined, alice)).data.party[0].id;
  assert.equal((await call("friends/challenge", { name: "Cara", mode: "owned", team: ["not-mine"] }, alice)).status, 400, "only your own party");
  assert.equal((await call("friends/challenge", { name: "Cara", mode: "owned", team: [] }, alice)).status, 400, "at least one");
  const picked = await call("friends/challenge", { name: "Cara", mode: "owned", team: [mine, mine] }, alice);
  assert.equal(picked.status, 200, "a valid pick (repeats collapse)");
  assert.equal((await call("rooms/join", { code: picked.data.id }, cara)).status, 200);
  assert.equal((await call(`rooms/${picked.data.id}/accept`, { team: ["nope"] }, cara)).status, 400, "the friend's pick is checked too");
  const taken = await call(`rooms/${picked.data.id}/accept`, { team: [(await call("me", undefined, cara)).data.party[0].id] }, cara);
  assert.equal(taken.status, 200);
  assert.equal(taken.data.started, true, "a valid pick starts the battle");
  await call(`rooms/${picked.data.id}/leave`, {}, alice);

  // Removing a friend removes both sides
  assert.equal((await call("friends/remove", { name: "Bob" }, alice)).status, 204);
  assert.deepEqual((await list(alice)).friends.map((f) => f.name), ["Cara"]);
  assert.deepEqual((await list(bob)).friends.map((f) => f.name), []);
});
