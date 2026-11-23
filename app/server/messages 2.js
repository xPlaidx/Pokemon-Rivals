// Persistent one-to-one conversations. All names are authenticated/canonical before this store is called.
export function createMessageStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS friend_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL, recipient TEXT NOT NULL,
    text TEXT NOT NULL, sent_at INTEGER NOT NULL, client_id TEXT NOT NULL,
    UNIQUE(sender, client_id));
    CREATE INDEX IF NOT EXISTS friend_messages_pair ON friend_messages(sender, recipient, id);
    CREATE INDEX IF NOT EXISTS friend_messages_inbox ON friend_messages(recipient, sender, id);
    CREATE INDEX IF NOT EXISTS friend_messages_rate ON friend_messages(sender, sent_at);
    CREATE TABLE IF NOT EXISTS friend_message_reads (viewer TEXT NOT NULL, friend TEXT NOT NULL,
    through_id INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(viewer, friend));`);
  const pair = "(sender=? AND recipient=?) OR (sender=? AND recipient=?)";
  return {
    list(me, friend, before = Number.MAX_SAFE_INTEGER) {
      if (!Number.isSafeInteger(before) || before < 1)
        throw Error("Invalid message cursor.");
      const rows = db
        .prepare(
          `SELECT id, sender, recipient, text, sent_at AS sentAt FROM friend_messages WHERE (${pair}) AND id<? ORDER BY id DESC LIMIT 51`,
        )
        .all(me, friend, friend, me, before);
      const hasOlder = rows.length > 50;
      return { messages: rows.slice(0, 50).reverse(), hasOlder };
    },
    send(me, friend, text, clientId, now = Date.now()) {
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
          "SELECT id, sender, recipient, text, sent_at AS sentAt FROM friend_messages WHERE sender=? AND client_id=?",
        )
        .get(me, clientId);
      if (previous) {
        if (previous.recipient !== friend || previous.text !== text.trim())
          throw Error("That message identifier was already used.");
        return { ...previous };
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
          "INSERT INTO friend_messages(sender, recipient, text, sent_at, client_id) VALUES(?,?,?,?,?)",
        )
        .run(me, friend, text.trim(), now, clientId);
      return {
        id: Number(row.lastInsertRowid),
        sender: me,
        recipient: friend,
        text: text.trim(),
        sentAt: now,
      };
    },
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
          `SELECT m.sender AS friend, COUNT(*) AS count, MAX(m.id) AS lastId FROM friend_messages m LEFT JOIN friend_message_reads r ON r.viewer=m.recipient AND r.friend=m.sender WHERE m.recipient=? AND m.id>COALESCE(r.through_id,0) GROUP BY m.sender`,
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
    },
  };
}
