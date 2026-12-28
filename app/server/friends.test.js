import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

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
  // Friend battles need three Pokémon: give everyone two more, one of them in a box (not the party).
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const name of ["Alice", "Bob", "Cara", "Dave"]) {
    const row = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    row.party = [0, 1, 2, 3].map((i) => ({ ...row.party[0], id: `${name}-mon-${i}` }));
    row.teamIds = [row.party[0].id, row.party[1].id];
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(row), name);
  }
  db.close();
  const three = async (token, source = "party") => {
    const me = (await call("me", undefined, token)).data;
    return (source === "party" ? me.teamIds : me.party.map((c) => c.id)).slice(0, 3);
  };

  // Requests
  assert.equal((await call("friends/request", { name: "Nobody" }, alice)).status, 404);
  assert.equal((await call("friends/request", { name: "alice" }, alice)).status, 400, "not yourself, in any capitalisation");
  assert.equal((await call("friends/request", { name: "bad name!" }, alice)).status, 400);
  assert.deepEqual((await call("friends/request", { name: "bob" }, alice)).data, { status: "sent", name: "Bob" }, "names are matched without caring about capitals");
  assert.equal((await call("friends/request", { name: "Bob" }, alice)).status, 409, "no duplicate requests");
  assert.deepEqual((await list(alice)).outgoing, ["Bob"]);
  assert.deepEqual((await list(bob)).incoming, ["Alice"]);
  assert.deepEqual((await call("alerts", undefined, bob)).data, { requests: ["Alice"], outgoing: [], friends: [], challenges: [], trades: [], giftPending: null }, "the app can check for new requests cheaply");
  assert.equal((await call("friends/challenge", { name: "Bob", mode: "owned" }, alice)).status, 403, "only friends can be challenged");

  // Accepting
  assert.equal((await call("friends/respond", { name: "Cara", accept: true }, bob)).status, 404, "no such request");
  assert.deepEqual((await call("friends/respond", { name: "Alice", accept: true }, bob)).data, { status: "friends", name: "Alice" });
  const aliceList = await list(alice);
  assert.deepEqual(aliceList.friends.map((f) => f.name), ["Bob"]);
  assert.equal(aliceList.friends[0].online, true, "someone who just used the app shows as online");
  assert.deepEqual([aliceList.incoming, aliceList.outgoing], [[], []]);
  assert.deepEqual((await list(bob)).friends.map((f) => f.name), ["Alice"]);
  // The owner can save and clear exactly three distinct species; only accepted friends can see it.
  const wishlist = ["pikachu", "eevee", "ralts"];
  assert.equal((await call("friends/trade-wishlist", { species: wishlist })).status, 401);
  assert.deepEqual((await list(bob)).tradeWishlist, []);
  assert.deepEqual((await call("friends/trade-wishlist", { species: wishlist }, bob)).data, { tradeWishlist: wishlist });
  assert.deepEqual((await list(bob)).tradeWishlist, wishlist);
  assert.deepEqual((await list(alice)).friends[0].tradeWishlist, wishlist);
  assert.deepEqual((await list(cara)).friends, [], "strangers cannot read the wishlist");
  for (const species of [[...wishlist, "abra"], ["eevee", "eevee"], ["__proto__"], null]) {
    assert.equal((await call("friends/trade-wishlist", { species }, bob)).status, 400);
  }
  assert.deepEqual((await list(bob)).tradeWishlist, wishlist, "invalid edits leave the saved list intact");
  assert.equal((await call("friends/trade-wishlist", { species: [] }, bob)).status, 200);
  assert.deepEqual((await list(alice)).friends[0].tradeWishlist, []);
  await call("friends/trade-wishlist", { species: wishlist }, bob);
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
  assert.equal((await call("friends/challenge", { name: "Bob", mode: "owned" }, alice)).status, 400, "a team is required");
  const made = await call("friends/challenge", { name: "Bob", mode: "owned", source: "collection", team: await three(alice, "collection") }, alice);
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
  assert.equal((await call("friends/challenge", { name: "Cara", mode: "owned", team: await three(alice, "collection"), source: "collection" }, alice)).status, 409, "one open challenge at a time");
  const joined = await call("rooms/join", { code: made.data.id }, bob);
  assert.equal(joined.status, 200);
  assert.equal((await call(`rooms/${made.data.id}/accept`, {}, bob)).status, 400, "accepting needs a team too");
  assert.equal((await call(`rooms/${made.data.id}/accept`, { team: (await three(bob, "collection")).slice(0, 2), source: "collection" }, bob)).status, 400, "two is not enough");
  const started = await call(`rooms/${made.data.id}/accept`, { team: await three(bob, "collection"), source: "collection" }, bob);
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
  const second = (await call("friends/challenge", { name: "Cara", mode: "owned", team: await three(alice, "collection"), source: "collection" }, alice)).data;
  assert.equal((await call(`rooms/${second.id}/decline`, {}, bob)).status, 404, "only the invited friend can decline");
  assert.equal((await call(`rooms/${second.id}/decline`, {}, cara)).status, 204);
  assert.equal((await call("rooms", undefined, cara)).data.length, 0, "a declined challenge disappears for them");

  // Team rules: exactly 3, from the chosen source (party or collection), no strangers' Pokémon
  await call(`rooms/${second.id}/leave`, {}, alice);
  const me = (await call("me", undefined, alice)).data;
  const [first] = me.teamIds;
  const boxed = me.party.find((c) => !me.teamIds.includes(c.id)).id;
  const ask = (team, source) => call("friends/challenge", { name: "Cara", mode: "owned", team, ...(source ? { source } : {}) }, alice);
  assert.equal((await ask(["not-mine"])).status, 400, "only your own Pokémon");
  assert.equal((await ask([])).status, 400, "not none");
  assert.equal((await ask([first, first, first])).status, 400, "repeats collapse to one, which is not enough");
  assert.equal((await ask(me.teamIds)).status, 400, "a party of two cannot make a team of three");
  assert.equal((await ask(me.party.map((c) => c.id).slice(0, 4), "collection")).status, 400, "not four");
  assert.equal((await ask([...me.teamIds, boxed])).status, 400, "a boxed Pokémon is not in the party");
  assert.equal((await ask([...me.teamIds, boxed], "elsewhere")).status, 400, "unknown source");
  const picked = await ask([...me.teamIds, boxed], "collection");
  assert.equal(picked.status, 200, "three from the collection, boxed one included");
  assert.equal((await call("rooms/join", { code: picked.data.id }, cara)).status, 200);
  const caraMe = (await call("me", undefined, cara)).data;
  assert.equal((await call(`rooms/${picked.data.id}/accept`, { team: ["nope", "nope2", "nope3"] }, cara)).status, 400, "the friend's pick is checked too");
  assert.equal((await call(`rooms/${picked.data.id}/accept`, { team: caraMe.party.map((c) => c.id).slice(0, 3) }, cara)).status, 400, "a boxed Pokémon is not in the party");
  const taken = await call(`rooms/${picked.data.id}/accept`, { team: caraMe.party.map((c) => c.id).slice(0, 3), source: "collection" }, cara);
  assert.equal(taken.status, 200);
  assert.equal(taken.data.started, true, "a valid pick starts the battle");
  await call(`rooms/${picked.data.id}/leave`, {}, alice);

  // Removing a friend removes both sides
  assert.equal((await call("friends/remove", { name: "Bob" }, alice)).status, 204);
  assert.deepEqual((await list(alice)).friends.map((f) => f.name), ["Cara"]);
  assert.deepEqual((await list(bob)).friends.map((f) => f.name), []);
  assert.deepEqual((await list(bob)).tradeWishlist, wishlist, "removal hides the list without deleting the owner’s picks");
});
