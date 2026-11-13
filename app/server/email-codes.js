import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";

const lifetime = 10 * 60_000;
const cooldown = 60_000;
const dailyLimit = 30;

export function configureEmailCodes(dataDir, env = process.env) {
  if (env.RIVALS_EMAIL_CODES !== "1") return null;
  const key = readFileSync(`${dataDir}/.brevo-api-key`, "utf8").trim();
  const secret = readFileSync(`${dataDir}/.email-code-secret`, "utf8").trim();
  const verification = Number(env.RIVALS_BREVO_VERIFY_TEMPLATE);
  const recovery = Number(env.RIVALS_BREVO_RESET_TEMPLATE);
  if (
    !key ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    !Number.isSafeInteger(verification) ||
    verification < 1 ||
    !Number.isSafeInteger(recovery) ||
    recovery < 1 ||
    recovery === verification
  )
    throw new Error("Invalid email code configuration.");
  return {
    secret,
    async send(purpose, email, code) {
      const result = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        headers: { "api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: purpose === "verify" ? verification : recovery,
          to: [{ email }],
          params: {
            [purpose === "verify" ? "verify_code" : "reset_code"]: code,
          },
        }),
      });
      await result.body?.cancel();
      if (result.status !== 201)
        throw new Error(`Brevo returned HTTP ${result.status}`);
    },
  };
}

export function createEmailCodes(db, { secret, send }, now = Date.now) {
  const digest = (purpose, email, code) =>
    createHmac("sha256", secret)
      .update(JSON.stringify([purpose, email, code]))
      .digest("hex");
  const get = db.prepare(
    "SELECT * FROM email_codes WHERE purpose=? AND email=?",
  );
  const expire = db.prepare("DELETE FROM email_codes WHERE expires_at<=?");
  const put = db.prepare(`
    INSERT OR REPLACE INTO email_codes (purpose,email,digest,sent_at,expires_at,remaining)
    VALUES (?,?,?,?,?,?)
  `);
  const decrement = db.prepare(
    "UPDATE email_codes SET remaining=remaining-1 WHERE purpose=? AND email=?",
  );
  const remove = db.prepare(
    "DELETE FROM email_codes WHERE purpose=? AND email=?",
  );
  const pruneQuota = db.prepare("DELETE FROM email_send_quota WHERE day<?");
  const reserve = db.prepare(`
    INSERT INTO email_send_quota (day,total) VALUES (?,1)
    ON CONFLICT(day) DO UPDATE SET total=total+1 WHERE total<?
  `);

  function transaction(action) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = action();
      db.exec("COMMIT");
      return value;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return {
    async issue(purpose, email, eligible) {
      const time = now();
      const code = String(randomInt(1_000_000)).padStart(6, "0");
      const issued = transaction(() => {
        expire.run(time);
        const previous = get.get(purpose, email);
        // A resend may supersede an active code. An exhausted code stays
        // locked until expiry, even if another resend is requested.
        if (
          previous &&
          (!previous.remaining || time - previous.sent_at < cooldown)
        )
          return false;
        if (!eligible()) return false;
        const day = Math.floor(time / 86_400_000);
        pruneQuota.run(day);
        if (!reserve.run(day, dailyLimit).changes) return false;
        put.run(
          purpose,
          email,
          digest(purpose, email, code),
          time,
          previous?.expires_at ?? time + lifetime,
          previous?.remaining ?? 5,
        );
        return true;
      });
      if (issued) await send(purpose, email, code);
    },
    redeem(purpose, email, code, action) {
      if (typeof code !== "string" || code.length !== 6 || /[^0-9]/.test(code))
        return undefined;
      return transaction(() => {
        const row = get.get(purpose, email);
        if (!row || row.expires_at <= now() || !row.remaining) return undefined;
        const expected = Buffer.from(row.digest, "hex");
        const candidate = Buffer.from(digest(purpose, email, code), "hex");
        if (!timingSafeEqual(expected, candidate)) {
          decrement.run(purpose, email);
          return undefined;
        }
        const result = action();
        if (result) remove.run(purpose, email);
        return result;
      });
    },
  };
}
