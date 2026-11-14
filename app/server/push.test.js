import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync, createPublicKey, verify } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPush, providerToken, configurePush } from "./push.js";

const TOKEN_A = "a".repeat(64),
  TOKEN_B = "b".repeat(64);
const silent = { error() {} };

test("the provider token is a valid ES256 JWT for the team and key", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwt = providerToken({ key: privateKey, keyId: "ABC123DEFG", teamId: "YJPE549SGN" }, 1_700_000_000_000);
  const [head, claims, signature] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url")), { alg: "ES256", kid: "ABC123DEFG" });
  assert.deepEqual(JSON.parse(Buffer.from(claims, "base64url")), { iss: "YJPE549SGN", iat: 1_700_000_000 });
  assert.ok(verify("sha256", Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));
});

test("nothing is configured without the key file, and a half-set-up key is explained", async () => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-push-"));
  try {
    assert.equal(configurePush(dir, {}), null);
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    await writeFile(join(dir, ".apns-key.p8"), privateKey.export({ type: "pkcs8", format: "pem" }));
    assert.throws(() => configurePush(dir, {}), /RIVALS_APNS_KEY_ID/);
    const ok = configurePush(dir, { RIVALS_APNS_KEY_ID: "ABC123DEFG", RIVALS_APNS_TEAM_ID: "YJPE549SGN" });
    assert.equal(ok.host, "api.sandbox.push.apple.com");
    assert.equal(ok.topic, "dev.rivals.prototype");
    assert.equal(configurePush(dir, { RIVALS_APNS_KEY_ID: "ABC123DEFG", RIVALS_APNS_TEAM_ID: "YJPE549SGN", RIVALS_APNS_ENV: "production" }).host, "api.push.apple.com");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("pushes go to every phone a trainer registered, a phone belongs to one trainer, and dead tokens are forgotten", async () => {
  const sent = [];
  let answer = { status: 200 };
  const push = createPush(new DatabaseSync(":memory:"), { transport: async (device, payload) => (sent.push({ device, payload }), answer) }, { log: silent });
  push.register("Alice", TOKEN_A);
  push.register("Alice", TOKEN_B);
  await push.notify("Alice", { title: "Friend request", body: "Bob wants to be your friend.", screen: "friends" });
  assert.deepEqual(sent.map((s) => s.device).sort(), [TOKEN_A, TOKEN_B]);
  assert.equal(sent[0].payload.aps.alert.title, "Friend request");
  assert.equal(sent[0].payload.screen, "friends");
  assert.equal(sent[0].payload.aps.sound, "default");

  // signing in as someone else moves the phone
  push.register("Bob", TOKEN_A);
  assert.deepEqual(push.tokensFor("Alice"), [TOKEN_B]);
  assert.deepEqual(push.tokensFor("Bob"), [TOKEN_A]);
  sent.length = 0;
  await push.notify("Carol", { title: "x", body: "y" });
  assert.equal(sent.length, 0, "no phone, no push");

  // Apple says the token is dead: it is dropped
  answer = { status: 400, reason: "BadDeviceToken" };
  await push.notify("Alice", { title: "x", body: "y" });
  assert.deepEqual(push.tokensFor("Alice"), []);
  push.register("Alice", TOKEN_B);
  answer = { status: 410, reason: "Unregistered" };
  await push.notify("Alice", { title: "x", body: "y" });
  assert.deepEqual(push.tokensFor("Alice"), []);
  // a temporary failure keeps the token
  push.register("Alice", TOKEN_B);
  answer = { status: 503, reason: "ServiceUnavailable" };
  await push.notify("Alice", { title: "x", body: "y" });
  assert.deepEqual(push.tokensFor("Alice"), [TOKEN_B]);
  push.unregister(TOKEN_B);
  assert.deepEqual(push.tokensFor("Alice"), []);
  // not configured: it quietly does nothing
  assert.deepEqual(await createPush(new DatabaseSync(":memory:"), null).notify("Alice", { title: "x", body: "y" }), []);
});

test("friend requests, accepts and challenges send pushes through the server", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-push-api-"));
  const log = join(dir, "pushes.jsonl");
  await writeFile(log, "");
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1", RIVALS_APNS_FAKE: log },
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
  const pushes = async () => (await readFile(log, "utf8")).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const wait = async (n) => {
    for (let i = 0; i < 40 && (await pushes()).length < n; i++) await new Promise((r) => setTimeout(r, 50));
    return pushes();
  };
  const password = "testing-password-123";
  const signUp = async (name) => (await call("auth", { name, email: `${name.toLowerCase()}@example.test`, password, register: true })).data.token;
  const [alice, bob] = [await signUp("Alice"), await signUp("Bobby")];
  assert.equal((await fetch(base + "health").then((r) => r.json())).push, true);

  assert.equal((await call("push/register", { token: "nope" }, bob)).status, 400, "only real device tokens");
  assert.equal((await call("push/register", { token: TOKEN_A }, alice)).status, 204);
  assert.equal((await call("push/register", { token: TOKEN_B }, bob)).status, 204);

  await call("friends/request", { name: "Bobby" }, alice);
  let sent = await wait(1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].token, TOKEN_B, "Bobby's phone");
  assert.match(sent[0].aps.alert.body, /Alice wants to be your friend/);
  assert.equal(sent[0].screen, "friends");

  await call("friends/respond", { name: "Alice", accept: true }, bob);
  sent = await wait(2);
  assert.equal(sent[1].token, TOKEN_A, "Alice hears it was accepted");
  assert.match(sent[1].aps.alert.title, /accepted/);

  await call("friends/challenge", { name: "Bobby", mode: "owned" }, alice);
  sent = await wait(3);
  assert.equal(sent[2].token, TOKEN_B);
  assert.equal(sent[2].aps.alert.title, "Battle challenge");
  assert.match(sent[2].aps.alert.body, /Alice challenged you to a friendly battle/);

  // a declined request sends nothing; unregistering stops pushes
  assert.equal((await call("push/unregister", { token: TOKEN_B }, bob)).status, 204);
  await call("rooms/" + (await call("rooms", undefined, bob)).data[0].id + "/decline", {}, bob);
  const carol = await signUp("Carol");
  await call("friends/request", { name: "Bobby" }, carol);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal((await pushes()).length, 3, "Bobby turned notifications off: nothing more is sent");
});
