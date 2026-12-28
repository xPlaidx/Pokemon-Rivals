import { createHash, randomBytes } from "node:crypto";

const idleLifetime = 60 * 24 * 60 * 60 * 1000;
const hash = (token) => createHash("sha256").update(token).digest("hex");

function bearerHash(authorization) {
  const token = authorization?.slice(7);
  if (
    !authorization?.startsWith("Bearer ") ||
    token.length !== 64 ||
    /[^0-9a-f]/.test(token)
  )
    return null;
  return hash(token);
}

export function createSessionStore(db) {
  const insert = db.prepare(`
    INSERT INTO sessions (token_hash, name, created_at, last_used_at, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  // Check expiry and extend the session in one statement so a concurrent
  // logout cannot be undone and an expired token cannot be revived.
  const touch = db.prepare(`
    UPDATE sessions
    SET last_used_at = max(last_used_at, ?), expires_at = max(expires_at, ?)
    WHERE token_hash = ? AND expires_at > ?
    RETURNING name
  `);
  const remove = db.prepare("DELETE FROM sessions WHERE token_hash = ?");
  const purge = db.prepare("DELETE FROM sessions WHERE expires_at <= ?");

  return {
    create(name) {
      const token = randomBytes(32).toString("hex");
      const now = Date.now();
      insert.run(hash(token), name, now, now, now + idleLifetime);
      return token;
    },
    use(authorization) {
      const tokenHash = bearerHash(authorization);
      if (!tokenHash) return undefined;
      const now = Date.now();
      return touch.get(now, now + idleLifetime, tokenHash, now);
    },
    revoke(authorization) {
      const tokenHash = bearerHash(authorization);
      if (tokenHash) remove.run(tokenHash);
    },
    removeExpired() {
      purge.run(Date.now());
    },
  };
}
