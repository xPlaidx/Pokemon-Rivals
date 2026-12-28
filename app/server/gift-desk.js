import { idleBallReservation } from "../shared/idle-sessions.js";
import express from "express";
import { parseGiftImage } from "./gift-image.js";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { addEgg } from "../shared/eggs.js";
import { ITEMS, ensureItems } from "../shared/items.js";
import { addMoney, MONEY_CAP } from "../shared/money.js";
import { STACK_MAX } from "../shared/stack.js";
import { HEART_SCALE, HEART_SCALE_VALUE, EV_RESET_ITEM_VALUES, isRetiredItem } from "../shared/retired-items.js";

const BALLS = { basic: ["balls", "Poké Ball"], great: ["great", "Great Ball"], ultra: ["ultra", "Ultra Ball"], master: ["master", "Master Ball"] };
const DEFAULT_TITLE = "You've been given a gift";
const MAX_DRAFT_MS = 15 * 60_000;
const describe = (gift) => (gift.kind === "shiny-egg"
  ? { kind: gift.kind, amount: 1, name: "Guaranteed Shiny Egg" }
  : gift.kind === "money" ? { kind: "money", amount: gift.amount, name: gift.amount === 1 ? "Pokédollar" : "Pokédollars" }
  : { kind: "item", id: gift.id, amount: gift.amount, name: BALLS[gift.id]?.[1] || ITEMS[gift.id]?.name });
export function parseGiftDraft(input) {
  const title = typeof input?.title === "string" ? input.title.trim() || DEFAULT_TITLE : DEFAULT_TITLE;
  const message = typeof input?.message === "string" ? input.message.trim() : "";
  const gift = input?.gift;
  const audience = input?.audience ?? "all";
  if (!["all", "beta", "main"].includes(audience)) throw Error("Choose All accounts, Beta, or Main.");
  if (title.length > 64 || message.length > 280) throw Error("Use at most 64 characters for the title and 280 for the message.");
  const image = parseGiftImage(input?.image);
  const draft = { title, message, audience, ...(image && { image }) };
  if (gift?.kind === "shiny-egg") return { ...draft, gift: describe(gift) };
  if (gift?.kind === "money") {
    if (!Number.isSafeInteger(gift.amount) || gift.amount < 1 || gift.amount > MONEY_CAP) throw Error("Enter a valid whole Pokédollar amount.");
    return { ...draft, gift: describe(gift) };
  }
  if (gift?.kind !== "item" || gift.id === HEART_SCALE || typeof gift.id !== "string" || !(Object.hasOwn(BALLS, gift.id) || Object.hasOwn(ITEMS, gift.id)) ||
      !Number.isInteger(gift.amount) || gift.amount < 1 || gift.amount > 99) {
    throw Error("Choose a valid item and an amount from 1 to 99, or one guaranteed shiny egg.");
  }
  return { ...draft, gift: describe(gift) };
}

function reward(p, gift, now) {
  if (gift.kind === "money") {
    if ((p.money || 0) + gift.amount > MONEY_CAP) return false;
    return addMoney(p, gift.amount) === gift.amount;
  }
  if (gift.kind === "shiny-egg") {
    // A common regional pool always works for a new trainer. The hatch is guaranteed shiny,
    // but the actual species keeps the usual surprise and legality checks.
    addEgg(p, { tier: "common", source: "reward", now }).guaranteedShiny = true;
    p.giftDeskEggsReceivedCount = (p.giftDeskEggsReceivedCount || 0) + 1;
    return true;
  }
  ensureItems(p);
  const ball = BALLS[gift.id]?.[0];
  const bag = ball ? p : p.items;
  const key = ball || gift.id;
  const have = bag[key] || 0;
  if (have + gift.amount + idleBallReservation(p,key) > STACK_MAX) return false; // Keep the delivery pending rather than lose part of it.
  bag[key] = have + gift.amount;
  return true;
}

export function createGiftDesk(db, { now = Date.now, id = randomUUID } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gift_desk_campaigns (
      id TEXT PRIMARY KEY, payload TEXT NOT NULL, prepared INTEGER NOT NULL, sent INTEGER
    );
    CREATE TABLE IF NOT EXISTS gift_desk_recipients (
      campaign TEXT NOT NULL, trainer TEXT NOT NULL,
      PRIMARY KEY (campaign, trainer)
    );
    CREATE INDEX IF NOT EXISTS gift_desk_trainer ON gift_desk_recipients(trainer);
    CREATE TABLE IF NOT EXISTS gift_desk_channels (
      trainer TEXT PRIMARY KEY, channel TEXT NOT NULL CHECK(channel IN ('beta', 'main')),
      verified_until INTEGER, reported INTEGER NOT NULL
    );
  `);
  const find = db.prepare("SELECT * FROM gift_desk_campaigns WHERE id=?");
  const targetCount = db.prepare("SELECT count(*) AS n FROM gift_desk_recipients WHERE campaign=?");
  const forPlayer = db.prepare("SELECT c.id FROM gift_desk_recipients r JOIN gift_desk_campaigns c ON c.id=r.campaign WHERE r.trainer=? AND c.sent IS NOT NULL ORDER BY c.sent, c.id");
  const parse = (row) => ({ id: row.id, audience: "all", ...JSON.parse(row.payload), recipients: targetCount.get(row.id).n, sentAt: row.sent ?? null });
  function atomic(fn) {
    db.exec("BEGIN IMMEDIATE");
    try { const result = fn(); db.exec("COMMIT"); return result; }
    catch (err) { db.exec("ROLLBACK"); throw err; }
  }
  return {
    options: [...Object.entries(BALLS).map(([id, [, name]]) => ({ id, name })), ...Object.entries(ITEMS).filter(([id]) => id !== HEART_SCALE).map(([id, item]) => ({ id, name: item.name }))].sort((a, b) => a.name.localeCompare(b.name)),
    reportChannel(p, channel, verifiedUntil = null) {
      if (!p?.trainerId || p.simulated || !["beta","main"].includes(channel)) return false;
      const at = now();
      if (channel === "beta" && (!Number.isSafeInteger(verifiedUntil) || verifiedUntil < at)) return false;
      db.prepare(`INSERT INTO gift_desk_channels(trainer, channel, verified_until, reported) VALUES(?,?,?,?)
        ON CONFLICT(trainer) DO UPDATE SET channel=excluded.channel, verified_until=excluded.verified_until, reported=excluded.reported`)
        .run(p.trainerId, channel, channel === "beta" ? verifiedUntil : null, at);
      return true;
    },
    preview(input) {
      const payload = parseGiftDraft(input);
      return atomic(() => {
        const ts = now();
        db.prepare("DELETE FROM gift_desk_recipients WHERE campaign IN (SELECT id FROM gift_desk_campaigns WHERE sent IS NULL AND prepared<?)").run(ts - MAX_DRAFT_MS);
        db.prepare("DELETE FROM gift_desk_campaigns WHERE sent IS NULL AND prepared<?").run(ts - MAX_DRAFT_MS);
        const campaign = id();
        db.prepare("INSERT INTO gift_desk_campaigns(id,payload,prepared) VALUES(?,?,?)").run(campaign, JSON.stringify(payload), ts);
        // Freeze the account IDs at preview time. No newly created or local/Guest accounts can slip into a send.
        db.prepare(`INSERT OR IGNORE INTO gift_desk_recipients(campaign,trainer)
          SELECT ?, COALESCE(json_extract(u.data,'$.trainerId'), 'trainer-' || u.name)
          FROM users u LEFT JOIN gift_desk_channels c
            ON c.trainer=COALESCE(json_extract(u.data,'$.trainerId'), 'trainer-' || u.name)
          WHERE COALESCE(json_extract(u.data,'$.simulated'),0)=0
            AND (?='all' OR (c.channel=? AND (c.channel='main' OR c.verified_until>=?)))`)
          .run(campaign,payload.audience,payload.audience,ts);
        return parse(find.get(campaign));
      });
    },
    send(campaign, onSent) {
      let fresh = false;
      const result = atomic(() => {
        const row = typeof campaign === "string" ? find.get(campaign) : null;
        if (!row) throw Error("Preview this gift before sending.");
        if (row.sent !== null) return parse(row);
        const ts = now();
        if (ts - row.prepared >= MAX_DRAFT_MS) throw Error("This preview expired. Preview the gift again.");
        if (!targetCount.get(campaign).n) throw Error("No eligible accounts.");
        db.prepare("UPDATE gift_desk_campaigns SET sent=? WHERE id=?").run(ts, campaign);
        fresh = true;
        return parse(find.get(campaign));
      });
      // The campaign is committed. A preview or repeated confirmation never sends another alert,
      // and an APNs outage never fails the gift or rolls it back.
      if (fresh && onSent) {
        try {
          const names = db.prepare(`SELECT u.name FROM gift_desk_recipients r JOIN users u
            ON r.trainer=COALESCE(json_extract(u.data,'$.trainerId'), 'trainer-' || u.name)
            WHERE r.campaign=?`).all(campaign).map(row => row.name);
          Promise.resolve(onSent(names, campaign)).catch(error => console.error("Gift push failed:", error.message));
        } catch (error) { console.error("Gift push failed:", error.message); }
      }
      return result;
    },
    deliver(p) {
      if (!p?.trainerId || p.simulated) return false;
      let changed = false;
      for (const row of forPlayer.all(p.trainerId)) {
        if (p.giftDeskReceipts?.[row.id]) continue;
        const { title, message, gift: storedGift, image } = JSON.parse(find.get(row.id).payload);
        // Honor gifts published before retirement, but never put the obsolete
        // item back in an adopted save. The money receipt displays what actually arrived.
        const gift = storedGift.kind === "item" && isRetiredItem(p, storedGift.id)
          ? describe({ kind: "money", amount: storedGift.amount * (EV_RESET_ITEM_VALUES[storedGift.id] ?? HEART_SCALE_VALUE) })
          : storedGift;
        if (!reward(p, gift, now())) continue;
        (p.giftDeskReceipts ??= {})[row.id] = { id: row.id, title, message, gift, ...(image && { hasImage: true }), seen: false };
        changed = true;
      }
      return changed;
    },
    image(p, campaign) {
      if (!p?.trainerId || p.simulated || !Object.hasOwn(p.giftDeskReceipts || {}, campaign) ||
          !p.giftDeskReceipts[campaign].hasImage || p.giftDeskReceipts[campaign].seen) return null;
      const row = find.get(campaign);
      return row?.sent != null ? JSON.parse(row.payload).image || null : null;
    },
    seen(p, campaign) {
      if (typeof campaign !== "string" || !Object.hasOwn(p.giftDeskReceipts || {}, campaign)) return false;
      p.giftDeskReceipts[campaign].seen = true;
      return true;
    },
  };
}

export function registerGiftDesk(app, desk, { digestFile, packagedDigest = new URL("./gift-desk-admin.sha256", import.meta.url), onSent }) {
  const assets = new URL("./gift-desk/", import.meta.url);
  const allowedFiles = { "": ["index.html", "html"], "/desk.js": ["desk.js", "js"], "/desk.css": ["desk.css", "css"] };
  for (const [path, [file, type]] of Object.entries(allowedFiles)) {
    app.get("/gift-desk" + path, (req, res) => {
      res.set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
      res.set("X-Content-Type-Options", "nosniff").set("Referrer-Policy", "no-referrer").type(type).send(readFileSync(new URL(file, assets)));
    });
  }
  function allow(req, res, next) {
    let hex = "";
    try { hex = readFileSync(digestFile, "utf8").trim(); }
    catch (error) {
      if (error.code === "ENOENT") { try { hex = readFileSync(packagedDigest, "utf8").trim(); } catch {} }
    }
    if (!/^[a-f0-9]{64}$/.test(hex)) return res.status(503).json({ error: "Gift Desk has not been enabled." });
    const key = /^Bearer ([a-f0-9]{64})$/.exec(req.get("Authorization") || "")?.[1];
    if (!key || !timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(hex, "hex"))) {
      return res.status(403).json({ error: "Gift Desk access code required." });
    }
    next();
  }
  app.get("/gift-desk/options", allow, (_req, res) => res.json(desk.options));
  const previewBody = express.json({ limit: "264kb", inflate: false });
  const sendBody = express.json({ limit: "8kb", inflate: false });
  const bounded = parser => (req, res, next) => parser(req, res, err => {
    if (!err) return next();
    return res.status(err.status === 413 ? 413 : 400).json({ error: "The gift request is invalid or too large." });
  });
  app.post("/gift-desk/preview", allow, bounded(previewBody), (req, res) => {
    try { res.json(desk.preview(req.body)); } catch (err) { res.status(400).json({ error: err.message }); }
  });
  app.post("/gift-desk/send", allow, bounded(sendBody), (req, res) => {
    if (req.body?.confirm !== true) return res.status(400).json({ error: "Confirm the preview before sending." });
    try { res.json(desk.send(req.body.id, onSent)); } catch (err) { res.status(400).json({ error: err.message }); }
  });
}
