import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SwipePage } from "./ui";

// Fixed quick replies: one tap sends the phrase as a normal message.
const QUICK_REPLIES = ["GG!", "Rematch?", "On my way", "Thanks!", "Give me a minute"];
const REACTIONS = ["❤️", "👍", "😂", "😮", "😢"];
export default function FriendMessages({
  api,
  me,
  friends,
  initialFriend = "",
  onClose,
  onRead,
  onConversation,
  onChallenge,
  onTrade,
}) {
  const [friend, setFriend] = useState(initialFriend || friends[0]?.name || "");
  const [groups, setGroups] = useState([]),
    [groupsReady, setGroupsReady] = useState(null),
    [creating, setCreating] = useState(false),
    [groupName, setGroupName] = useState(""),
    [members, setMembers] = useState([]),
    [leaving, setLeaving] = useState(false);
  const groupId = friend.startsWith("group:") ? friend.slice(6) : null;
  const group = groups.find((g) => g.id === groupId);
  const createRetry = useRef(null);
  const creatingNow = useRef(creating);
  creatingNow.current = creating;
  const [rows, setRows] = useState([]),
    [older, setOlder] = useState(false),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [typing, setTyping] = useState(false),
    [mutes, setMutes] = useState([]),
    [selected, setSelected] = useState(null);
  const typedAt = useRef(0);
  const generation = useRef(0),
    read = useRef(0),
    retry = useRef(null),
    list = useRef(null),
    bottom = useRef(true);
  const apiNow = useRef(api);
  apiNow.current = api;
  useEffect(() => {
    let active = true,
      inflight = false;
    const refresh = async () => {
      if (document.hidden || inflight) return;
      inflight = true;
      try {
        const result = await apiNow.current("groups");
        if (active) {
          setGroups(result.groups);
          setGroupsReady(true);
        }
      } catch {
        if (active) setGroupsReady(false);
      } finally {
        inflight = false;
      }
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    apiNow.current("messages/mutes").then((r) => setMutes(r.mutes || [])).catch(() => {});
  }, []);
  const muted = mutes.includes(friend);
  const toggleMute = async () => {
    try {
      const r = await apiNow.current("messages/mute", { chat: friend, on: !muted });
      setMutes(r.mutes || []);
      onRead?.();
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    onConversation?.(creating ? null : friend);
  }, [friend, creating]);
  useEffect(() => {
    if (!friend && friends.length)
      setFriend(
        initialFriend && friends.some((f) => f.name === initialFriend)
          ? initialFriend
          : friends[0].name,
      );
  }, [friends, friend]);
  useEffect(() => {
    const key = ++generation.current;
    read.current = 0;
    setRows([]);
    setOlder(false);
    setDraft("");
    setError("");
    setTyping(false);
    setSelected(null);
    retry.current = null;
    let inflight = false;
    const poll = async () => {
      if (!friend || creatingNow.current || document.hidden || inflight) return;
      inflight = true;
      try {
        const result = await apiNow.current(
          groupId
            ? `groups/messages?group=${encodeURIComponent(groupId)}`
            : `messages?with=${encodeURIComponent(friend)}`,
        );
        if (generation.current !== key) return;
        setError("");
        setTyping(!!result.typing);
        setRows((old) =>
          [
            ...new Map(
              [...old, ...result.messages].map((r) => [r.id, r]),
            ).values(),
          ].sort((a, b) => a.id - b.id),
        );
        setOlder((old) => (read.current ? old : result.hasOlder));
        const through = result.messages.at(-1)?.id || 0;
        if (through > read.current) {
          await apiNow.current(
            groupId ? "groups/read" : "messages/read",
            groupId ? { group: groupId, through } : { name: friend, through },
          );
          if (groupId)
            setGroups((old) =>
              old.map((g) => (g.id === groupId ? { ...g, unread: 0 } : g)),
            );
          if (generation.current !== key) return;
          read.current = through;
          onRead?.();
        }
      } catch (e) {
        if (generation.current === key) setError(e.message);
      } finally {
        inflight = false;
      }
    };
    poll();
    // An open conversation checks every 2 seconds so replies, reactions and typing feel live.
    const timer = setInterval(poll, 2000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      generation.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [friend]);
  useEffect(() => {
    if (bottom.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [rows]);
  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  const send = async (e, quick, kind) => {
    e?.preventDefault?.();
    const text = (quick ?? draft).trim();
    if (busy || !text || !friend) return;
    const key = generation.current;
    if (retry.current?.text !== text || retry.current?.friend !== friend)
      retry.current = { text, friend, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current(
        groupId ? "groups/send" : "messages/send",
        {
          ...(groupId ? { group: groupId } : { name: friend }),
          text,
          ...(kind && { kind }),
          clientId: retry.current.id,
        },
      );
      if (generation.current !== key) return;
      bottom.current = true;
      setRows((old) =>
        [
          ...new Map([...old, result.message].map((r) => [r.id, r])).values(),
        ].sort((a, b) => a.id - b.id),
      );
      if (quick === undefined) setDraft("");
      retry.current = null;
    } catch (e) {
      if (generation.current === key) setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id) => {
    setSelected(null);
    try {
      await apiNow.current("messages/delete", { name: friend, id });
      setRows((old) => old.map((r) => (r.id === id ? { ...r, text: "", deleted: true, reactions: undefined } : r)));
    } catch (e) {
      setError(e.message);
    }
  };
  const react = async (id, emoji) => {
    setSelected(null);
    try {
      await apiNow.current("messages/react", { name: friend, id, emoji });
      setRows((old) =>
        old.map((r) => {
          if (r.id !== id) return r;
          const others = (r.reactions || []).filter((x) => x.user !== me);
          const had = (r.reactions || []).find((x) => x.user === me)?.emoji === emoji;
          return { ...r, reactions: had ? others : [...others, { user: me, emoji }] };
        }),
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const onDraft = (value) => {
    setDraft(value);
    if (!groupId && friend && value && Date.now() - typedAt.current > 3000) {
      typedAt.current = Date.now();
      apiNow.current("messages/typing", { name: friend }).catch(() => {});
    }
  };
  const loadOlder = async () => {
    if (busy || !rows.length) return;
    setBusy(true);
    const key = generation.current,
      el = list.current,
      height = el.scrollHeight;
    try {
      const result = await apiNow.current(
        groupId
          ? `groups/messages?group=${encodeURIComponent(groupId)}&before=${rows[0].id}`
          : `messages?with=${encodeURIComponent(friend)}&before=${rows[0].id}`,
      );
      if (generation.current !== key) return;
      bottom.current = false;
      setRows((old) => [...result.messages, ...old]);
      setOlder(result.hasOlder);
      requestAnimationFrame(() => {
        el.scrollTop += el.scrollHeight - height;
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const createGroup = async (e) => {
    e.preventDefault();
    if (busy || !groupName.trim() || !members.length) return;
    const payload = { name: groupName.trim(), members: [...members].sort() };
    const signature = JSON.stringify(payload);
    if (createRetry.current?.signature !== signature)
      createRetry.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current("groups/create", {
        ...payload,
        clientId: createRetry.current.id,
      });
      setGroups((old) => [
        ...old.filter((g) => g.id !== result.group.id),
        result.group,
      ]);
      setFriend(`group:${result.group.id}`);
      setCreating(false);
      setGroupName("");
      setMembers([]);
      createRetry.current = null;
      onRead?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const leaveGroup = async () => {
    if (!groupId || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiNow.current("groups/leave", { group: groupId });
      setGroups((old) => old.filter((g) => g.id !== groupId));
      setFriend(friends[0]?.name || "");
      setLeaving(false);
      onRead?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  // Size the sheet to what is actually visible: with the keyboard up the visual viewport is much shorter than the screen.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      root.style.setProperty("--vv-h", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
      root.style.setProperty("--vv-top", `${Math.round(vv ? vv.offsetTop : 0)}px`);
      // With the keyboard up there is little room: the sheet tightens up so the conversation still has space.
      root.dataset.messagesCompact = (vv ? vv.height : window.innerHeight) < 560 ? "1" : "0";
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      root.style.removeProperty("--vv-h");
      root.style.removeProperty("--vv-top");
      delete root.dataset.messagesCompact;
    };
  }, []);
  return createPortal(
    <div
      className="modal-backdrop message-sheet"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <SwipePage
        className="panel modal friend-messages"
        back={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-messages-title"
      >
        <div className="panel-heading">
          <h2 id="friend-messages-title">Messages</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close messages"
          >
            ×
          </button>
        </div>
        <div className="message-conversation-controls">
          <label>
            Conversation
            <select
              aria-label="Message conversation"
              value={friend}
              disabled={busy}
              onChange={(e) => {
                bottom.current = true;
                setLeaving(false);
                setFriend(e.target.value);
              }}
            >
              {!friend && <option value="">Choose a conversation</option>}
              <optgroup label="Friends">
                {friends.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </optgroup>
              {!!groups.length && (
                <optgroup label="Groups">
                  {groups.map((g) => (
                    <option key={g.id} value={`group:${g.id}`}>
                      {g.name}
                      {g.unread > 0 ? ` (${g.unread} unread)` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <button
            type="button"
            className="btn secondary"
            disabled={busy || !groupsReady || !friends.length}
            onClick={() => {
              setCreating(!creating);
              setError("");
            }}
          >
            New group
          </button>
        </div>
        {groupsReady === false && (
          <small className="muted">
            Group messaging needs the latest server update.
          </small>
        )}
        {creating ? (
          <form
            className="message-group-create"
            aria-label="Create friend group"
            onSubmit={createGroup}
          >
            <label>
              Group name
              <input
                aria-label="Group name"
                value={groupName}
                maxLength={80}
                disabled={busy}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </label>
            <fieldset>
              <legend>Select friends · {members.length}/7</legend>
              {friends.map((f) => (
                <label key={f.name}>
                  <input
                    type="checkbox"
                    checked={members.includes(f.name)}
                    disabled={
                      busy || (!members.includes(f.name) && members.length >= 7)
                    }
                    onChange={() =>
                      setMembers((old) =>
                        old.includes(f.name)
                          ? old.filter((n) => n !== f.name)
                          : [...old, f.name],
                      )
                    }
                  />
                  {f.name}
                </label>
              ))}
            </fieldset>
            <div className="inline-actions">
              <button
                className="btn primary"
                disabled={
                  busy ||
                  !members.length ||
                  !groupName.trim() ||
                  [...groupName.trim()].length > 40
                }
              >
                Create group
              </button>
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={() => setCreating(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            {group && (
              <div className="message-group-heading">
                <strong>{group.name}</strong>
                <small>{group.members.join(", ")}</small>
                {leaving ? (
                  <div className="inline-actions">
                    <span>Leave this group?</span>
                    <button
                      type="button"
                      className="btn danger"
                      disabled={busy}
                      onClick={leaveGroup}
                    >
                      Leave group
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => setLeaving(false)}
                    >
                      Stay
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => setLeaving(true)}
                  >
                    Leave group
                  </button>
                )}
              </div>
            )}
            {friend && (
              <div className="message-chat-tools">
                <button type="button" className="btn secondary" aria-pressed={muted} onClick={toggleMute}>
                  {muted ? "Unmute" : "Mute"}
                </button>
                {!groupId && onChallenge && (
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => send(null, "Want to battle?", "battle")}>
                    Invite to battle
                  </button>
                )}
                {!groupId && onTrade && (
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => send(null, "Want to trade?", "trade")}>
                    Invite to trade
                  </button>
                )}
              </div>
            )}
            {!friends.length && !groups.length && (
              <p>Add a friend to start a conversation.</p>
            )}
            <div
              className="friend-message-list"
              ref={list}
              onScroll={(e) => {
                bottom.current =
                  e.currentTarget.scrollHeight -
                    e.currentTarget.scrollTop -
                    e.currentTarget.clientHeight <
                  40;
              }}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-label="Conversation"
            >
              {older && (
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={loadOlder}
                >
                  Older messages
                </button>
              )}
              {rows.map((r) => {
                const mine = r.sender === me,
                  open = selected === r.id && !groupId && !r.deleted;
                const grouped = {};
                for (const x of r.reactions || []) (grouped[x.emoji] ||= []).push(x.user);
                return (
                  <article
                    className={`friend-message ${mine ? "mine" : ""} ${r.deleted ? "deleted" : ""} ${r.kind && r.kind !== "text" ? "invite" : ""}`}
                    key={r.id}
                  >
                    <strong>{mine ? "You" : r.sender}</strong>
                    {r.deleted ? (
                      <p className="muted"><em>Message deleted</em></p>
                    ) : (
                      <p
                        onClick={() => !groupId && setSelected(open ? null : r.id)}
                        style={groupId ? undefined : { cursor: "pointer" }}
                      >
                        {r.text}
                      </p>
                    )}
                    {!r.deleted && !mine && r.kind === "battle" && onChallenge && (
                      <button type="button" className="btn primary" onClick={() => onChallenge(r.sender)}>
                        Battle {r.sender}
                      </button>
                    )}
                    {!r.deleted && !mine && r.kind === "trade" && onTrade && (
                      <button type="button" className="btn primary" onClick={() => onTrade(r.sender)}>
                        Trade with {r.sender}
                      </button>
                    )}
                    {!!Object.keys(grouped).length && (
                      <div className="message-reactions" aria-label="Reactions">
                        {Object.entries(grouped).map(([emoji, users]) => (
                          <span key={emoji} title={users.join(", ")}>
                            {emoji}
                            {users.length > 1 ? ` ${users.length}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                    {open && (
                      <div className="message-actions" role="group" aria-label="Message actions">
                        {REACTIONS.map((emoji) => (
                          <button key={emoji} type="button" className="btn secondary" aria-label={`React ${emoji}`} onClick={() => react(r.id, emoji)}>
                            {emoji}
                          </button>
                        ))}
                        {mine && (
                          <button type="button" className="btn danger" onClick={() => remove(r.id)}>
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                    <time dateTime={new Date(r.sentAt).toISOString()}>
                      {new Date(r.sentAt).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </time>
                  </article>
                );
              })}
              {friend && !rows.length && (
                <p className="muted">No messages yet.</p>
              )}
            </div>
            {typing && !groupId && <small className="muted message-typing">{friend} is typing…</small>}
            {!!friend && (
              <div className="message-quick-replies" role="group" aria-label="Quick replies">
                {QUICK_REPLIES.map((q) => (
                  <button key={q} type="button" className="btn secondary" disabled={busy} onClick={() => send(null, q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={send}>
              <label>
                Message
                <textarea
                  value={draft}
                  disabled={busy || !friend}
                  onChange={(e) => onDraft(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  aria-label="Message"
                />
              </label>
              <div className="friend-message-compose">
                <small>{[...draft.trim()].length}/500</small>
                <button
                  className="btn primary"
                  disabled={
                    busy ||
                    !friend ||
                    !draft.trim() ||
                    [...draft.trim()].length > 500
                  }
                >
                  Send
                </button>
              </div>
            </form>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </SwipePage>
    </div>,
    document.body,
  );
}
