import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SwipePage } from "./ui";
import { Icon } from "./art";
import "./friend-messaging.css";

// Fixed quick replies: one tap sends the phrase as a normal message.
const QUICK_REPLIES = ["GG!", "Rematch?", "On my way", "Thanks!", "Give me a minute"];
const REACTIONS = ["❤️", "👍", "😂", "😮", "😢"];
export default function FriendMessages({
  api,
  me,
  friends,
  initialFriend = "",
  directOnly = false,
  onClose,
  onRead,
  onConversation,
  onChallenge,
  onTrade,
}) {
  const [friend, setFriend] = useState(initialFriend);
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
  const [toolsOpen, setToolsOpen] = useState(false),
    [repliesOpen, setRepliesOpen] = useState(false),
    [away, setAway] = useState(false),
    [loading, setLoading] = useState(!!friend),
    [loadError, setLoadError] = useState("");
  const drafts = useRef(new Map());
  const sendInFlight = useRef(false);
  const preserveScroll = useRef(null);
  const composer = useRef(null);
  const actionError = error || loadError;
  const updateDraft = (value) => {
    drafts.current.set(friend, value);
    setDraft(value);
  };
  const typedAt = useRef(0);
  const generation = useRef(0),
    read = useRef(0),
    retry = useRef(new Map()),
    list = useRef(null),
    bottom = useRef(true);
  const apiNow = useRef(api);
  apiNow.current = api;
  useEffect(() => {
    if (directOnly) return;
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
  }, [directOnly]);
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
    const key = ++generation.current;
    read.current = 0;
    setRows([]);
    setOlder(false);
    setDraft(drafts.current.get(friend) || "");
    bottom.current = true;
    preserveScroll.current = null;
    typedAt.current = 0;
    setAway(false);
    setRepliesOpen(false);
    setToolsOpen(false);
    setLoading(!!friend);
    setLoadError("");
    setError("");
    setTyping(false);
    setSelected(null);
    let inflight = false, bootstrapping = true;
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
        setLoadError("");
        setTyping(!!result.typing);
        setRows((old) =>
          [
            ...new Map(
              [...old, ...result.messages].map((r) => [r.id, r]),
            ).values(),
          ].sort((a, b) => a.id - b.id),
        );
        if (bootstrapping) {
          bootstrapping = false;
          setOlder(result.hasOlder);
          setLoading(false);
        }
        const through = result.messages.at(-1)?.id || 0;
        if (bottom.current && through > read.current) {
          const lastRead = read.current;
          read.current = through;
          try {
            await apiNow.current(
              groupId ? "groups/read" : "messages/read",
              groupId ? { group: groupId, through } : { name: friend, through },
            );
          } catch {
            if (generation.current === key) read.current = lastRead;
            return;
          }
          if (generation.current !== key) return;
          if (groupId) setGroups((old) => old.map((g) => (g.id === groupId ? { ...g, unread: 0 } : g)));
          onRead?.();
        }
      } catch (e) {
        if (generation.current === key) {
          setLoading(false);
          setLoadError(e.message);
        }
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
  const jump = () => {
    bottom.current = true;
    setAway(false);
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  };
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (preserveScroll.current) {
      const { height, top } = preserveScroll.current;
      preserveScroll.current = null;
      el.scrollTop = top + el.scrollHeight - height;
    } else if (bottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [rows, creating]);
  useEffect(() => {
    const el = list.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => {
      if (bottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [creating]);
  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  const send = async (e, quick, kind) => {
    e?.preventDefault?.();
    const text = (quick ?? draft).trim();
    if (busy || sendInFlight.current || !text || !friend || [...text].length > 500) return;
    sendInFlight.current = true;
    const key = generation.current;
    let attempt = retry.current.get(friend);
    if (!attempt || attempt.text !== text || attempt.kind !== kind) {
      attempt = { text, kind, id: crypto.randomUUID() };
      retry.current.set(friend, attempt);
    }
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current(
        groupId ? "groups/send" : "messages/send",
        {
          ...(groupId ? { group: groupId } : { name: friend }),
          text,
          ...(kind && { kind }),
          clientId: attempt.id,
        },
      );
      if (generation.current !== key) return;
      bottom.current = true;
      setAway(false);
      setRepliesOpen(false);
      setRows((old) =>
        [
          ...new Map([...old, result.message].map((r) => [r.id, r])).values(),
        ].sort((a, b) => a.id - b.id),
      );
      if (quick === undefined && drafts.current.get(friend) === draft) {
        drafts.current.delete(friend);
        setDraft("");
      }
      retry.current.delete(friend);
    } catch (e) {
      if (generation.current === key) setError(e.message);
    } finally {
      sendInFlight.current = false;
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
    updateDraft(value);
    if (!groupId && friend && value && Date.now() - typedAt.current > 3000) {
      typedAt.current = Date.now();
      apiNow.current("messages/typing", { name: friend }).catch(() => {});
    }
  };
  const loadOlder = async () => {
    if (busy || !rows.length) return;
    setBusy(true);
    const key = generation.current,
      el = list.current;
    try {
      const result = await apiNow.current(
        groupId
          ? `groups/messages?group=${encodeURIComponent(groupId)}&before=${rows[0].id}`
          : `messages?with=${encodeURIComponent(friend)}&before=${rows[0].id}`,
      );
      if (generation.current !== key) return;
      bottom.current = false;
      preserveScroll.current = { height: el.scrollHeight, top: el.scrollTop };
      setRows((old) => [...new Map([...result.messages, ...old].map((r) => [r.id, r])).values()].sort((a, b) => a.id - b.id));
      setOlder(result.hasOlder);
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
  const sheet = useRef(null);
  // WKWebView can pan the visual viewport when it focuses a field without resizing the layout viewport.
  // Keep this portal in the visible bounds, independent of the generic popup machinery.
  useLayoutEffect(() => {
    const el = sheet.current;
    const vv = window.visualViewport;
    let frame = 0;
    let retries = [];
    const fit = () => {
      frame = 0;
      if (!el) return;
      const h = Math.round(vv?.height || window.innerHeight);
      const top = Math.max(0, Math.round(vv?.offsetTop || 0));
      el.style.setProperty("--chat-visible-height", `${h}px`);
      el.style.setProperty("--chat-visible-top", `${top}px`);
      el.dataset.chatCompact = h < 560 ? "true" : "false";
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    const settle = () => {
      queue();
      retries.forEach(clearTimeout);
      // Some keyboard transitions change the viewport after focus, without dispatching all viewport events.
      retries = [120, 300, 520].map(ms => setTimeout(queue, ms));
    };
    fit();
    vv?.addEventListener("resize", queue);
    vv?.addEventListener("scroll", queue);
    window.addEventListener("resize", queue);
    window.addEventListener("scroll", queue);
    el?.addEventListener("focusin", settle);
    el?.addEventListener("focusout", settle);
    return () => {
      vv?.removeEventListener("resize", queue);
      vv?.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.removeEventListener("scroll", queue);
      el?.removeEventListener("focusin", settle);
      el?.removeEventListener("focusout", settle);
      retries.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
  }, []);
  return createPortal(
    <div
      ref={sheet}
      className="modal-backdrop message-sheet"
      data-popup-standard="off"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <SwipePage
        className="panel modal friend-messages"
        back={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-messages-title"
      >
        <header className="message-topbar">
          <div className="message-title">
            <h2 id="friend-messages-title" className={friend || creating ? "sr-only" : undefined}>Messages</h2>
            {creating ? <strong>New group</strong> : friend ? (
              <strong className="message-direct-recipient" title={group?.name || friend}>
                {groupId ? group?.name || "Group conversation" : friend}
              </strong>
            ) : null}
          </div>
          <div className="message-header-actions">
            {!directOnly && !creating && <button type="button" className="icon-button" aria-label="New group" title="New group"
              disabled={busy || !groupsReady || !friends.length}
              onClick={() => { setCreating(true); setToolsOpen(false); setError(""); }}>
              <Icon name="friends" size={18} />
            </button>}
            {!!friend && !creating && <button type="button" className="icon-button message-options" aria-label="Conversation options"
              aria-expanded={toolsOpen} onClick={() => { setToolsOpen(!toolsOpen); setLeaving(false); }}>•••</button>}
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close messages"><Icon name="close" size={19} /></button>
          </div>
        </header>
        {!directOnly && !creating && <div className="message-conversation-select">
          <select aria-label="Message conversation" value={friend} disabled={busy}
            onChange={(e) => { setLeaving(false); setFriend(e.target.value); }}>
            <option value="">Choose a conversation</option>
            {!!friends.length && <optgroup label="Friends">
              {friends.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
            </optgroup>}
            {!!groups.length && <optgroup label="Groups">
              {groups.map((g) => <option key={g.id} value={`group:${g.id}`}>{g.name}{g.unread > 0 ? ` (${g.unread} unread)` : ""}</option>)}
            </optgroup>}
          </select>
        </div>}
        {!creating && toolsOpen && (
          <div className="message-chat-tools" aria-label="Conversation options">
            {friend && <button type="button" className="btn secondary" aria-pressed={muted} onClick={toggleMute}>
              {muted ? "Unmute" : "Mute"}
            </button>}
            {friend && !groupId && onChallenge && <button type="button" className="btn secondary" disabled={busy}
              onClick={() => { setToolsOpen(false); send(null, "Want to battle?", "battle"); }}>Invite to battle</button>}
            {friend && !groupId && onTrade && <button type="button" className="btn secondary" disabled={busy}
              onClick={() => { setToolsOpen(false); send(null, "Want to trade?", "trade"); }}>Invite to trade</button>}
          </div>
        )}
        {!directOnly && !creating && !friend && groupsReady === false && (
          <small className="muted">
            Group messaging is unavailable right now.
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
        ) : !friend ? (
          <div className="message-inbox-empty">
            <Icon name="chat" size={25} />
            <strong>{friends.length || groups.length ? "Start a conversation" : "No friends to message yet"}</strong>
            <p className="muted">{friends.length || groups.length
              ? "Choose a friend or group above, or tap the group icon to make a new one."
              : "Add a friend to send your first message."}</p>
          </div>
        ) : (
          <>
            {group && toolsOpen && (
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
            <div className="message-stream">
              <div
                className="friend-message-list"
                ref={list}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  bottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
                  setAway(!bottom.current);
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
                      <strong className={!groupId || mine ? "sr-only" : undefined}>{mine ? "You" : r.sender}</strong>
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
                {!rows.length && <p className="muted message-empty">
                  {!friend ? "Add a friend to start a conversation." : loading ? "Loading messages…" : loadError ? "Couldn’t load this conversation." : "No messages yet."}
                </p>}
              </div>
              {away && <button type="button" className="btn secondary message-jump" onClick={jump}>Jump to latest ↓</button>}
            </div>
            {typing && !groupId && <small className="muted message-typing">{friend} is typing…</small>}
            {repliesOpen && !!friend && (
              <div className="message-quick-replies" role="group" aria-label="Quick replies">
                {QUICK_REPLIES.map((q) => (
                  <button key={q} type="button" className="btn secondary" disabled={busy} onClick={() => send(null, q)}>{q}</button>
                ))}
              </div>
            )}
            {actionError && <p role="alert" className="message-error">{actionError}</p>}
            <form className="message-composer" onSubmit={send}>
              <button type="button" className="icon-button message-replies-toggle" aria-label="Quick replies"
                aria-expanded={repliesOpen} disabled={!friend || busy} onClick={() => setRepliesOpen(!repliesOpen)}><Icon name="plus" size={18} /></button>
              <textarea
                ref={composer}
                value={draft}
                disabled={!friend}
                onChange={(e) => onDraft(e.target.value)}
                maxLength={1000}
                rows={1}
                placeholder="Message"
                aria-label="Message"
              />
              <button className="btn primary"
                onPointerDown={(e) => { if (document.activeElement === composer.current) e.preventDefault(); }}
                disabled={busy || !friend || !draft.trim() || [...draft.trim()].length > 500}>
                Send
              </button>
              {[...draft.trim()].length > 450 && <small className="message-limit">{[...draft.trim()].length}/500</small>}
            </form>
          </>
        )}
        {creating && error && <p role="alert">{error}</p>}
      </SwipePage>
    </div>,
    document.body,
  );
}
