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
