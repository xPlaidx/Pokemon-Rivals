import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export function migrateAccounts(db) {
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(
      "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash TEXT,data TEXT)",
    );
    const columns = db.prepare("PRAGMA table_info(users)").all();
    if (!columns.some(({ name }) => name === "email"))
      db.exec("ALTER TABLE users ADD COLUMN email TEXT");
    if (!columns.some(({ name }) => name === "email_verified_at"))
      db.exec("ALTER TABLE users ADD COLUMN email_verified_at INTEGER");
    db.exec(
      "CREATE UNIQUE INDEX IF NOT EXISTS users_email_nocase ON users(email COLLATE NOCASE)",
    );
    db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL REFERENCES users(name) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        last_used_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
      CREATE INDEX IF NOT EXISTS sessions_user ON sessions(name);
      CREATE TABLE IF NOT EXISTS email_codes (
        purpose TEXT NOT NULL,
        email TEXT NOT NULL,
        digest TEXT NOT NULL,
        sent_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        remaining INTEGER NOT NULL,
        PRIMARY KEY (purpose,email)
      );
      CREATE TABLE IF NOT EXISTS email_send_quota (
        day INTEGER PRIMARY KEY,
        total INTEGER NOT NULL
      );
    `);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim();
  if (email.length > 254 || /[^!-~]/.test(email)) return null;
  const parts = email.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  const atom = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i;
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  const labels = domain.split(".");
  if (
    local.length > 64 ||
    !local.split(".").every((part) => atom.test(part)) ||
    labels.length < 2 ||
    !labels.every((part) => label.test(part))
  )
    return null;
  return email.toLowerCase();
}

export function configureAuthProxy(app, value = "") {
  const addresses = value
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  if (addresses.some((address) => !isIP(address)))
    throw new Error(
      "RIVALS_TRUSTED_PROXY_IPS must contain only literal IP addresses.",
    );
  if (addresses.length) app.set("trust proxy", addresses);
}

export function authRateLimit({ now = Date.now, maxClients = 10000 } = {}) {
  const attempts = new Map();
  let nextSweep = 0;
  const windowMs = 60000;

  return (req, res, next) => {
    const time = now();
    if (time >= nextSweep) {
      for (const [key, rate] of attempts) {
        if (rate.until <= time) attempts.delete(key);
      }
      nextSweep = time + windowMs;
    }

    // Use the socket address if a trusted upstream sent a malformed address.
    const address = ipaddr.process(
      isIP(req.ip) ? req.ip : req.socket.remoteAddress,
    );
    const key =
      address.kind() === "ipv6"
        ? address.parts.slice(0, 4).join(":")
        : address.toString();
    let rate = attempts.get(key);
    if (!rate || rate.until <= time) {
      if (!rate && attempts.size >= maxClients) {
        res.set(
          "Retry-After",
          String(Math.max(1, Math.ceil((nextSweep - time) / 1000))),
        );
        return res
          .status(429)
          .json({ error: "Too many sign-in attempts. Try again shortly." });
      }
      rate = { count: 0, until: time + windowMs };
      attempts.set(key, rate);
    }

    if (rate.count >= 20) {
      res.set("Retry-After", String(Math.ceil((rate.until - time) / 1000)));
      return res
        .status(429)
        .json({ error: "Too many sign-in attempts. Try again in one minute." });
    }
    rate.count++;
    next();
  };
}
