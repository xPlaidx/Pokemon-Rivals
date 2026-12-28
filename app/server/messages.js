// Persistent one-to-one conversations. All names are authenticated/canonical before this store is called.
// Quick replies and invites are fixed phrases, so the app and server never invent free text for them.
export const INVITE_TEXT = { battle: "Want to battle?", trade: "Want to trade?" };
export const REACTIONS = ["❤️", "👍", "😂", "😮", "😢"];
export function createMessageStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS friend_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL, recipient TEXT NOT NULL,
    text TEXT NOT NULL, sent_at INTEGER NOT NULL, client_id TEXT NOT NULL,
    UNIQUE(sender, client_id));
    CREATE INDEX IF NOT EXISTS friend_messages_pair ON friend_messages(sender, recipient, id);
    CREATE INDEX IF NOT EXISTS friend_messages_inbox ON friend_messages(recipient, sender, id);
    CREATE INDEX IF NOT EXISTS friend_messages_rate ON friend_messages(sender, sent_at);
    CREATE TABLE IF NOT EXISTS friend_message_reads (viewer TEXT NOT NULL, friend TEXT NOT NULL,
    through_id INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(viewer, friend));
    CREATE TABLE IF NOT EXISTS friend_message_reactions (message_id INTEGER NOT NULL, user TEXT NOT NULL,
    emoji TEXT NOT NULL, PRIMARY KEY(message_id, user));
    CREATE TABLE IF NOT EXISTS chat_mutes (viewer TEXT NOT NULL, chat TEXT NOT NULL, PRIMARY KEY(viewer, chat));`);
  for (const col of ["kind TEXT NOT NULL DEFAULT 'text'", "deleted INTEGER NOT NULL DEFAULT 0"]) {
    try { db.exec(`ALTER TABLE friend_messages ADD COLUMN ${col}`); } catch { /* column already there */ }
  }
  const typingAt = new Map();
  const cols = "id, sender, recipient, text, sent_at AS sentAt, kind, deleted";
  const shape = (r) => ({ id: r.id, sender: r.sender, recipient: r.recipient, text: r.deleted ? "" : r.text, sentAt: r.sentAt, kind: r.kind || "text", ...(r.deleted && { deleted: true }) });
  const pair = "(sender=? AND recipient=?) OR (sender=? AND recipient=?)";
  return {
    list(me, friend, before = Number.MAX_SAFE_INTEGER) {
      if (!Number.isSafeInteger(before) || before < 1)
        throw Error("Invalid message cursor.");
      const rows = db
        .prepare(
          `SELECT ${cols} FROM friend_messages WHERE (${pair}) AND id<? ORDER BY id DESC LIMIT 51`,
        )
        .all(me, friend, friend, me, before);
      const hasOlder = rows.length > 50;
      const messages = rows.slice(0, 50).reverse().map(shape);
      const reactions = this.reactionsFor(messages.map((m) => m.id));
      for (const m of messages) if (reactions[m.id]) m.reactions = reactions[m.id];
      return { messages, hasOlder, typing: this.isTyping(friend, me) };
    },
    inbox(me, friends) {
      const unread = new Map(this.unread(me, friends).map(r => [r.friend, r.count]));
      // Two indexed lookups per accepted friend; no history or reaction payload.
      const latest = db.prepare(`SELECT ${cols} FROM friend_messages WHERE sender=? AND recipient=? ORDER BY id DESC LIMIT 1`);
      return friends.map(name => {
        const outgoing = latest.get(me, name), incoming = latest.get(name, me);
        const row = !incoming || (outgoing && outgoing.id > incoming.id) ? outgoing : incoming;
        const last = row ? shape(row) : null;
        if (last) last.text = [...last.text].slice(0, 140).join("");
        return { name, unread: unread.get(name) || 0, last };
      });
    },
    send(me, friend, text, clientId, now = Date.now(), kind = "text") {
      if (kind !== "text") {
        if (!INVITE_TEXT[kind]) throw Error("Unknown message type.");
        text = INVITE_TEXT[kind];
      }
      if (
        typeof text !== "string" ||
        !text.trim() ||
        [...text.trim()].length > 500 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text)
      )
        throw Error("Write a message of 1–500 characters.");
      if (
        typeof clientId !== "string" ||
        !/^[a-zA-Z0-9_-]{8,80}$/.test(clientId)
      )
        throw Error("Invalid message identifier.");
      const previous = db
        .prepare(
          `SELECT ${cols} FROM friend_messages WHERE sender=? AND client_id=?`,
        )
        .get(me, clientId);
      if (previous) {
        if (previous.recipient !== friend || previous.text !== text.trim())
          throw Error("That message identifier was already used.");
        return shape(previous);
      }
      if (
        db
          .prepare(
            "SELECT COUNT(*) AS n FROM friend_messages WHERE sender=? AND sent_at>?",
          )
          .get(me, now - 60000).n >= 12
      )
        throw Error("Please wait a moment before sending more messages.");
      const row = db
        .prepare(
          "INSERT INTO friend_messages(sender, recipient, text, sent_at, client_id, kind) VALUES(?,?,?,?,?,?)",
        )
        .run(me, friend, text.trim(), now, clientId, kind);
      return {
        id: Number(row.lastInsertRowid),
        sender: me,
        recipient: friend,
        text: text.trim(),
        sentAt: now,
        kind,
      };
    },
    // Only the sender can delete; the row stays as a "deleted" placeholder so the conversation keeps its order.
    remove(me, friend, id) {
      const row = db.prepare(`SELECT sender, recipient FROM friend_messages WHERE id=?`).get(id);
      if (!row || row.sender !== me || row.recipient !== friend) throw Error("You can only delete your own messages.");
      db.prepare("UPDATE friend_messages SET deleted=1, text='' WHERE id=?").run(id);
      db.prepare("DELETE FROM friend_message_reactions WHERE message_id=?").run(id);
    },
    react(me, friend, id, emoji) {
      if (emoji !== "" && !REACTIONS.includes(emoji)) throw Error("Choose one of the reaction buttons.");
      const row = db.prepare(`SELECT deleted FROM friend_messages WHERE id=? AND (${pair})`).get(id, me, friend, friend, me);
      if (!row || row.deleted) throw Error("That message is not available.");
      const mine = db.prepare("SELECT emoji FROM friend_message_reactions WHERE message_id=? AND user=?").get(id, me);
      if (!emoji || mine?.emoji === emoji) db.prepare("DELETE FROM friend_message_reactions WHERE message_id=? AND user=?").run(id, me);
      else db.prepare("INSERT INTO friend_message_reactions(message_id,user,emoji) VALUES(?,?,?) ON CONFLICT(message_id,user) DO UPDATE SET emoji=excluded.emoji").run(id, me, emoji);
    },
    reactionsFor(ids) {
      const out = {};
      if (!ids.length) return out;
      const rows = db.prepare(`SELECT message_id AS id, user, emoji FROM friend_message_reactions WHERE message_id IN (${ids.map(() => "?").join(",")}) ORDER BY rowid`).all(...ids);
      for (const r of rows) (out[r.id] ||= []).push({ user: r.user, emoji: r.emoji });
      return out;
    },
    typing(me, friend, now = Date.now()) { typingAt.set(`${me}>${friend}`, now); },
    isTyping(from, to, now = Date.now()) { return now - (typingAt.get(`${from}>${to}`) || 0) < 6000; },
    mute(me, chat, on) {
      if (on) db.prepare("INSERT OR IGNORE INTO chat_mutes(viewer,chat) VALUES(?,?)").run(me, chat);
      else db.prepare("DELETE FROM chat_mutes WHERE viewer=? AND chat=?").run(me, chat);
    },
    isMuted(me, chat) { return !!db.prepare("SELECT 1 FROM chat_mutes WHERE viewer=? AND chat=?").get(me, chat); },
    mutes(me) { return db.prepare("SELECT chat FROM chat_mutes WHERE viewer=?").all(me).map((r) => r.chat); },
    read(me, friend, through) {
      if (!Number.isSafeInteger(through) || through < 0)
        throw Error("Invalid read position.");
      const max =
        db
          .prepare(
            `SELECT MAX(id) AS id FROM friend_messages WHERE (${pair}) AND id<=?`,
          )
          .get(me, friend, friend, me, through).id || 0;
      db.prepare(
        "INSERT INTO friend_message_reads(viewer,friend,through_id) VALUES(?,?,?) ON CONFLICT(viewer,friend) DO UPDATE SET through_id=MAX(through_id,excluded.through_id)",
      ).run(me, friend, max);
    },
    unread(me, friends) {
      const rows = db
        .prepare(
          `SELECT m.sender AS friend, COUNT(*) AS count, MAX(m.id) AS lastId FROM friend_messages m LEFT JOIN friend_message_reads r ON r.viewer=m.recipient AND r.friend=m.sender WHERE m.recipient=? AND m.deleted=0 AND m.id>COALESCE(r.through_id,0) GROUP BY m.sender`,
        )
        .all(me);
      return rows.filter((r) => friends.includes(r.friend));
    },
    forget(name) {
      db.prepare(
        "DELETE FROM friend_messages WHERE sender=? OR recipient=?",
      ).run(name, name);
      db.prepare(
        "DELETE FROM friend_message_reads WHERE viewer=? OR friend=?",
      ).run(name, name);
      db.prepare("DELETE FROM chat_mutes WHERE viewer=? OR chat=?").run(name, name);
      db.prepare("DELETE FROM friend_message_reactions WHERE user=?").run(name);
    },
  };
}
