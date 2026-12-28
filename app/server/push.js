import { isBattleInviteId } from "../shared/notification-destinations.js";
// Push notifications for events that happen while the app is closed (a friend request, a battle challenge).
// The server sends them through Apple's push service (APNs) using an APNs auth key. Nothing is sent unless the
// key is configured, and the app only registers its device once the player turns the notification on.
//
// Setup (once): in the Apple Developer account create an APNs key (Keys > + > Apple Push Notifications service),
// download the .p8 file, put it in the server's data folder as `.apns-key.p8` (readable only by the server user),
// and set RIVALS_APNS_KEY_ID (the key's 10-character ID) and RIVALS_APNS_TEAM_ID (the team's 10-character ID).
// Optional: RIVALS_APNS_TOPIC (the app's bundle id; default below) and RIVALS_APNS_ENV ("sandbox" for apps
// installed from Xcode or an IPA signed for development, "production" for TestFlight and the App Store).
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, existsSync, appendFileSync } from "node:fs";
import http2 from "node:http2";
import { isTradeNoticeId } from "../shared/trade-notice.js";

export const DEFAULT_TOPIC = "dev.rivals.prototype";
const b64url = (input) => Buffer.from(input).toString("base64url");

export function configurePush(dataDir, env = process.env) {
  // Test hook: record what would have been sent instead of contacting Apple.
  if (env.NODE_ENV === "test" && env.RIVALS_APNS_FAKE)
    return {
      fake: true,
      transport: async (_device, payload, token, options) => {
        appendFileSync(env.RIVALS_APNS_FAKE, JSON.stringify({ token, ...payload, ...(options?.collapseId ? { collapseId: options.collapseId } : {}) }) + "\n");
        return { status: 200 };
      },
    };
  const keyFile = `${dataDir}/.apns-key.p8`;
  if (!existsSync(keyFile)) return null;
  const keyId = env.RIVALS_APNS_KEY_ID,
    teamId = env.RIVALS_APNS_TEAM_ID;
  if (!/^[A-Z0-9]{10}$/.test(keyId || "") || !/^[A-Z0-9]{10}$/.test(teamId || ""))
    throw Error("Set RIVALS_APNS_KEY_ID and RIVALS_APNS_TEAM_ID (each 10 letters and numbers) to use push notifications.");
  const key = createPrivateKey(readFileSync(keyFile, "utf8"));
  return {
    key,
    keyId,
    teamId,
    topic: env.RIVALS_APNS_TOPIC || DEFAULT_TOPIC,
    host: env.RIVALS_APNS_ENV === "production" ? "api.push.apple.com" : "api.sandbox.push.apple.com",
  };
}

// The signed token Apple asks for (ES256). It is valid for an hour; one is reused for 40 minutes.
export function providerToken(config, now = Date.now()) {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: config.keyId }));
  const claims = b64url(JSON.stringify({ iss: config.teamId, iat: Math.floor(now / 1000) }));
  const signature = sign("sha256", Buffer.from(`${head}.${claims}`), { key: config.key, dsaEncoding: "ieee-p1363" });
  return `${head}.${claims}.${b64url(signature)}`;
}

// One request to Apple. Resolves { status, reason } and never throws.
function apnsRequest(config, jwt, deviceToken, body, { collapseId } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      try {
        client.close();
      } catch {}
      resolve(value);
    };
    const client = http2.connect(`https://${config.host}`);
    client.on("error", (e) => finish({ status: 0, reason: e.code || e.message }));
    const timer = setTimeout(() => finish({ status: 0, reason: "timeout" }), 10000);
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${deviceToken}`,
      authorization: `bearer ${jwt}`,
      "apns-topic": config.topic,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
      ...(collapseId ? { "apns-collapse-id": String(collapseId).slice(0, 64) } : {}),
    });
    let status = 0,
      data = "";
    req.on("response", (headers) => (status = headers[":status"]));
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      clearTimeout(timer);
      let reason = "";
      try {
        reason = JSON.parse(data || "{}").reason || "";
      } catch {}
      finish({ status, reason });
    });
    req.on("error", (e) => finish({ status: 0, reason: e.code || e.message }));
    req.end(JSON.stringify(body));
  });
}

// Apple says these mean the phone no longer wants pushes from this app, so the token is forgotten.
const DEAD = new Set(["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"]);

export function createPush(db, config, { now = Date.now, log = console } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS push_tokens (
      token TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS push_tokens_name ON push_tokens(name);
  `);
  // Which kinds of push each phone wants (friend requests/challenges, app updates). Older databases get the columns.
  for (const column of ["friends", "updates"]) {
    try {
      db.exec(`ALTER TABLE push_tokens ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 1`);
    } catch {}
  }
  try { db.exec("ALTER TABLE push_tokens ADD COLUMN gifts INTEGER NOT NULL DEFAULT 0"); } catch {}
  const upsert = db.prepare(
    "INSERT INTO push_tokens (token,name,updated_at,friends,updates,gifts) VALUES (?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET name=excluded.name, updated_at=excluded.updated_at, friends=excluded.friends, updates=excluded.updates, gifts=excluded.gifts",
  );
  const forName = db.prepare("SELECT token FROM push_tokens WHERE name=? AND friends=1");
  const forNameAny = db.prepare("SELECT token FROM push_tokens WHERE name=?");
  const forGiftName = db.prepare("SELECT token FROM push_tokens WHERE name=? AND gifts=1");
  const forUpdates = db.prepare("SELECT token FROM push_tokens WHERE updates=1");
  const drop = db.prepare("DELETE FROM push_tokens WHERE token=?");
  const dropName = db.prepare("DELETE FROM push_tokens WHERE name=?");
  let cached = { at: 0, jwt: "" };
  const jwt = () => {
    const t = now();
    if (!cached.jwt || t - cached.at > 40 * 60_000) cached = { at: t, jwt: providerToken(config, t) };
    return cached.jwt;
  };
  async function deliver(rows, { title, body, screen = "home", kind, build, tradeId, battleRoomId }, { collapseId } = {}) {
    if (!config) return [];
    const payload = { aps: { alert: { title, body }, sound: "default", "thread-id": "rivals" }, screen };
    if (kind) payload.kind = kind;
    if (build) payload.build = build;
    if (screen === "friends" && isTradeNoticeId(tradeId)) payload.tradeId = tradeId;
    if (screen === "friends" && isBattleInviteId(battleRoomId)) payload.battleRoomId = battleRoomId;
    return Promise.all(
      rows.map(async ({ token }) => {
        try {
          const result = await transport(token, payload, token, { collapseId });
          // One line per phone (only the last 6 characters of its token), so "sent but nothing arrived" can be traced.
          log.log?.(`Push ${kind || "alert"} to ...${token.slice(-6)}: ${result.status}${result.reason ? ` ${result.reason}` : ""}`);
          if (result.status === 410 || DEAD.has(result.reason)) drop.run(token);
          else if (result.status !== 200) log.error?.(`Push failed (${result.status} ${result.reason || ""})`);
          return result;
        } catch (error) {
          log.error?.("Push failed:", error.message);
          return { status: 0, reason: error.message };
        }
      }),
    );
  }
  const transport = config?.transport || ((device, payload, _token, options) => apnsRequest(config, jwt(), device, payload, options));
  return {
    configured: !!config,
    // A phone belongs to one trainer at a time: signing in as someone else moves the token.
    register: (name, token, { friends = true, updates = true, gifts = false } = {}) => void upsert.run(token, name, now(), friends ? 1 : 0, updates ? 1 : 0, gifts ? 1 : 0),
    unregister: (token) => void drop.run(token),
    forget: (name) => void dropName.run(name),
    tokensFor: (name) => forNameAny.all(name).map((r) => r.token),
    count: () => db.prepare("SELECT COUNT(*) AS n FROM push_tokens").get().n,
    updateCount: () => forUpdates.all().length,
    // Sends to every phone this trainer registered for friend pushes. Fire and forget: a failure never breaks the game action.
    // Every friend push is tagged kind "friend", so the phone can tell the open app to look for it right away.
    notify(name, message, options) {
      return deliver(forName.all(name), { kind: "friend", ...message }, options);
    },
    // A trainer's own phones, whatever they opted into (the "send a test" button).
    notifyOwn(name, message, options) {
      return deliver(forNameAny.all(name), message, options);
    },
    // Use only the frozen gift recipients, and only devices that explicitly opted into gifts.
    notifyGifts(names, campaign) {
      const rows = [...new Set(names)].flatMap(name => forGiftName.all(name));
      return deliver(rows, {
        title: "You’ve got a gift", body: "Open Pokémon Rivals to see what you received.",
        screen: "gift", kind: "gift",
      }, { collapseId: `gift-${campaign}` });
    },
    // Every phone that asked for app-update pushes (the same message is sent once per phone).
    notifyUpdates(message, options) {
      return deliver(forUpdates.all(), message, options);
    },
  };
}
