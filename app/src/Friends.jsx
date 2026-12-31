import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPortrait, BadgeIcon } from "./art";
import { TipPopup, useTip } from "./Tips";
import { BADGES } from "../shared/trainer-progress.js";
import PinBadge from "./PinBadge";
import { pinDef } from "../shared/trainer-pins.js";
import { TradeWishlistDialog, TradeWishlistPicks } from "./TradeWishlist";
import "./friends-panel.css";
import SpectatorView from "./SpectatorView";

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
export function MessageButton({ count = 0, onClick, label = "Messages", icon, disabled = false, className = "btn secondary" }) {
  return (
    <button type="button" className={`${className} message-button`} disabled={disabled} onClick={onClick} aria-label={count ? `${label}, ${count} unread` : label}>
      {icon ? <Icon name={icon} size={19} /> : <span>{label}</span>}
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
        <div className="panel incoming-card" key={r.id} data-battle-invite={r.id} tabIndex={-1}>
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
function FriendCard({ f, busy, canBattle, waiting, onBattle, onRemove, onClose, onMessage, onHeadToHead, unread = 0 }) {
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
        {onHeadToHead && <button type="button" className="btn secondary" onClick={() => { onClose(); onHeadToHead(f.name); }}>Head-to-head</button>}
        {onMessage && <MessageButton count={unread} label="Message" onClick={() => { onMessage(f.name); onClose(); }} />}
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

export function FriendsPanel({ player, myName, onCopyName, data, busy, canChallenge, openChallengeWith, onRequest, onRespond, onCancel, onRemove, onChallenge, onTrade, onSaveWishlist, onMessage, onHeadToHead, spectatorApi, unread = [], unreadCount = 0 }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState("");
  const [adding, setAdding] = useState(null);
  const [watching, setWatching] = useState(null);
  const [editingWishlist, setEditingWishlist] = useState(false);
  const bodyId = useId();
  const addId = useId();
  const [discovery, setDiscovery] = useState({status:"loading",trainers:[]});
  const [discoveryRetry,setDiscoveryRetry] = useState(0);
  const discoverApi = useRef(spectatorApi);
  discoverApi.current = spectatorApi;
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
  const onlineCount = friends.filter((f) => f.online).length;
  const showAdd = !collapsed && (adding ?? (loaded && friends.length === 0));
  useEffect(() => {
    if(!showAdd || player?.simulated || !discoverApi.current) return;
    let disposed=false, pending=false;
    const refresh=async()=>{
      if(pending || disposed) return;
      pending=true;
      try {
        const result=await discoverApi.current("friends/discover");
        if(!disposed) setDiscovery({status:"ready",trainers:result.trainers||[]});
      } catch {
        if(!disposed) setDiscovery({status:"error",trainers:[]});
      } finally { pending=false; }
    };
    setDiscovery({status:"loading",trainers:[]});
    refresh();
    const interval=setInterval(refresh,30_000);
    return ()=>{disposed=true;clearInterval(interval);};
  },[showAdd,myName,player?.simulated,discoveryRetry]);
  const unavailable=new Set([myName,...friends.map(f=>f.name),...incoming,...outgoing]);
  const discoverable=discovery.trainers.filter(t=>!unavailable.has(t.name));
  const sendDiscoveryRequest=async(name)=>{
    if(await onRequest(name)) setDiscovery(prev=>({...prev,trainers:prev.trainers.filter(t=>t.name!==name)}));
  };
  return (
    <section className="panel friends-panel" data-collapsed={collapsed}>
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
            <span className="friends-heading-label">Friends</span>
            <Icon name={collapsed ? "chevron" : "down"} size={16} />
            <span className="status-chip friends-online" title="Friends online now" aria-hidden="true"><i />{onlineCount}</span>
          </button>
        </h3>
        <div className="friends-heading-actions">
          {onMessage && <MessageButton count={unreadCount} label="Messages and groups" icon="mail"
            className="btn secondary friends-messages-button" onClick={() => onMessage("")} />}
          <button type="button" className="btn secondary friends-add-button" aria-expanded={showAdd} aria-controls={addId}
            onClick={() => { if (collapsed) toggleFriends(); setAdding(!showAdd); }}>
            {showAdd ? "Close" : "+ Add"}
          </button>
        </div>
      </div>

      <div id={bodyId} className="friends-body" hidden={collapsed}>
      {showAdd && (
        <section id={addId} className="friends-add friends-discovery" aria-label="Add friends">
          {!player?.simulated && <>
            <div className="friends-discovery-title"><strong>Active trainers</strong><small>Last 24 hours</small></div>
            {discovery.status==="loading" ? <p className="small muted" role="status">Finding trainers…</p> :
              discovery.status==="error" ? <div className="friends-discovery-empty"><small role="status">Active trainers unavailable. You can still add by name.</small><button type="button" className="btn secondary" onClick={()=>setDiscoveryRetry(n=>n+1)}>Retry</button></div> :
              discoverable.length===0 ? <p className="small muted" role="status">No new active trainers right now.</p> :
              <div className="friends-discovery-list" aria-label="Eligible active trainers">
              {discoverable.map(t=><div className="friends-discovery-row" key={t.name}>
                <FriendAvatar name={t.name} avatar={t.avatar} size={36}/>
                <span className="friend-name"><strong>{t.name}</strong><small className={t.online?"presence online":"presence"}><i aria-hidden="true"/><span>{t.online?"Online":"Recently active"}</span></small></span>
                <button type="button" className="btn primary" disabled={busy} aria-label={`Add ${t.name}`} onClick={()=>sendDiscoveryRequest(t.name)}>Add</button>
              </div>)}
              </div>}
          </>}
          <form className="add-friend" onSubmit={async e=>{
            e.preventDefault();
            if(await onRequest(name.trim())) setName("");
          }}>
            <label>Add by trainer name
              <span className="add-friend-row">
                <input value={name} onChange={e=>setName(e.target.value)}
                  placeholder="Name or Ash#4821" minLength={3} maxLength={29}
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} required/>
                <button type="submit" className="btn secondary" disabled={busy||name.trim().length<3}>Add</button>
              </span>
            </label>
          </form>
          {myName && <div className="friends-discovery-own"><small>Your name: <strong>{myName}</strong></small><button type="button" className="btn ghost" onClick={()=>onCopyName?.(myName)}>Copy</button></div>}
        </section>
      )}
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
                <span className="friend-actions friend-quick-actions expanded-friend-actions">
                  <button
                    type="button"
                    className="btn primary"
                    aria-label={`Battle ${f.name}`}
                    aria-description={openChallengeWith === f.name ? "Waiting for response" : undefined}
                    title={openChallengeWith === f.name ? "Waiting for response" : "Battle"}
                    disabled={busy || !canChallenge || openChallengeWith === f.name}
                    onClick={() => onChallenge(f.name)}
                  >
                    <Icon name={openChallengeWith === f.name ? "clock" : "battle"} size={18} /><span>{openChallengeWith===f.name?"Waiting":"Battle"}</span>
                  </button>
                  {onTrade && (
                    <button type="button" className="btn secondary trade-button" aria-label={`Trade with ${f.name}`} title="Trade" disabled={busy} onClick={() => onTrade(f.name)}>
                      <Icon name="handshake" size={18} /><span>Trade</span>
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
          No friends yet. Add an active trainer or share your name to get started.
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


      {onSaveWishlist && (
        <div className="trade-wishlist-own">
          <button type="button" className="btn secondary friends-wishlist-button" onClick={() => setEditingWishlist(true)}>
            <Icon name="handshake" size={15} /> <span>Wishlist</span>
          </button>
          {!!data.tradeWishlist?.length && <div role="group" aria-label="Pokémon on your wishlist">
            <TradeWishlistPicks ids={data.tradeWishlist} />
          </div>}
        </div>
      )}
      </div>
      {editingWishlist && onSaveWishlist && (
        <TradeWishlistDialog player={player} initial={data.tradeWishlist} onSave={onSaveWishlist} onClose={() => setEditingWishlist(false)} />
      )}
      {watching && spectatorApi && <SpectatorView id={watching} api={spectatorApi} me={myName} onClose={() => setWatching(null)} />}

      {selected && (
        <FriendCard
          f={selected}
          unread={unreadFor(selected.name)}
          busy={busy}
          canBattle={canChallenge}
          waiting={openChallengeWith === selected.name}
          onMessage={onMessage}
          onHeadToHead={onHeadToHead}
          onBattle={onChallenge}
          onRemove={onRemove}
          onClose={() => setOpen("")}
        />
      )}
    </section>
  );
}
