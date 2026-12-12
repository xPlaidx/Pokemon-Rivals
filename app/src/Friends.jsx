import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPortrait, BadgeIcon } from "./art";
import { TipPopup, useTip } from "./Tips";
import { BADGES } from "../shared/trainer-progress.js";
import PinBadge from "./PinBadge";
import { pinDef } from "../shared/trainer-pins.js";
import { TradeWishlistDialog, TradeWishlistPicks } from "./TradeWishlist";
import "./friends-panel.css";

const ago = (t, now = Date.now()) => {
  if (!t) return "Not seen yet";
  const m = Math.max(1, Math.round((now - t) / 60000));
  if (m < 60) return `Active ${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `Active ${h}h ago`;
  return `Active ${Math.round(h / 24)}d ago`;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
// "1 win, 2 losses" against one opponent; empty until they have battled.
export const recordText = (r) => (r && r.wins + r.losses > 0 ? `${plural(r.wins, "win")}, ${plural(r.losses, "loss").replace("losss", "losses")}` : "");
const modeLabel = (mode) => (mode === "rental" ? "Level 50 rentals" : "Level 50 · Owned party");

// A trainer's chosen picture in a round frame (falls back to their initial before the picture is known).
export function FriendAvatar({ name, avatar, size = 40 }) {
  return (
    <span className="avatar friend-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {avatar ? <TrainerPortrait avatar={avatar} /> : name[0]}
    </span>
  );
}

// A Messages button with a green badge for the number of unread messages.
export function MessageButton({ count = 0, onClick, label = "Messages", disabled = false, className = "btn secondary" }) {
  return (
    <button type="button" className={`${className} message-button`} disabled={disabled} onClick={onClick} aria-label={count ? `${label}, ${count} unread` : label}>
      <span>{label}</span>
      {count > 0 && <span className="message-count-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
    </button>
  );
}

// Battle requests that friends have sent to this trainer: one tap to accept and battle.
export function IncomingChallenges({ me = "", rooms, busy, onAccept, onDecline, onMessage = null, unreadFor = () => 0, avatarOf = () => undefined }) {
  if (!rooms.length) return null;
  return (
    <section className="incoming-challenges" aria-label="Battle requests for you">
      {rooms.map((r) => (
        <div className="panel incoming-card" key={r.id}>
          <FriendAvatar name={r.host} avatar={avatarOf(r.host)} />
          <div className="incoming-text">
            <strong>{r.quads ? (r.slots?.[2] === me ? `${r.host} wants you as their Quads partner!` : `${r.host} wants a Quads battle!`) : <>{r.host} wants a {r.ffa ? "triples battle" : "battle"}!</>}</strong>
            <small>{modeLabel(r.mode)}</small>
          </div>
          <div className="incoming-actions">
            <button type="button" className="btn primary" disabled={busy || r.mode === "rental"} onClick={() => onAccept(r)}>
              Battle
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onDecline(r)}>
              Decline
            </button>
            {onMessage && !r.ffa && <MessageButton count={unreadFor(r.host)} onClick={() => onMessage(r.host)} />}
          </div>
        </div>
      ))}
    </section>
  );
}

// A friend's trainer card, with the buttons to battle them or end the friendship.
function FriendCard({ f, busy, canBattle, waiting, onBattle, onRemove, onClose, onMessage }) {
  const [confirming, setConfirming] = useState(false);
  const c = f.card || {};
  const earned = c.badgeIds || [];
  const look = c.look || {};
  const pins = (look.pins || []).map(pinDef).filter(Boolean);
  // Rendered on the page itself (not inside the Friends card), so the card's own layout can't squash or clip it.
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary trainer-card-popup trainer-id friend-card" data-card-style={look.style || "classic"} role="dialog" aria-modal="true" aria-label={`${f.name}'s trainer card`} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">TRAINER CARD</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close trainer card">
            <Icon name="close" />
          </button>
        </div>
        <div className={`trainer-card-hero${look.background && look.background !== "none" ? " has-scene" : ""}`}>
          {look.background && look.background !== "none" && (
            <div className="trainer-card-scene" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}emerald/battle/${look.background}.png")` }} aria-hidden="true" />
          )}
          <div className="trainer-card-hero-body">
            <span className="trainer-card-avatar" aria-hidden="true">
              <FriendAvatar name={f.name} avatar={f.avatar} size={76} />
            </span>
            <div className="trainer-card-id-text">
              <span className="trainer-card-name">{f.online ? "Online" : ago(f.lastSeen)}</span>
              <h2>{f.name}</h2>
              <span className="trainer-xp">Trainer Lv. {c.level ?? "—"}{c.grandChampion ? " · Grand Champion" : ""}</span>
            </div>
          </div>
        </div>
        {pins.length > 0 && (
          <div className="trainer-card-pins" aria-label="Seals">
            {pins.map((pin) => (
              <span key={pin.id} className="trainer-card-pin">
                <PinBadge pin={pin} size={44} />
                <small>{pin.name}</small>
              </span>
            ))}
          </div>
        )}
        <dl className="values-facts">
          <div>
            <dt>Trainer level</dt>
            <dd>{c.level ?? "—"} / {c.levelCap ?? 50}</dd>
          </div>
          <div>
            <dt>Pokédex</dt>
            <dd>{c.pokedex ? `${c.pokedex.caught} / ${c.pokedex.total}` : "—"}</dd>
          </div>
          <div>
            <dt>Your battles</dt>
            <dd>{recordText(f.record) || "No battles yet"}</dd>
          </div>
          <div className="trainer-badge-row">
            <dt>Badges · {c.badges || 0} / {BADGES.length}</dt>
            <dd>
              {BADGES.map((b) => (
                <BadgeIcon key={b.id} id={b.id} earned={earned.includes(b.id)} size={32} />
              ))}
            </dd>
          </div>
        </dl>
        {onMessage && <button className="btn secondary" onClick={() => { onMessage(f.name); onClose(); }}>Message</button>}
        <button type="button" className="btn primary friend-card-battle" disabled={busy || !canBattle || waiting} onClick={() => { onBattle(f.name); onClose(); }}>
          {waiting ? "Waiting for them…" : "Battle"}
        </button>
        {confirming ? (
          <div className="friend-card-confirm">
            <small>Remove {f.name} from your friends?</small>
            <span>
              <button type="button" className="btn danger" disabled={busy} onClick={() => { onRemove(f.name); onClose(); }}>
                Remove friend
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirming(false)}>
                Keep
              </button>
            </span>
          </div>
        ) : (
          <button type="button" className="btn ghost" onClick={() => setConfirming(true)}>
            Manage friendship: remove friend
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

// Friends list first, then requests, battle rules and adding a friend. Tap a friend to see their trainer card.
function SpectatorView({ id, api, onClose }) {
  const [battle, setBattle] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (document.hidden) return;
      try { const value = await api(`spectate/${encodeURIComponent(id)}`); if (active) { setBattle(value); setError(""); } }
      catch { if (active) setError("This battle is no longer available."); }
    };
    poll();
    const timer = setInterval(poll, 2000);
    return () => { active = false; clearInterval(timer); };
  }, [id, api]);
  const line = (entry) => {
    const [, kind, actor, value] = entry.split("|");
    const name = actor?.split(": ")[1] || actor;
    if (kind === "move") return `${name} used ${value}!`;
    if (kind === "switch" || kind === "drag") return `${name} entered the battle.`;
    if (kind === "faint") return `${name} fainted.`;
    if (kind === "turn") return `Turn ${actor}`;
    if (kind === "win") return `${actor} won!`;
    if (kind === "message") return actor;
    return null;
  };
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary spectator-view" role="dialog" aria-modal="true" aria-label="Watch friend battle" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading"><h2>Watching battle</h2><button type="button" className="icon-button" aria-label="Close spectator view" onClick={onClose}><Icon name="close" /></button></div>
        {error && <p role="status">{error}</p>}
        {!battle && !error && <p>Loading battle…</p>}
        {battle && <>
          <p className="muted">{battle.ended ? (battle.winner ? `${battle.winner} won!` : "Battle ended") : `Live · Turn ${battle.turn}`}</p>
          <div className="spectator-sides">{battle.sides.map((side, i) => <section key={i} className="spectator-side">
            <strong>{battle.trainers[i]}</strong>
            {side.map((mon, slot) => mon ? <div className="spectator-mon" key={slot}>
              <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={58} />
              <div><strong>{mon.name || mon.species}</strong><small>Lv. {mon.level}{mon.status ? ` · ${mon.status.toUpperCase()}` : ""}</small>
                <progress max={100} value={mon.hp} aria-label={`${mon.name || mon.species} HP: ${mon.hp}%`} />
                <small>{mon.hp}% HP</small></div>
            </div> : null)}
          </section>)}</div>
          <div className="spectator-log" aria-label="Battle updates">{battle.log.map(line).filter(Boolean).slice(-8).map((message, i) => <div key={i}>{message}</div>)}</div>
        </>}
      </div>
    </div>, document.body);
}

export function FriendsPanel({ player, myName, onCopyName, data, busy, canChallenge, openChallengeWith, onRequest, onRespond, onCancel, onRemove, onChallenge, onTrade, onSaveWishlist, onMessage, onMessages, spectatorApi, groupUnread = 0, unread = [] }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState("");
  const [adding, setAdding] = useState(null);
  const [watching, setWatching] = useState(null);
  const [editingWishlist, setEditingWishlist] = useState(false);
  const bodyId = useId();
  const collapseKey = `rivals.friendsCollapsed.v1:${myName || ""}`;
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapseKey) === "1"; } catch { return false; }
  });
  const toggleFriends = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(collapseKey, next ? "1" : "0"); } catch {}
  };
  const { friends, incoming, outgoing, loaded = true } = data;
  const selected = friends.find((f) => f.name === open);
  const unreadFor = name => unread.find(r => r.friend === name)?.count || 0;
  const tip = useTip("friends", { ready: loaded });
  const messageCount = groupUnread + unread.reduce((n, r) => n + (r.count || 0), 0);
  const onlineCount = friends.filter((f) => f.online).length;
  const showAdd = adding ?? (!collapsed && loaded && friends.length === 0);
  return (
    <section className="panel friends-panel">
      <TipPopup
        tip={tip}
        title="Friends and battles"
        points={[
          "Add a friend by their name, or share yours. Tap a friend to see their trainer card.",
          "Battle with one tap. Bring 3 Pokémon for Singles or 4 for Doubles, from your party or collection.",
          "Friend battles are just for fun: no rewards, only your win and loss record.",
        ]}
      />
      <div className="panel-heading friends-heading">
        <h3 className="friends-title">
          <button type="button" className="friends-collapse" data-press-style="flat"
            aria-controls={bodyId} aria-expanded={!collapsed}
            aria-label={`Friends, ${onlineCount} ${onlineCount === 1 ? "friend" : "friends"} online`} onClick={toggleFriends}>
            <Icon name={collapsed ? "chevron" : "down"} size={16} />
            <span>Friends</span>
            <span className="status-chip friends-online" title="Friends online now" aria-hidden="true"><i />{onlineCount}</span>
          </button>
        </h3>
        <button type="button" className="btn secondary friends-add-button" aria-expanded={showAdd} onClick={() => { if (collapsed) toggleFriends(); setAdding(!showAdd); }}>
          {showAdd ? "Close" : "+ Add"}
        </button>
      </div>

      {(onMessages || onSaveWishlist) && <div className="friends-utilities">
      <div className="friends-toolbar">
        {onMessages && (
          <button type="button" className="friends-toolbar-action" onClick={onMessages} aria-label={messageCount > 0 ? `Messages and groups, ${messageCount} unread` : "Messages and groups"}>
            <Icon name="mail" size={18} /> <span>Messages</span>
            {messageCount > 0 && <span className="friends-inbox-count" aria-hidden="true">{messageCount > 99 ? "99+" : messageCount}</span>}
          </button>
        )}
        {onSaveWishlist && <button type="button" className="friends-toolbar-action" onClick={() => setEditingWishlist(true)}><Icon name="handshake" size={18} /> Wishlist</button>}
      </div>
      {onSaveWishlist && !collapsed && !!data.tradeWishlist?.length && (
        <div className="trade-wishlist-own" aria-label="Pokémon on your wishlist">
          <TradeWishlistPicks ids={data.tradeWishlist} />
        </div>
      )}
      </div>}

      <div id={bodyId} className="friends-body" hidden={collapsed}>
      {!!data.liveBattles?.length && <div className="friend-live-battles" aria-label="Friends battling">
        {data.liveBattles.map((battle) => <div key={battle.id}>
          <span><strong>{battle.trainers.join(" vs. ")}</strong><small>Live friend battle</small></span>
          <button type="button" className="btn secondary" onClick={() => setWatching(battle.id)}>Watch</button>
        </div>)}
      </div>}


      {friends.length ? (
        <div className="friend-list">
          {[...friends]
            .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name))
            .map((f) => (
              <div className="friend-row" key={f.name}>
                <button type="button" className="friend-open" onClick={() => setOpen(f.name)} aria-label={`${f.name}'s trainer card`}
                  aria-description={`${f.online ? "Online" : ago(f.lastSeen)}. ${recordText(f.record) || "No battles yet"}`}>
                  <FriendAvatar name={f.name} avatar={f.avatar} />
                  <span className="friend-name">
                    <strong>{f.name}</strong>
                    <small className={f.online ? "presence online" : "presence"}>
                      <i aria-hidden="true" /><span>{f.online ? "Online" : ago(f.lastSeen)}</span>
                    </small>
                    <small className="record-line">{recordText(f.record) || "No battles yet"}</small>
                  </span>
                </button>
                <span className="friend-actions friend-quick-actions">
                  {onMessage && <button type="button" className="btn secondary" disabled={busy} onClick={() => onMessage(f.name)} title="Message" aria-label={`Message ${f.name}`} aria-description={unreadFor(f.name) ? `${unreadFor(f.name)} unread messages` : undefined}><Icon name="mail" size={18} />{unreadFor(f.name) > 0 && <span className="friend-unread" aria-hidden="true">{unreadFor(f.name) > 99 ? "99+" : unreadFor(f.name)}</span>}</button>}
                  <button
                    type="button"
                    className="btn primary"
                    aria-label={`Battle ${f.name}`}
                    aria-description={openChallengeWith === f.name ? "Waiting for response" : undefined}
                    title={openChallengeWith === f.name ? "Waiting for response" : "Battle"}
                    disabled={busy || !canChallenge || openChallengeWith === f.name}
                    onClick={() => onChallenge(f.name)}
                  >
                    <Icon name={openChallengeWith === f.name ? "clock" : "battle"} size={18} />
                  </button>
                  {onTrade && (
                    <button type="button" className="btn secondary trade-button" aria-label={`Trade with ${f.name}`} title="Trade" disabled={busy} onClick={() => onTrade(f.name)}>
                      <Icon name="handshake" size={18} />
                    </button>
                  )}
                </span>
                {!!f.tradeWishlist?.length && (
                  <div className="friend-trade-wants" role="group" aria-label={`Pokémon ${f.name} wants`}>
                    <TradeWishlistPicks ids={f.tradeWishlist} onSelect={onTrade && !busy ? id => onTrade(f.name, null, id) : null} />
                  </div>
                )}
              </div>
            ))}
        </div>
      ) : !loaded ? (
        <p className="muted friends-empty">Loading friends…</p>
      ) : (
        <p className="muted friends-empty">
          No friends yet. Share your name below, or add a friend by theirs, then battle them with one tap.
        </p>
      )}

      {!canChallenge && friends.length > 0 && (
        <p className="small muted">Finish or close your current battle to start another.</p>
      )}

      {incoming.length > 0 && (
        <div className="friend-requests" aria-label="Friend requests">
          <span className="eyebrow">FRIEND REQUESTS</span>
          {incoming.map((n) => (
            <div className="friend-row" key={n}>
              <FriendAvatar name={n} />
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

      {outgoing.length > 0 && (
        <div className="friend-requests pending" aria-label="Requests you sent">
          <span className="eyebrow">WAITING FOR AN ANSWER</span>
          {outgoing.map((n) => (
            <div className="friend-row" key={n}>
              <FriendAvatar name={n} />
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

      </div>
      {editingWishlist && onSaveWishlist && (
        <TradeWishlistDialog player={player} initial={data.tradeWishlist} onSave={onSaveWishlist} onClose={() => setEditingWishlist(false)} />
      )}
      {watching && spectatorApi && <SpectatorView id={watching} api={spectatorApi} onClose={() => setWatching(null)} />}

      {showAdd && (
      <div className="friends-add">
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
      </div>
      )}

      {selected && (
        <FriendCard
          f={selected}
          busy={busy}
          canBattle={canChallenge}
          waiting={openChallengeWith === selected.name}
          onMessage={onMessage}
          onBattle={onChallenge}
          onRemove={onRemove}
          onClose={() => setOpen("")}
        />
      )}
    </section>
  );
}
