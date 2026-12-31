import { randomUUID } from "node:crypto";
import { REACTIONS } from "./messages.js";

export const GROUP_MEMBER_LIMIT = 8;
export function createGroupMessageStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS friend_groups (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL, client_id TEXT NOT NULL, UNIQUE(created_by,client_id));
    CREATE TABLE IF NOT EXISTS friend_group_members (
      group_id TEXT NOT NULL, name TEXT NOT NULL, through_id INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(group_id,name));
    CREATE INDEX IF NOT EXISTS friend_group_members_name ON friend_group_members(name,group_id);
    CREATE TABLE IF NOT EXISTS friend_group_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL, sender TEXT NOT NULL,
      text TEXT NOT NULL, sent_at INTEGER NOT NULL, client_id TEXT NOT NULL, UNIQUE(sender,client_id));
    CREATE TABLE IF NOT EXISTS friend_group_message_reactions (
      message_id INTEGER NOT NULL, user TEXT NOT NULL, emoji TEXT NOT NULL,
      PRIMARY KEY(message_id,user));
    CREATE INDEX IF NOT EXISTS friend_group_message_reactions_user ON friend_group_message_reactions(user);
    CREATE INDEX IF NOT EXISTS friend_group_messages_history ON friend_group_messages(group_id,id);
    CREATE INDEX IF NOT EXISTS friend_group_messages_rate ON friend_group_messages(sender,sent_at);`);
  const validateId = (id) => {
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(id))
      throw Error("Invalid message identifier.");
  };
  const members = (group) =>
    db
      .prepare(
        "SELECT name FROM friend_group_members WHERE group_id=? ORDER BY name",
      )
      .all(group)
      .map((r) => r.name);
  const requireMember = (me, group) => {
    if (
      typeof group !== "string" ||
      !db
        .prepare(
          "SELECT 1 FROM friend_group_members WHERE group_id=? AND name=?",
        )
        .get(group, me)
    )
      throw Error("Only group members can access this conversation.");
  };
  const get = (me, id) => {
    requireMember(me, id);
    const row = db
      .prepare(
        "SELECT id,name,created_at AS createdAt FROM friend_groups WHERE id=?",
      )
      .get(id);
    return { ...row, members: members(id) };
  };
  const transaction = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  const cleanEmpty = () => {
    db.exec(`DELETE FROM friend_group_messages WHERE group_id NOT IN (SELECT group_id FROM friend_group_members);
      DELETE FROM friend_group_message_reactions WHERE message_id NOT IN (SELECT id FROM friend_group_messages);
      DELETE FROM friend_groups WHERE id NOT IN (SELECT group_id FROM friend_group_members);`);
  };
  return {
    create(me, name, others, clientId, now = Date.now()) {
      validateId(clientId);
      if (
        typeof name !== "string" ||
        !name.trim() ||
        [...name.trim()].length > 40 ||
        /[\u0000-\u001f\u007f]/u.test(name)
      )
        throw Error("Choose a group name of 1–40 characters.");
      if (
        !Array.isArray(others) ||
        others.length < 1 ||
        others.length >= GROUP_MEMBER_LIMIT ||
        others.some((n) => typeof n !== "string" || n === me) ||
        new Set(others).size !== others.length
      )
        throw Error("Select 1–7 friends for the group.");
      name = name.trim();
      const wanted = [me, ...others].sort();
      const previous = db
        .prepare(
          "SELECT id,name FROM friend_groups WHERE created_by=? AND client_id=?",
        )
        .get(me, clientId);
      if (previous) {
        if (
          previous.name !== name ||
          JSON.stringify(members(previous.id)) !== JSON.stringify(wanted)
        )
          throw Error("That group identifier was already used.");
        return get(me, previous.id);
      }
      for (const member of wanted)
        if (
          db
            .prepare(
              "SELECT COUNT(*) AS n FROM friend_group_members WHERE name=?",
            )
            .get(member).n >= 20
        )
          throw Error("A selected trainer has reached the group limit.");
      return transaction(() => {
        const id = randomUUID();
        db.prepare(
          "INSERT INTO friend_groups(id,name,created_by,created_at,client_id) VALUES(?,?,?,?,?)",
        ).run(id, name, me, now, clientId);
        for (const member of wanted)
          db.prepare(
            "INSERT INTO friend_group_members(group_id,name) VALUES(?,?)",
          ).run(id, member);
        return get(me, id);
      });
    },
    groups(me) {
      return db
        .prepare(
          `SELECT g.id,g.name,g.created_at AS createdAt,COALESCE(MAX(msg.id),0) AS lastId,
        COALESCE(MAX(msg.sent_at),g.created_at) AS updatedAt,
        SUM(CASE WHEN msg.sender<>? AND msg.id>m.through_id THEN 1 ELSE 0 END) AS unread
        FROM friend_groups g JOIN friend_group_members m ON m.group_id=g.id AND m.name=?
        LEFT JOIN friend_group_messages msg ON msg.group_id=g.id GROUP BY g.id ORDER BY updatedAt DESC,g.id`,
        )
        .all(me, me)
        .map((g) => ({ ...g, members: members(g.id) }));
    },
    inbox(me) {
      const latest = db.prepare("SELECT id,sender,text,sent_at AS sentAt FROM friend_group_messages WHERE group_id=? ORDER BY id DESC LIMIT 1");
      return this.groups(me).map(group => {
        const last = latest.get(group.id) || null;
        if (last) last.text = [...last.text].slice(0,140).join("");
        return { ...group, last };
      });
    },
    list(me, group, before = Number.MAX_SAFE_INTEGER) {
      requireMember(me, group);
      if (!Number.isSafeInteger(before) || before < 1)
        throw Error("Invalid message cursor.");
      const rows = db
        .prepare(
          "SELECT id,sender,text,sent_at AS sentAt FROM friend_group_messages WHERE group_id=? AND id<? ORDER BY id DESC LIMIT 51",
        )
        .all(group, before);
      const messages = rows.slice(0, 50).reverse();
      const reactions = this.reactionsFor(messages.map(m => m.id));
      for (const message of messages) if (reactions[message.id]) message.reactions = reactions[message.id];
      return { messages, hasOlder: rows.length > 50 };
    },
    reactionsFor(ids) {
      const out = {};
      if (!ids.length) return out;
      const rows = db.prepare(`SELECT message_id AS id,user,emoji FROM friend_group_message_reactions
        WHERE message_id IN (${ids.map(() => "?").join(",")}) ORDER BY rowid`).all(...ids);
      for (const row of rows) (out[row.id] ||= []).push({ user: row.user, emoji: row.emoji });
      return out;
    },
    react(me, group, id, emoji) {
      requireMember(me, group);
      if (emoji !== "" && !REACTIONS.includes(emoji)) throw Error("Choose one of the reaction buttons.");
      if (!Number.isSafeInteger(id) || id < 1 ||
          !db.prepare("SELECT 1 FROM friend_group_messages WHERE group_id=? AND id=?").get(group, id))
        throw Error("That message is not available.");
      return transaction(() => {
        const mine = db.prepare("SELECT emoji FROM friend_group_message_reactions WHERE message_id=? AND user=?").get(id, me);
        if (!emoji || mine?.emoji === emoji)
          db.prepare("DELETE FROM friend_group_message_reactions WHERE message_id=? AND user=?").run(id, me);
        else db.prepare("INSERT INTO friend_group_message_reactions(message_id,user,emoji) VALUES(?,?,?) ON CONFLICT(message_id,user) DO UPDATE SET emoji=excluded.emoji").run(id, me, emoji);
        return this.reactionsFor([id])[id] || [];
      });
    },
    send(me, group, text, clientId, now = Date.now()) {
      requireMember(me, group);
      validateId(clientId);
      if (
        typeof text !== "string" ||
        !text.trim() ||
        [...text.trim()].length > 500 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text)
      )
        throw Error("Write a message of 1–500 characters.");
      text = text.trim();
      const old = db
        .prepare(
          "SELECT id,group_id AS groupId,sender,text,sent_at AS sentAt FROM friend_group_messages WHERE sender=? AND client_id=?",
        )
        .get(me, clientId);
      if (old) {
        if (old.groupId !== group || old.text !== text)
          throw Error("That message identifier was already used.");
        return { ...old };
      }
      if (
        db
          .prepare(
            "SELECT COUNT(*) AS n FROM friend_group_messages WHERE sender=? AND sent_at>?",
          )
          .get(me, now - 60000).n >= 12
      )
        throw Error("Please wait a moment before sending more messages.");
      const row = db
        .prepare(
          "INSERT INTO friend_group_messages(group_id,sender,text,sent_at,client_id) VALUES(?,?,?,?,?)",
        )
        .run(group, me, text, now, clientId);
      return {
        id: Number(row.lastInsertRowid),
        groupId: group,
        sender: me,
        text,
        sentAt: now,
      };
    },
    read(me, group, through) {
      requireMember(me, group);
      if (!Number.isSafeInteger(through) || through < 0)
        throw Error("Invalid read position.");
      const max = db
        .prepare(
          "SELECT COALESCE(MAX(id),0) AS id FROM friend_group_messages WHERE group_id=? AND id<=?",
        )
        .get(group, through).id;
      db.prepare(
        "UPDATE friend_group_members SET through_id=MAX(through_id,?) WHERE group_id=? AND name=?",
      ).run(max, group, me);
    },
    leave(me, group) {
      requireMember(me, group);
      transaction(() => {
        db.prepare(
          "DELETE FROM friend_group_members WHERE group_id=? AND name=?",
        ).run(group, me);
        db.prepare("DELETE FROM friend_group_message_reactions WHERE user=? AND message_id IN (SELECT id FROM friend_group_messages WHERE group_id=?)").run(me, group);
        cleanEmpty();
      });
    },
    forget(name) {
      // Called inside the account-deletion transaction. Recreated names inherit no membership/history.
      db.prepare("DELETE FROM friend_group_message_reactions WHERE user=?").run(name);
      db.prepare("DELETE FROM friend_group_messages WHERE sender=?").run(name);
      db.prepare("DELETE FROM friend_group_members WHERE name=?").run(name);
      db.prepare(
        "UPDATE friend_groups SET created_by='deleted:'||id WHERE created_by=?",
      ).run(name);
      cleanEmpty();
    },
  };
}
