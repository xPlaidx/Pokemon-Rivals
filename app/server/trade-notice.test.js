import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { createPush } from "./push.js";
import { tradeWaitingOn, tradeNoticeId, tradeNoticeTarget } from "../shared/trade-notice.js";
import { noticeDestination } from "../src/notice-rules.js";

test("a new offer alerts only its recipient, and a return pick makes it actionable for the sender", () => {
  const trade = { names: ["Alice", "Bob"], status: "open", picks: { Alice: "a" }, confirmed: [], seen: [] };
  assert.equal(tradeWaitingOn(trade, "Alice"), false);
  assert.equal(tradeWaitingOn(trade, "Bob"), true);
  trade.picks.Bob = "b";
  assert.equal(tradeWaitingOn(trade, "Alice"), true);
  trade.confirmed.push("Bob");
  assert.equal(tradeWaitingOn(trade, "Bob"), false);
  trade.status = "done";
  trade.seen.push("Alice");
  assert.equal(tradeWaitingOn(trade, "Alice"), false);
  assert.equal(tradeWaitingOn(trade, "Bob"), true);
});

test("trade notices only open the exact authorized offer or unseen receipt", () => {
  const receipt = { id: "1234ABCD", with: "Bob", status: "done", seen: false };
  const offer = { id: "5432EFAB", with: "Bob", status: "open" };
  assert.equal(tradeNoticeTarget([receipt, offer], offer.id), offer);
  assert.equal(tradeNoticeTarget([receipt, offer], receipt.id), receipt);
  assert.equal(tradeNoticeTarget([{ ...receipt, seen: true }, offer], receipt.id), null);
  assert.equal(tradeNoticeTarget([], offer.id), null);
  assert.equal(tradeNoticeId(`trade-${offer.id}`), offer.id);
  for (const input of [null, "friends", "trade-<script>", "trade-1234ABCDx"]) assert.equal(tradeNoticeId(input), null);
  assert.deepEqual(noticeDestination({ page: "friends", trade: offer.id }), { page: "friends", trade: offer.id });
  assert.deepEqual(noticeDestination({ page: "friends", trade: "invalid" }), { page: "friends" });
});

test("trade pushes respect opt-in and retain a Friends fallback on older phones", async () => {
  const db = new DatabaseSync(":memory:"), sent = [];
  const tokenA = "a".repeat(64), tokenB = "b".repeat(64);
  const push = createPush(db, {
    transport: async (token, payload) => { sent.push({ token, payload }); return { status: 200 }; },
  }, { log: {} });
  try {
    push.register("Alice", tokenA, { friends: true });
    push.register("Bob", tokenB, { friends: false });
    const offer = { title: "Trade offer", body: "Alice wants to trade.", screen: "friends", tradeId: "1234ABCD" };
    await push.notify("Bob", offer);
    assert.equal(sent.length, 0);
    push.register("Bob", tokenB, { friends: true });
    await push.notify("Bob", offer);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].token, tokenB);
    assert.equal(sent[0].payload.screen, "friends");
    assert.equal(sent[0].payload.kind, "friend");
    assert.equal(sent[0].payload.tradeId, "1234ABCD");
    await push.notify("Bob", { ...offer, tradeId: "invalid" });
    assert.equal(sent[1].payload.tradeId, undefined);
  } finally { db.close(); }
});
