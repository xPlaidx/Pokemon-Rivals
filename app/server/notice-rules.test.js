import test from "node:test";
import assert from "node:assert/strict";
import { noticeTier, noticeLifetime, actionPage, addNotice, TOAST_MS, ERROR_MS } from "../src/notice-rules.js";

test("quick messages are toasts, real events are cards", () => {
  assert.equal(noticeTier({}), "toast");
  assert.equal(noticeTier({ category: "general" }), "toast");
  assert.equal(noticeTier({ icon: "battle" }), "toast", "an icon alone does not make a card");
  assert.equal(noticeTier({ title: "Research objective complete" }), "card");
  assert.equal(noticeTier({ category: "level" }), "card");
  assert.equal(noticeTier({ category: "unlock" }), "card");
  assert.equal(noticeTier({ category: "social", action: "go:friends" }), "card");
  assert.equal(noticeTier({ species: "Pikachu" }), "card");
  assert.equal(noticeTier({ details: ["x"] }), "card");
  assert.equal(noticeTier({ error: true, title: "Oops", action: "battle" }), "toast", "errors are always toasts");
  assert.equal(noticeTier({ tier: "card", error: true }), "card", "unless asked for explicitly");
});

test("toasts are brief, errors a bit longer, cards use the display-duration setting", () => {
  assert.equal(noticeLifetime({}), TOAST_MS);
  assert.equal(noticeLifetime({ error: true }), ERROR_MS);
  assert.equal(noticeLifetime({ title: "Level up" }, 6000), 6000);
  assert.ok(TOAST_MS < ERROR_MS);
});

test("tap actions only go to known pages", () => {
  assert.equal(actionPage("go:research"), "research");
  assert.equal(actionPage("go:collection"), "collection");
  assert.equal(actionPage("go:../../evil"), null);
  assert.equal(actionPage("battle"), null, "older actions have their own events");
  assert.equal(actionPage(undefined), null);
});

test("a toast replaces the last toast, cards stack newest first, and exact repeats are ignored", () => {
  const card = (id, text) => ({ id, text, tier: "card" });
  const toast = (id, text) => ({ id, text, tier: "toast" });
  let q = [];
  q = addNotice(q, card(1, "a"));
  q = addNotice(q, toast(2, "copied"));
  q = addNotice(q, toast(3, "sent"));
  assert.deepEqual(q.map((n) => n.id), [3, 1], "only the newest toast stays, and cards are kept");
  q = addNotice(q, card(4, "b"));
  assert.deepEqual(q.map((n) => n.id), [4, 3, 1]);
  assert.equal(addNotice(q, card(5, "b")).length, q.length, "the same card is not added twice");
});

test("reward notice destinations preserve the exact Journal section and objective", async () => {
  const { noticeDestination } = await import("../src/notice-rules.js");
  for (const period of ["daily", "weekly"])
    assert.deepEqual(noticeDestination({ page: "research", period, goal: "catch" }), { page: "research", period, goal: "catch" });
  assert.deepEqual(noticeDestination("go:research-points"), { page: "research-points" });
  assert.equal(noticeDestination({ page: "unknown", period: "weekly" }), null);
});

test("message notices keep their friend destination without altering other navigation", async () => {
 const {noticeDestination}=await import("../src/notice-rules.js");
 assert.deepEqual(noticeDestination({page:"friends",friend:"Alice"}),{page:"friends",friend:"Alice"});
 assert.deepEqual(noticeDestination({page:"friends",friend:123}),{page:"friends"});
});
