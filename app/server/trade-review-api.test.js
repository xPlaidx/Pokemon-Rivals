import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { giveThree } from "./test-support/friend-team.js";

test("a stale review cannot confirm a changed trade, but older clients still work", { timeout: 30000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-trade-review-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local server startup timed out")), 10000);
    child.once("error", reject);
    child.stdout.on("data", chunk => {
      const port = String(chunk).match(/127\.0\.0\.1:(\d+)/)?.[1];
      if (port) { clearTimeout(timer); resolve(`http://127.0.0.1:${port}/api/`); }
    });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const ok = async (...args) => {
    const result = await call(...args);
    assert.equal(result.status, 200, JSON.stringify(result.data));
    return result.data;
  };
  const names = ["ReviewAlice", "ReviewBob"];
  const [a, b] = await Promise.all(names.map(name => ok("auth", {
    name, email: `${name}@example.test`, password: "testing-password-123", register: true,
  }).then(r => r.token)));
  await ok("friends/request", { name: names[1] }, a);
  await ok("friends/respond", { name: names[0], accept: true }, b);
  const idsOf = giveThree(dir, names);
  const [alicePick] = idsOf(names[0]);
  const [originalPick, newPick] = idsOf(names[1]);
  const { id } = await ok("trades/offer", { name: names[1], id: alicePick }, a);
  const initial = await ok("trades/choose", { id, mon: originalPick }, b);
  const changed = await ok("trades/choose", { id, mon: newPick }, b);
  assert.ok(changed.reviewVersion > initial.reviewVersion);
  await ok("trades/confirm", { id, reviewVersion: changed.reviewVersion }, b);
  const stale = await call("trades/confirm", { id, reviewVersion: initial.reviewVersion }, a);
  assert.equal(stale.status, 409);
  assert.match(stale.data.error, /offer changed/);
  const review = (await ok("trades", undefined, a)).trades.find(r => r.id === id);
  assert.equal(review.status, "open");
  assert.equal(review.iConfirmed, false);
  assert.equal(review.theyConfirmed, true);
  assert.equal(review.theirs.id, newPick);
  const own = (await ok("me", undefined, a)).party.map(c => c.id);
  assert.ok(own.includes(alicePick) && !own.includes(newPick));
  const settled = await ok("trades/confirm", { id, reviewVersion: review.reviewVersion }, a);
  assert.equal(settled.trade.status, "done");
  assert.equal(settled.trade.theirs.id, newPick);
  const second = await ok("trades/offer", { name: names[1], id: settled.trade.theirs.id }, a);
  assert.notEqual(second.id, id);
  await ok("trades/choose", { id: second.id, mon: originalPick }, b);
  const legacy = await ok("trades/confirm", { id: second.id }, a);
  assert.equal(legacy.trade.iConfirmed, true);
});
