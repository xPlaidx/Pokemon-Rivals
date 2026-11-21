import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SwipePage } from "./ui";

export default function FriendMessages({
  api,
  me,
  friends,
  initialFriend = "",
  onClose,
  onRead,
}) {
  const [friend, setFriend] = useState(initialFriend || friends[0]?.name || "");
  const [rows, setRows] = useState([]),
    [older, setOlder] = useState(false),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const generation = useRef(0),
    read = useRef(0),
    retry = useRef(null),
    list = useRef(null),
    bottom = useRef(true);
  const apiNow = useRef(api);
  apiNow.current = api;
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
    retry.current = null;
    let inflight = false;
    const poll = async () => {
      if (!friend || document.hidden || inflight) return;
      inflight = true;
      try {
        const result = await apiNow.current(
          `messages?with=${encodeURIComponent(friend)}`,
        );
        if (generation.current !== key) return;
        setError("");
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
          await apiNow.current("messages/read", { name: friend, through });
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
    const timer = setInterval(poll, 5000);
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
  const send = async (e) => {
    e.preventDefault();
    if (busy || !draft.trim() || !friend) return;
    const key = generation.current,
      text = draft.trim();
    if (retry.current?.text !== text || retry.current?.friend !== friend)
      retry.current = { text, friend, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current("messages/send", {
        name: friend,
        text,
        clientId: retry.current.id,
      });
      if (generation.current !== key) return;
      bottom.current = true;
      setRows((old) =>
        [
          ...new Map([...old, result.message].map((r) => [r.id, r])).values(),
        ].sort((a, b) => a.id - b.id),
      );
      setDraft("");
      retry.current = null;
    } catch (e) {
      if (generation.current === key) setError(e.message);
    } finally {
      setBusy(false);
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
        `messages?with=${encodeURIComponent(friend)}&before=${rows[0].id}`,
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
  return createPortal(
    <div
      className="modal-backdrop"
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
        <label>
          Friend
          <select
            aria-label="Message friend"
            value={friend}
            disabled={busy}
            onChange={(e) => {
              bottom.current = true;
              setFriend(e.target.value);
            }}
          >
            {friends.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        {!friends.length && <p>Add a friend to start a conversation.</p>}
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
          {rows.map((r) => (
            <article
              className={`friend-message ${r.sender === me ? "mine" : ""}`}
              key={r.id}
            >
              <strong>{r.sender === me ? "You" : r.sender}</strong>
              <p>{r.text}</p>
              <time dateTime={new Date(r.sentAt).toISOString()}>
                {new Date(r.sentAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </time>
            </article>
          ))}
          {friend && !rows.length && <p className="muted">No messages yet.</p>}
        </div>
        {error && <p role="alert">{error}</p>}
        <form onSubmit={send}>
          <label>
            Message
            <textarea
              value={draft}
              disabled={busy || !friend}
              onChange={(e) => setDraft(e.target.value)}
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
      </SwipePage>
    </div>,
    document.body,
  );
}
