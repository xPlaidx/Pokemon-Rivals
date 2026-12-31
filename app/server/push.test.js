import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync, createPublicKey, verify } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { giveThree } from "./test-support/friend-team.js";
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

  const three = giveThree(dir, ["Alice", "Bobby"]);
  const challenge = await call("friends/challenge", { name: "Bobby", mode: "owned", team: three("Alice") }, alice);
  const challengeId = challenge.data.id;
  sent = await wait(3);
  assert.equal(sent[2].token, TOKEN_B);
  assert.equal(sent[2].aps.alert.title, "Battle request");
  assert.match(challengeId, /^[0-9A-F]{8}$/);
  assert.equal(sent[2].battleRoomId, challengeId);
  assert.match(sent[2].aps.alert.body, /Alice wants to battle you in a friendly battle/);

  // every friend push is tagged so an open app can look for it right away
  assert.equal(sent[2].kind, "friend");
  assert.equal(sent[0].kind, "friend");

  // a direct message reaches the friend's phone with a one-line preview; collapsing keeps one banner per sender
  const text = `Hello there\nfriend ${"x".repeat(150)}`;
  await call("messages/send", { name: "Bobby", text, clientId: "client-msg-0001" }, alice);
  sent = await wait(4);
  assert.equal(sent[3].token, TOKEN_B);
  assert.equal(sent[3].aps.alert.title, "Alice");
  assert.ok(!sent[3].aps.alert.body.includes("\n") && sent[3].aps.alert.body.length <= 100 && sent[3].aps.alert.body.startsWith("Hello there friend"));
  assert.equal(sent[3].collapseId, "msg-Alice");
  assert.equal(sent[3].screen, "friends");

  // a group message reaches every other member and not the sender
  const created = await call("groups/create", { name: "Rivals", members: ["Bobby"], clientId: "client-grp-0001" }, alice);
  const group = created.data.group;
  await call("groups/send", { group: group.id, text: "Ready?", clientId: "client-msg-0002" }, bob);
  sent = await wait(5);
  assert.equal(sent[4].token, TOKEN_A, "Alice hears Bobby's group message");
  assert.equal(sent[4].aps.alert.title, "Rivals");
  assert.equal(sent[4].aps.alert.body, "Bobby: Ready?");

  // the host hears the challenge was accepted
  const room = (await call("rooms", undefined, bob)).data[0];
  assert.equal((await call("rooms/join", { code: room.id }, bob)).status, 200);
  await call(`rooms/${room.id}/accept`, { team: three("Bobby") }, bob);
  sent = await wait(6);
  assert.equal(sent[5].token, TOKEN_A);
  assert.equal(sent[5].aps.alert.title, "Battle accepted");

  // unregistering stops pushes
  assert.equal((await call("push/unregister", { token: TOKEN_B }, bob)).status, 204);
  const carol = await signUp("Carol");
  await call("friends/request", { name: "Bobby" }, carol);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal((await pushes()).length, 6, "Bobby turned notifications off: nothing more is sent");
});

test("a finished friend battle tells both trainers the result, and the friends opt-out stops all friend pushes", async () => {
  const sent = [];
  const push = createPush(new DatabaseSync(":memory:"), { transport: async (device, payload) => (sent.push({ device, payload }), { status: 200 }) }, { log: silent });
  push.register("Alice", TOKEN_A, { friends: false, updates: true });
  push.register("Bob", TOKEN_B, { friends: true, updates: false });
  await push.notify("Alice", { title: "Friend request", body: "x", screen: "friends" });
  await push.notify("Bob", { title: "Battle over", body: "You beat Alice!", screen: "friends" });
  assert.deepEqual(sent.map((s) => [s.device, s.payload.kind]), [[TOKEN_B, "friend"]]);
});

test("update pushes go to every phone that wants them, once per build, and never to phones that opted out", async () => {
  const sent = [];
  const push = createPush(new DatabaseSync(":memory:"), { transport: async (device, payload, _t, options) => (sent.push({ device, payload, options }), { status: 200 }) }, { log: silent });
  push.register("Alice", TOKEN_A); // wants everything
  push.register("Bob", TOKEN_B, { friends: false, updates: true });
  push.register("Carol", "c".repeat(64), { friends: true, updates: false });
  await push.notifyUpdates({ title: "Beta 0.1.12 is available", body: "x", screen: "update", kind: "update", build: 118 }, { collapseId: "update-118" });
  assert.deepEqual(sent.map((s) => s.device).sort(), [TOKEN_A, TOKEN_B]);
  assert.equal(sent[0].payload.kind, "update");
  assert.equal(sent[0].payload.build, 118);
  assert.equal(sent[0].payload.screen, "update");
  assert.equal(sent[0].options.collapseId, "update-118");
  sent.length = 0;
  await push.notify("Bob", { title: "Friend request", body: "y" });
  assert.equal(sent.length, 0, "Bob turned friend pushes off");
  await push.notifyOwn("Bob", { title: "Test", body: "z" });
  assert.equal(sent.length, 1, "a test still reaches his phone");
  assert.equal(push.updateCount(), 2);
});

test("a new build is announced once; the first run and restarts announce nothing", async (t) => {
  const { createUpdateAnnouncer } = await import("./update-announcer.js");
  const dir = await mkdtemp(join(tmpdir(), "rivals-announce-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const sent = [];
  let latest = { build: 116, version: "0.1.10", displayVersion: "Beta 0.1.10", notes: ["Dots match."] };
  const push = { configured: true, notifyUpdates: async (m, o) => (sent.push({ m, o }), [{ status: 200 }]) };
  const make = () => createUpdateAnnouncer({ dataDir: dir, ota: { latest: () => latest }, push, log: silent });
  assert.equal(await make().check(), "baseline", "deploying the server must not announce the build that is already out");
  assert.equal(await make().check(), "none");
  latest = { build: 117, version: "0.1.11", displayVersion: "Beta 0.1.11", notes: ["Goals pills fit.", "More"] };
  const a = make();
  assert.equal(await a.check(), "sent");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].m.title, "Beta 0.1.11 is available");
  assert.equal(sent[0].m.body, "A new version of Pokemon Rivals is ready to install.");
  assert.equal(sent[0].m.build, 117);
  assert.equal(sent[0].o.collapseId, "update-117");
  assert.equal(await a.check(), "none");
  assert.equal(await make().check(), "none", "a restart does not repeat it");
  latest = { build: 115, version: "0.1.09", displayVersion: "Beta 0.1.09", notes: [] }; // a rollback is not an update
  assert.equal(await make().check(), "none");
  assert.equal(sent.length, 1);
  // push not set up: still remembered, nothing sent, nothing breaks
  latest = { build: 118, version: "0.1.12", displayVersion: "Beta 0.1.12", notes: [] };
  const quiet = createUpdateAnnouncer({ dataDir: dir, ota: { latest: () => latest }, push: { configured: false, notifyUpdates: async () => assert.fail("must not send") }, log: silent });
  assert.equal(await quiet.check(), "sent");
});

test("the running server announces a newly published build to registered phones and can send a test push", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-announce-api-"));
  const log = join(dir, "pushes.jsonl");
  await writeFile(log, "");
  const ipa = Buffer.from("PK-fake");
  const publish = async (build, version) => {
    await mkdir(join(dir, "releases", String(build)), { recursive: true });
    await writeFile(join(dir, "releases", String(build), "release.json"), JSON.stringify({ build, version, bundleId: "dev.rivals.prototype", notes: ["Faster battles."], size: ipa.length }));
    await writeFile(join(dir, "releases", String(build), "Rivals.ipa"), ipa);
    await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build }));
  };
  await publish(116, "0.1.10");
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1", RIVALS_APNS_FAKE: log, RIVALS_PUBLIC_URL: "https://release.example.test:10000", RIVALS_ANNOUNCE_MS: "100" },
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
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const pushes = async () => (await readFile(log, "utf8")).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const waitFor = async (n) => {
    for (let i = 0; i < 80 && (await pushes()).length < n; i++) await new Promise((r) => setTimeout(r, 50));
    return pushes();
  };
  const password = "testing-password-123";
  const alice = (await call("auth", { name: "Alice", email: "alice@example.test", password, register: true })).data.token;
  const bob = (await call("auth", { name: "Bobby", email: "bobby@example.test", password, register: true })).data.token;
  await call("push/register", { token: TOKEN_A }, alice); // wants updates
  await call("push/register", { token: TOKEN_B, updates: false }, bob); // opted out of update pushes

  await new Promise((r) => setTimeout(r, 400));
  assert.equal((await pushes()).length, 0, "the build that was already published is not announced");
  await publish(117, "0.1.11");
  const sent = await waitFor(1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].token, TOKEN_A, "only the phone that wants update pushes");
  assert.equal(sent[0].aps.alert.title, "Beta 0.1.11 is available");
  assert.equal(sent[0].kind, "update");
  assert.equal(sent[0].screen, "update");
  assert.equal(sent[0].build, 117);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal((await pushes()).length, 1, "announced once");

  const test1 = await call("push/test", {}, alice);
  assert.equal(test1.data.ok, true);
  assert.equal((await call("push/test", {}, alice)).status, 429, "rate limited");
  assert.equal((await call("push/test", {}, (await call("auth", { name: "Carol", email: "carol@example.test", password, register: true })).data.token)).data.reason, "no-device");
});
