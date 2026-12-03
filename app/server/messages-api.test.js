import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { giveThree } from "./test-support/friend-team.js";
import { join } from "node:path";
import { once } from "node:events";
test("account messaging is mutual-friend-only, works during battles, persists, acknowledges only its conversation and deletes with accounts", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-message-api-"));
  let child, base;
  const stop = async () => {
    if (child && child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
  };
  const start = async () => {
    child = spawn(process.execPath, ["server/index.js"], {
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: "0",
        RIVALS_HOST: "127.0.0.1",
        RIVALS_DATA_DIR: dir,
        RIVALS_TEST_REGISTRATION: "1",
        RIVALS_TRUSTED_PROXY_IPS: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    base = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("startup timed out")), 15000);
      child.once("error", reject);
      child.stdout.on("data", (d) => {
        const m = String(d).match(/127\.0\.0\.1:(\d+)/);
        if (m) {
          clearTimeout(timer);
          resolve(`http://127.0.0.1:${m[1]}/api/`);
        }
      });
    });
  };
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  await start();
  const call = async (path, body, token) => {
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
  const ok = async (path, body, token) => {
    const r = await call(path, body, token);
    assert.equal(r.status, 200, `${path}: ${JSON.stringify(r.data)}`);
    return r.data;
  };
  const password = "testing-password-123";
  const register = async (name) =>
    (
      await ok("auth", {
        name,
        email: `${name.toLowerCase()}@example.test`,
        password,
        register: true,
      })
    ).token;
  const a = await register("Alice"),
    b = await register("Bob"),
    c = await register("Cara");
  assert.notEqual((await call("messages?with=Bob")).status, 200);
  assert.equal(
    (
      await call(
        "messages/send",
        { name: "Bob", text: "hello", clientId: "test-msg-01" },
        a,
      )
    ).status,
    400,
  );
  await ok("friends/request", { name: "Bob" }, a);
  assert.equal((await call("messages?with=Alice", undefined, b)).status, 400);
  await ok("friends/respond", { name: "Alice", accept: true }, b);
  const first = await ok(
    "messages/send",
    {
      name: "bob",
      text: "Hello <script>safe text</script>\nFriend!",
      clientId: "test-msg-01",
    },
    a,
  );
  assert.equal(
    (
      await ok(
        "messages/send",
        {
          name: "Bob",
          text: "Hello <script>safe text</script>\nFriend!",
          clientId: "test-msg-01",
        },
        a,
      )
    ).message.id,
    first.message.id,
  );
  assert.equal(
    (await ok("messages?with=Alice", undefined, b)).messages.length,
    1,
  );
  assert.equal((await ok("alerts", undefined, b)).messages[0].count, 1);
  assert.equal((await call("messages?with=Alice", undefined, c)).status, 400);
  // Mute hides the unread count; reactions and delete work only inside the friendship.
  await ok("messages/mute", { chat: "Alice", on: true }, b);
  assert.equal((await ok("alerts", undefined, b)).messages, undefined);
  assert.deepEqual((await ok("messages/mutes", undefined, b)).mutes, ["Alice"]);
  await ok("messages/mute", { chat: "Alice", on: false }, b);
  assert.equal((await ok("alerts", undefined, b)).messages[0].count, 1);
  assert.equal((await call("messages/mute", { chat: "Alice", on: true }, c)).status, 400);
  await ok("messages/react", { name: "Alice", id: first.message.id, emoji: "👍" }, b);
  assert.equal((await ok("messages?with=Bob", undefined, a)).messages[0].reactions[0].emoji, "👍");
  assert.equal((await call("messages/react", { name: "Alice", id: first.message.id, emoji: "👍" }, c)).status, 400);
  assert.equal((await call("messages/delete", { name: "Alice", id: first.message.id }, b)).status, 400);
  await ok("messages/typing", { name: "Alice" }, b);
  assert.equal((await ok("messages?with=Bob", undefined, a)).typing, true);
  const invite = await ok("messages/send", { name: "Bob", text: "x", clientId: "test-invite-01", kind: "trade" }, a);
  assert.equal(invite.message.text, "Want to trade?");
  await ok("messages/delete", { name: "Bob", id: invite.message.id }, a);
  assert.equal((await ok("messages?with=Alice", undefined, b)).messages.at(-1).deleted, true);
  await ok("messages/read", { name: "Alice", through: first.message.id }, b);
  assert.equal((await ok("alerts", undefined, b)).messages, undefined);
  // Practice is an active battle too; chat is independent of turn/action locks.
  await ok("battle", {}, a);
  await ok(
    "messages/send",
    { name: "Bob", text: "Chat while battling", clientId: "test-msg-02" },
    a,
  );
  assert.ok((await ok("battle", undefined, a)).request);
  await ok("flee", {}, a);
  const three = giveThree(dir, ["Alice", "Bob"]);
  const room = await ok("friends/challenge", { name: "Bob", mode: "owned", team: three("Alice") }, a);
  await ok("rooms/join", { code: room.id }, b);
  const started = await ok(`rooms/${room.id}/accept`, { team: three("Bob") }, b);
  assert.equal(started.started, true);
  await ok(
    "messages/send",
    {
      name: "Alice",
      text: "Chat during our friend battle",
      clientId: "friend-pvp-01",
    },
    b,
  );
  assert.equal(
    (await ok("messages?with=Bob", undefined, a)).messages.at(-1).text,
    "Chat during our friend battle",
  );
  await call(`rooms/${room.id}/leave`, {}, a);
  await stop();
  await start();
  assert.equal(
    (await ok("messages?with=Alice", undefined, b)).messages.length,
    4,
  );
  assert.equal((await call("friends/remove", { name: "Bob" }, a)).status, 204);
  assert.equal((await call("messages?with=Alice", undefined, b)).status, 400);
  assert.equal(
    (
      await call(
        "messages/send",
        { name: "Alice", text: "removed", clientId: "test-msg-03" },
        b,
      )
    ).status,
    400,
  );
  const removed = await call("account/delete", { password }, a);
  assert.equal(removed.status, 204);
  const again = await register("Alice");
  await ok("friends/request", { name: "Bob" }, again);
  await ok("friends/respond", { name: "Alice", accept: true }, b);
  assert.equal(
    (await ok("messages?with=Alice", undefined, b)).messages.length,
    0,
    "a recreated account cannot inherit deleted conversations",
  );
});
