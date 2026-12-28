import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createMessageStore } from "./messages.js";
test("conversation pagination, private unread state, exact retry idempotency and bounded sends", () => {
  const db = new DatabaseSync(":memory:");
  const s = createMessageStore(db);
  for (let i = 0; i < 55; i++)
    s.send(
      i % 2 ? "Alice" : "Bob",
      i % 2 ? "Bob" : "Alice",
      `Message ${i}`,
      `message-${i}`,
      i * 61000,
    );
  const page = s.list("Alice", "Bob");
  assert.equal(page.messages.length, 50);
  assert.equal(page.hasOlder, true);
  assert.ok(page.messages[0].id < page.messages.at(-1).id);
  assert.equal(s.list("Alice", "Eve").messages.length, 0);
  assert.deepEqual(s.unread("Eve", ["Alice"]), []);
  assert.equal(s.unread("Alice", ["Bob"])[0].count, 28);
  assert.deepEqual(s.unread("Alice", []), []);
  s.read("Alice", "Bob", page.messages.at(-1).id);
  assert.deepEqual(s.unread("Alice", ["Bob"]), []);
  assert.equal(s.list("Alice", "Bob", page.messages[0].id).messages.length, 5);
  const m = s.send("Alice", "Bob", " retry me ", "retry-key", 4000000);
  assert.deepEqual(s.send("Alice", "Bob", "retry me", "retry-key", 4000001), m);
  assert.throws(
    () => s.send("Alice", "Eve", "retry me", "retry-key", 4000001),
    /already used/,
  );
  s.read("Alice", "Bob", 1);
  assert.deepEqual(s.unread("Alice", ["Bob"]), []);
  assert.throws(() => s.send("Alice", "Bob", " ", "invalid-text"), /1–500/);
  assert.throws(
    () => s.send("Alice", "Bob", "x".repeat(501), "invalid-long"),
    /1–500/,
  );
  assert.throws(
    () => s.send("Alice", "Bob", "bad\0text", "invalid-control"),
    /1–500/,
  );
  assert.throws(() => s.list("Alice", "Bob", NaN), /cursor/);
  const n = createMessageStore(db);
  assert.equal(n.list("Alice", "Bob").messages.at(-1).text, "retry me");
  s.forget("Bob");
  assert.equal(s.list("Alice", "Bob").messages.length, 0);
  db.close();
});
test("message rate bound persists across store instances and retry remains safe at the limit", () => {
  const db = new DatabaseSync(":memory:");
  let s = createMessageStore(db);
  for (let i = 0; i < 12; i++)
    s.send("Alice", "Bob", `hello ${i}`, `bounded-${i}`, 100000);
  s = createMessageStore(db);
  assert.throws(
    () => s.send("Alice", "Bob", "too fast", "bounded-new", 100001),
    /wait/,
  );
  assert.equal(
    s.send("Alice", "Bob", "hello 0", "bounded-0", 100001).text,
    "hello 0",
  );
  assert.equal(
    s.send("Alice", "Bob", "later", "bounded-new", 160001).text,
    "later",
  );
  db.close();
});
test("delete, reactions, invites, typing and mute", () => {
  const db = new DatabaseSync(":memory:");
  const s = createMessageStore(db);
  const m = s.send("Alice", "Bob", "hi there", "client-aaaa1");
  const inv = s.send("Alice", "Bob", "ignored", "client-aaaa2", Date.now(), "battle");
  assert.equal(inv.kind, "battle");
  assert.equal(inv.text, "Want to battle?");
  assert.throws(() => s.send("Alice", "Bob", "x", "client-aaaa3", Date.now(), "nope"), /Unknown/);
  s.react("Bob", "Alice", m.id, "👍");
  s.react("Alice", "Bob", m.id, "❤️");
  let list = s.list("Alice", "Bob").messages;
  assert.deepEqual(list[0].reactions, [{ user: "Bob", emoji: "👍" }, { user: "Alice", emoji: "❤️" }]);
  s.react("Bob", "Alice", m.id, "👍");
  assert.equal(s.list("Alice", "Bob").messages[0].reactions.length, 1);
  assert.throws(() => s.react("Bob", "Alice", m.id, "💀"), /reaction/);
  assert.throws(() => s.react("Eve", "Alice", m.id, "👍"), /not available/);
  assert.throws(() => s.remove("Bob", "Alice", m.id), /own messages/);
  s.remove("Alice", "Bob", m.id);
  list = s.list("Bob", "Alice").messages;
  assert.equal(list[0].deleted, true);
  assert.equal(list[0].text, "");
  assert.equal(list[0].reactions, undefined);
  assert.throws(() => s.react("Bob", "Alice", m.id, "👍"), /not available/);
  s.typing("Bob", "Alice", 1000);
  assert.equal(s.isTyping("Bob", "Alice", 3000), true);
  assert.equal(s.isTyping("Bob", "Alice", 8000), false);
  s.mute("Alice", "Bob", true);
  assert.equal(s.isMuted("Alice", "Bob"), true);
  assert.deepEqual(s.mutes("Alice"), ["Bob"]);
  s.mute("Alice", "Bob", false);
  assert.equal(s.isMuted("Alice", "Bob"), false);
  db.close();
});
