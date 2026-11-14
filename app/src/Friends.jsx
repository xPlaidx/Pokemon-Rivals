import React, { useState } from "react";
import { Icon } from "./art";

const ago = (t, now = Date.now()) => {
  if (!t) return "Not seen yet";
  const m = Math.max(1, Math.round((now - t) / 60000));
  if (m < 60) return `Active ${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `Active ${h}h ago`;
  return `Active ${Math.round(h / 24)}d ago`;
};
const recordText = (r) => (r && r.wins + r.losses > 0 ? `${r.wins}W · ${r.losses}L` : "");
const modeLabel = (mode) => (mode === "rental" ? "Level 50 rentals" : "Owned party");

// Challenges that friends have sent to this trainer: one tap to accept and battle.
export function IncomingChallenges({ rooms, busy, onAccept, onDecline }) {
  if (!rooms.length) return null;
  return (
    <section className="incoming-challenges" aria-label="Challenges for you">
      {rooms.map((r) => (
        <div className="panel incoming-card" key={r.id}>
          <span className="avatar" aria-hidden="true">{r.host[0]}</span>
          <div className="incoming-text">
            <strong>{r.host} challenged you!</strong>
            <small>{modeLabel(r.mode)}</small>
          </div>
          <div className="incoming-actions">
            <button type="button" className="btn primary" disabled={busy} onClick={() => onAccept(r)}>
              Battle
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onDecline(r)}>
              Decline
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

// Friends list: add by trainer name, answer requests, and challenge a friend with one tap.
export function FriendsPanel({ myName, onCopyName, data, rental, setRental, busy, canChallenge, openChallengeWith, onRequest, onRespond, onCancel, onRemove, onChallenge }) {
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState("");
  const { friends, incoming, outgoing } = data;
  const total = friends.reduce((t, f) => ({ wins: t.wins + (f.record?.wins || 0), losses: t.losses + (f.record?.losses || 0) }), { wins: 0, losses: 0 });
  return (
    <section className="panel friends-panel">
      <div className="panel-heading">
        <h3>Friends</h3>
        <span className="friends-summary">
          {recordText(total) && <small className="record" title="Your friend-battle record">{recordText(total)}</small>}
          <span className="status-chip">{friends.length}</span>
        </span>
      </div>

      {myName && (
        <div className="my-friend-name">
          <span>
            <small>Your name for friends</small>
            <strong>{myName}</strong>
          </span>
          <button type="button" className="btn ghost" onClick={() => onCopyName?.(myName)}>
            Copy
          </button>
        </div>
      )}

      <form
        className="add-friend"
        onSubmit={async (e) => {
          e.preventDefault();
          const done = await onRequest(name.trim());
          if (done) setName("");
        }}
      >
        <label>
          Add a friend by their name
          <span className="add-friend-row">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name, like Ash or Ash#4821"
              minLength={3}
              maxLength={29}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
            <button type="submit" className="btn primary" disabled={busy || name.trim().length < 3}>
              Add
            </button>
          </span>
        </label>
      </form>

      {incoming.length > 0 && (
        <div className="friend-requests" aria-label="Friend requests">
          <span className="eyebrow">FRIEND REQUESTS</span>
          {incoming.map((n) => (
            <div className="friend-row" key={n}>
              <span className="avatar" aria-hidden="true">{n[0]}</span>
              <span className="friend-name">
                <strong>{n}</strong>
                <small className="muted">wants to be friends</small>
              </span>
              <span className="friend-actions">
                <button type="button" className="btn primary" disabled={busy} onClick={() => onRespond(n, true)}>
                  Accept
                </button>
                <button type="button" className="btn ghost" disabled={busy} onClick={() => onRespond(n, false)}>
                  Decline
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {friends.length > 0 && (
        <div className="mode-pick" role="group" aria-label="Battle rules for challenges">
          <button type="button" className={!rental ? "active" : ""} aria-pressed={!rental} onClick={() => setRental(false)}>
            Owned party
          </button>
          <button type="button" className={rental ? "active" : ""} aria-pressed={rental} onClick={() => setRental(true)}>
            Level 50 rentals
          </button>
        </div>
      )}

      {friends.length ? (
        <div className="friend-list">
          {[...friends]
            .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name))
            .map((f) => (
              <div className="friend-row" key={f.name}>
                <span className="avatar" aria-hidden="true">{f.name[0]}</span>
                <span className="friend-name">
                  <strong>
                    {f.name}
                    {recordText(f.record) && <b className="record" title={`Your record against ${f.name}`}>{recordText(f.record)}</b>}
                  </strong>
                  <small className={f.online ? "presence online" : "presence"}>
                    <i aria-hidden="true" /> {f.online ? "Online" : ago(f.lastSeen)}
                  </small>
                </span>
                <span className="friend-actions">
                  {confirming === f.name ? (
                    <>
                      <button type="button" className="btn danger" disabled={busy} onClick={() => { setConfirming(""); onRemove(f.name); }}>
                        Remove
                      </button>
                      <button type="button" className="btn ghost" onClick={() => setConfirming("")}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn primary"
                        disabled={busy || !canChallenge || openChallengeWith === f.name}
                        onClick={() => onChallenge(f.name)}
                      >
                        {openChallengeWith === f.name ? "Waiting…" : "Challenge"}
                      </button>
                      <button type="button" className="btn ghost icon-only" aria-label={`Remove ${f.name}`} onClick={() => setConfirming(f.name)}>
                        <Icon name="close" size={16} />
                      </button>
                    </>
                  )}
                </span>
              </div>
            ))}
        </div>
      ) : (
        <p className="muted friends-empty">
          No friends yet. Share your name above, or add a friend by theirs, then challenge them with one tap.
        </p>
      )}

      {!canChallenge && friends.length > 0 && (
        <p className="small muted">Finish or close your current challenge to start another.</p>
      )}

      {outgoing.length > 0 && (
        <div className="friend-requests pending" aria-label="Requests you sent">
          <span className="eyebrow">WAITING FOR AN ANSWER</span>
          {outgoing.map((n) => (
            <div className="friend-row" key={n}>
              <span className="avatar" aria-hidden="true">{n[0]}</span>
              <span className="friend-name">
                <strong>{n}</strong>
                <small className="muted">request sent</small>
              </span>
              <span className="friend-actions">
                <button type="button" className="btn ghost" disabled={busy} onClick={() => onCancel(n)}>
                  Cancel
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
