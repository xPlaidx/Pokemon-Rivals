import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FriendAvatar } from "./Friends";
import { Icon, Sprite } from "./art";
import { BATTLE_ROOM_FORMATS } from "../shared/battle-rooms.js";
import { FRIEND_TEAM_SIZE, isFullTeamFriendFormat, isDoublesFriendFormat, friendPool } from "../shared/friend-battle.js";
import { useFeedbackEnabled } from "./ConfirmedFeedback";
import "./battle-rooms.css";
import { SeriesScore } from "./RivalsRecords";

export function RoomRoster({ roster, label }) {
  return <div className="battle-public-roster" role="group" aria-label={label}>
    {roster.map(({ species, form, shiny }, i) =>
      <span key={i} title={species}><Sprite species={species} form={form} shiny={shiny === true} size={28} /><small>{species}</small></span>)}
  </div>;
}

// Sizes are a secondary option inside the two-player formats. Keep the
// server's distinct room format keys so preview, stats and rematches stay exact.
export const baseRoomFormat = id => isFullTeamFriendFormat(id) ? (isDoublesFriendFormat(id) ? "doubles" : "singles") : id;
export const canChooseRoomSize = id => ["singles", "doubles"].includes(baseRoomFormat(id));
export function RoomSizeOptions({format,onSelect,disabled=false,lobbies=[],showCounts=false}) {
  if(!canChooseRoomSize(format))return null;
  const base=baseRoomFormat(format);
  return <div className="room-size-choice">
    <strong>Team size</strong>
    <div className="segmented room-size-options" role="group" aria-label="Team size">
      {[base,base+"6"].map(id=>{
        const n=FRIEND_TEAM_SIZE[id].max;
        const count=lobbies.filter(r=>!r.joined&&r.format===id).length;
        return <button key={id} type="button" className={format===id?"active":""} aria-pressed={format===id}
          aria-label={`${n}v${n}`} disabled={disabled} onClick={()=>onSelect(id)}>{n}v{n}{showCounts&&count>0&&<small>{count} open</small>}</button>;
      })}
    </div>
  </div>;
}
// One explicit Invite action per seat. Online is presence, not a requirement:
// offline friends can still receive a pending invitation.
function RoomInviteSheet({ room, index, friends, busy, onInvite, onClose }) {
  const dialog = useRef(null), pending = useRef(false);
  const [search, setSearch] = useState(""), [sending, setSending] = useState(null), [error, setError] = useState(""), [unavailable, setUnavailable] = useState({});
  const rows = friends.map(friend => ({ ...friend, status: room.seats.some(seat => seat.name === friend.name) ? "In this room" :
    room.seats.some(seat => seat.invitedName === friend.name) ? "Invite pending" : unavailable[friend.name] || null }))
    .sort((a,b) => Number(!!a.status)-Number(!!b.status) || Number(!!b.online)-Number(!!a.online) || a.name.localeCompare(b.name));
  const shown = rows.filter(row => row.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  useEffect(() => {
    const el = dialog.current, viewport = window.visualViewport;
    const fit = () => {
      el.style.setProperty("--invite-vh", `${viewport?.height || window.innerHeight}px`);
      el.style.setProperty("--invite-vbottom", `${Math.max(0, window.innerHeight - (viewport?.height || window.innerHeight) - (viewport?.offsetTop || 0))}px`);
    };
    fit(); el.showModal();
    viewport?.addEventListener("resize",fit); viewport?.addEventListener("scroll",fit);
    return () => { viewport?.removeEventListener("resize",fit); viewport?.removeEventListener("scroll",fit); if (el.open) el.close(); };
  }, []);
  const send = async friend => {
    if (busy || pending.current || friend.status) return;
    pending.current = true; setSending(friend.name); setError("");
    try {
      const result = await onInvite(room, index, friend.name);
      if (result?.ok ?? result === true) onClose();
      else {
        if (result?.error === "That friend is already in another battle room.")
          setUnavailable(previous => ({ ...previous, [friend.name]: "In another room" }));
        setError(result?.error || "Couldn’t send the invitation. Try again or choose another friend.");
      }
    } catch {
      setError("Couldn’t send the invitation. Try again or choose another friend.");
    } finally { pending.current = false; setSending(null); }
  };
  const dismiss = () => { if (!pending.current) onClose(); };
  return createPortal(<dialog ref={dialog} className="panel modal room-invite-sheet" aria-label="Invite a friend" data-popup-standard="off"
    onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}}}>
    <header className="room-invite-heading">
      <div><h2>Invite a friend</h2><p>{BATTLE_ROOM_FORMATS[room.format].label} · {BATTLE_ROOM_FORMATS[room.format].seats[index]} seat</p></div>
      <button className="icon-button" type="button" aria-label="Close invite sheet" disabled={!!sending} onClick={dismiss}><Icon name="close" size={20}/></button>
    </header>
    {rows.length>5&&<label className="collection-search room-invite-search"><Icon name="search" size={18}/><input type="search" aria-label="Search friends" placeholder="Search friends" value={search} onChange={e=>setSearch(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false}/></label>}
    {error&&<p className="room-invite-error" role="alert">{error}</p>}
    <div className="room-invite-list" aria-label="Friends">
      {shown.map(friend=><div className="room-invite-row" key={friend.name}>
        <FriendAvatar name={friend.name} avatar={friend.avatar} size={44}/>
        <div className="room-invite-identity"><strong>{friend.name}</strong><small><i className={friend.online?"online":""}/>{friend.online?"Online":"Offline"}</small></div>
        {friend.status?<span className="room-invite-status">{friend.status}</span>:<button type="button" className="btn primary" disabled={busy||!!sending} aria-label={`Invite ${friend.name}`} onClick={()=>send(friend)}>{sending===friend.name?"Sending…":"Invite"}</button>}
      </div>)}
      {!shown.length&&<p className="room-invite-empty">{rows.length?"No matching friends.":"You haven’t added any friends yet."}</p>}
    </div>
    <p className="room-invite-note">Friends can join when they’re ready.</p>
  </dialog>,document.body);
}
export default function BattleRooms({ player, lobbies, available, busy, blocked, onOpen, onJoin, onChoose, onNotReady, onLeave, onClose, onDecline, friends = [], onInvite, rivalsAvailable = false, fullTeamRooms = false, inviteFocus = null, quickJoinBlocked = false }) {
  const feedback = useFeedbackEnabled();
  const mine = lobbies.find(room => room.joined);
  const bodyId = useId();
  const collapseKey = `rivals.battleRoomsCollapsed.v1:${player.name || ""}`;
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapseKey) === "1"; } catch { return false; }
  });
  const [quickList, setQuickList] = useState(false);
  const setRoomCollapsed = (next) => {
    setCollapsed(next);
    try { localStorage.setItem(collapseKey, next ? "1" : "0"); } catch {}
  };
  const [selected, setSelected] = useState(null);
  const [bestOf, setBestOf] = useState(1);
  const [invitePicker, setInvitePicker] = useState(null);
  const inviteRoom = lobbies.find(room => room.id === invitePicker?.id);
  const inviteSeat = inviteRoom?.seats[invitePicker?.index];
  useEffect(() => {
    if (invitePicker && !inviteSeat?.canInvite) setInvitePicker(null);
  }, [invitePicker, inviteSeat?.canInvite]);
  const requested = lobbies.find(room => room.invited && room.id === inviteFocus?.id);
  // A deliberate invitation deep link or newly joined lobby should reveal its controls.
  useEffect(() => { if (requested || mine) { setCollapsed(false); setQuickList(false); } }, [requested?.id, mine?.id]);
  const hidden = collapsed && !requested;
  const format = mine?.format || requested?.format || selected || lobbies.find(room => room.invited)?.format;
  const group = baseRoomFormat(format);
  const chooseFormat = next => {
    if(mine || next===format && !requested)return;
    inviteFocus?.clear();
    setBestOf(1);
    setQuickList(false);
    setSelected(next);
  };
  const allowSeries = rivalsAvailable && (["singles", "doubles"].includes(format) || isFullTeamFriendFormat(format));
  const options = lobbies.filter(room => baseRoomFormat(room.format) === group);
  const canEnter = available === true && !blocked && !mine && !busy;
  const poolSize = friendPool(player,"collection").length;
  const openRooms = canEnter && !quickJoinBlocked ? lobbies.flatMap(room => {
    if (room.joined || !BATTLE_ROOM_FORMATS[room.format] || poolSize < FRIEND_TEAM_SIZE[room.format].min) return [];
    const seats = room.seats.flatMap((seat, index) => index > 0 && !seat.occupied &&
      (room.teamPreview ? seat.joinable === true : !seat.reservedSeat || seat.yourInvitedSeat) ? [index] : []);
    return seats.length ? [{ room, seats }] : [];
  }) : [];
  const directRoom = openRooms.length === 1 && openRooms[0].seats.length === 1 ? openRooms[0] : null;
  const quickJoin = () => {
    if (directRoom) {
      setRoomCollapsed(false);
      onJoin(directRoom.room, directRoom.seats[0]);
    } else if (openRooms.length) {
      setRoomCollapsed(false);
      setQuickList(true);
    }
  };
  return (
    <section className="battle-rooms" aria-label="Battle Rooms">
      <div className="battle-rooms-heading">
        <h2><button type="button" className="friends-collapse room-collapse" data-press-style="flat"
          aria-controls={bodyId} aria-expanded={!hidden} onClick={() => { if (requested) inviteFocus?.clear(); setRoomCollapsed(!hidden); setQuickList(false); }}>
          <span>Battle Rooms</span><Icon name={hidden ? "chevron" : "down"} size={16}/>
        </button></h2>
        {hidden && mine && <button type="button" className="btn secondary room-quick-join" onClick={() => setRoomCollapsed(false)}>Your room</button>}
        {hidden && openRooms.length>0 && <button type="button" className="btn primary room-quick-join" onClick={quickJoin}
          aria-label={directRoom ? `Join ${directRoom.room.host}’s room` : `Choose from ${openRooms.length} open ${openRooms.length === 1 ? "room" : "rooms"}`}>
          {directRoom ? "Join room" : `${openRooms.length} open`}
        </button>}
      </div>
      <div id={bodyId} className="battle-rooms-body" hidden={hidden}>
      {quickList && <section className="room-quick-list" aria-label="Open rooms">
        <header><strong>Open rooms</strong><button type="button" className="btn ghost" onClick={() => setQuickList(false)}>Close</button></header>
        {openRooms.length === 0 ? <p className="muted small" role="status">No joinable rooms right now.</p> : openRooms.map(({room,seats}) => <div className="room-quick-row" data-multi={seats.length>1} key={room.id}>
          <div><strong>{room.host}’s room</strong><small>{BATTLE_ROOM_FORMATS[baseRoomFormat(room.format)].label}{canChooseRoomSize(room.format) ? ` · ${FRIEND_TEAM_SIZE[room.format].max}v${FRIEND_TEAM_SIZE[room.format].max}` : ""}{room.invited ? " · Invited" : ""}</small></div>
          <div className="room-quick-seats">{seats.map(index=><button key={index} type="button" className="btn secondary" aria-label={`Join ${room.host} as ${BATTLE_ROOM_FORMATS[room.format].seats[index]}`} onClick={()=>onJoin(room,index)}>{seats.length===1 ? "Join" : BATTLE_ROOM_FORMATS[room.format].seats[index]}</button>)}</div>
        </div>)}
      </section>}
      {available === false ? <p role="status">Battle Rooms aren’t available on this server yet. You can still challenge a friend directly.</p> : <>
        <div className="battle-room-formats" role="group" aria-label="Room format">
          {Object.entries(BATTLE_ROOM_FORMATS).filter(([id]) => !isFullTeamFriendFormat(id)).map(([id, entry]) => {
            const count = lobbies.filter(room => !room.joined && baseRoomFormat(room.format) === id).length;
            const active = group === id;
            return <button key={id} type="button" className={`btn ${active ? "primary" : "secondary"}`} aria-label={entry.label}
              aria-pressed={active} disabled={Boolean(mine && !active)}
              onClick={() => chooseFormat(active ? format : id)}>
              <span className="battle-room-format-glyph" aria-hidden="true"><Icon name={id==="singles"||id==="doubles"?"collection":"friends"} size={23}/><small>{entry.seats.length===2?(id==="singles"?1:2):entry.seats.length}</small></span><span className="battle-room-format-copy"><strong>{entry.label}</strong>
              <small>{mine && active ? "Your room" : count ? `${count} open` : entry.seats.length === 2 ? (fullTeamRooms ? (id === "singles" ? "1 active Pokémon" : "2 active Pokémon") : `${FRIEND_TEAM_SIZE[id].max} Pokémon each`) : `${entry.seats.length} trainers`}</small></span>
            </button>;
          })}
        </div>
        {format && <div className="battle-room-list" aria-label={`${BATTLE_ROOM_FORMATS[format].label} rooms`}>
          {!mine && <div className="battle-room-start">
            <p className="muted small">{fullTeamRooms && canChooseRoomSize(format) ? (group === "singles" ? "One Pokémon at a time" : "Two Pokémon at a time") : BATTLE_ROOM_FORMATS[format].detail} · Lv. 50</p>
            {allowSeries && <div className="segmented rivals-match-length" role="group" aria-label="Match length">
              {[1,3].map(n => <button type="button" key={n} aria-pressed={bestOf === n} className={bestOf === n ? "active" : ""} onClick={() => setBestOf(n)}>{n === 1 ? "Single match" : "Best of three"}</button>)}
            </div>}
            <button type="button" className="btn primary battle-room-open" disabled={!canEnter} onClick={() => onOpen(group, allowSeries ? bestOf : 1)}>Open {BATTLE_ROOM_FORMATS[group].label} room</button>
          </div>}
          {mine && fullTeamRooms && canChooseRoomSize(format) && <p className="muted small">{BATTLE_ROOM_FORMATS[format].detail} · Lv. 50</p>}
          {(mine ? [mine] : options).map(room => {
            const mineSeat = room.seats.find(seat => seat.name === player.name);
            const ready = room.seats.filter(seat => seat.ready).length;
            const submitted = room.seats.filter(seat => seat.submitted).length;
            const isPreview = room.teamPreview;
            // Only render server-published seat status, never a rival’s private picks.
            const lockFeedback = feedback && room.joined && isPreview && room.phase === "lineup";
            const lockedHelp = lockFeedback && ready > 0 && (mineSeat?.ready
              ? "Your lineup is locked. Waiting for the other trainers."
              : `Choose your ${FRIEND_TEAM_SIZE[room.format].min}. Your picks stay hidden.`);
            return <section className="battle-room-lobby" aria-label={`${room.host}’s room`} key={room.id} data-battle-invite={room.invited ? room.id : undefined} tabIndex={-1}>
              <header>
                <strong>{room.host === player.name ? "Your room" : `${room.host}’s room`}</strong>
                <small role={room.joined ? "status" : undefined}>{room.invited ? "Invited" : isPreview && room.phase === "roster"
                  ? `${submitted}/${room.seats.length} rosters submitted` : `${ready}/${room.seats.length} ${isPreview ? "lineups locked" : "ready"}`}</small>
              </header>
              {!mine && fullTeamRooms && canChooseRoomSize(room.format) && <p className="muted small">{FRIEND_TEAM_SIZE[room.format].max}v{FRIEND_TEAM_SIZE[room.format].max} · {room.series ? "Best of three" : "Single match"}</p>}
              {room.series && <SeriesScore series={room.series} player={player.name} />}
              <ul aria-label="Seats">
                {room.seats.map((seat, index) => <li key={index}>
                  <div><small>{BATTLE_ROOM_FORMATS[room.format].seats[index]}</small><strong>{seat.name || seat.invitedName || (seat.occupied ? "Taken" : seat.yourInvitedSeat ? "Your seat" : seat.reservedSeat ? "Reserved seat" : "Open seat")}{seat.name === player.name ? " (you)" : ""}</strong></div>
                  {!room.joined && (isPreview ? seat.joinable : !seat.occupied) ? <button type="button" className="btn secondary" disabled={!canEnter || friendPool(player,"collection").length < FRIEND_TEAM_SIZE[room.format].min}
                    aria-label={`Join as ${BATTLE_ROOM_FORMATS[room.format].seats[index]}`} onClick={() => onJoin(room, index)}>Join</button>
                    : lockFeedback && seat.ready ? <small className="battle-room-ready room-lock"><Icon name="lock" size={14} />Locked</small>
                    : <small className={seat.ready ? "battle-room-ready" : ""}>{isPreview ? seat.ready ? "Locked" : seat.submitted ? "Roster submitted" : seat.occupied ? "Picking roster" : seat.invitedName ? "Invite sent" : ""
                      : seat.ready ? "Ready" : seat.occupied ? "Picking team" : ""}</small>}
                  {seat.roster && <RoomRoster roster={seat.roster} label={room.phase === "roster" && seat.name === player.name ? "Your submitted roster" : `${seat.name}’s revealed roster`} />}
                  {seat.canInvite && onInvite && <button type="button" className="btn secondary room-invite-button" disabled={busy || !friends.length}
                    onClick={() => setInvitePicker({ id: room.id, index })}>Invite friend</button>}
                  {seat.invitedName && onInvite && <button type="button" className="btn ghost room-invite-button" disabled={busy}
                    onClick={() => onInvite(room, index, null, true)}>Cancel invite</button>}
                </li>)}
              </ul>
              {room.joined && isPreview && <p className="muted small battle-room-help">{room.phase === "lineup"
                ? lockedHelp || (isFullTeamFriendFormat(room.format) ? "All six revealed Pokémon will battle. Choose their private order; builds are locked; resolve any held-item conflicts." : "Choose your private lineup from your revealed roster. Builds are locked; resolve any held-item conflicts.")
                : "Your roster and build choices are private until everyone submits; builds then stay locked."}</p>}
              {room.invited && !room.joined && <div className="battle-room-actions">
                <button type="button" className="btn ghost" disabled={busy} onClick={() => onDecline(room)}>Decline invite</button>
              </div>}
              {room.joined && <div className="battle-room-actions">
                {mineSeat?.ready
                  ? <button type="button" className="btn secondary" disabled={busy} onClick={() => onNotReady(room)}>Unready</button>
                  : <button type="button" className="btn primary" disabled={busy || blocked || (room.phase === "roster" && room.myRosterLocked)} onClick={() => onChoose(room)}>{!isPreview ? "Pick team" : room.phase === "lineup" ? "Pick lineup" : room.myRosterLocked ? "Roster locked" : mineSeat?.submitted ? "Edit roster" : "Pick preview roster"}</button>}
                <button type="button" className="btn ghost" disabled={busy} onClick={() => room.host === player.name ? onClose(room) : onLeave(room)}>
                  {room.host === player.name ? "Close room" : "Leave room"}
                </button>
              </div>}
            </section>;
          })}
          {!mine && !options.length && <p className="muted small">No friends have an open room in this format.</p>}
        </div>}
      </>}
      </div>
      {inviteSeat?.canInvite && onInvite && <RoomInviteSheet key={`${inviteRoom.id}:${invitePicker.index}`} room={inviteRoom} index={invitePicker.index}
        friends={friends} busy={busy} onInvite={onInvite} onClose={()=>setInvitePicker(null)}/>}
    </section>
  );
}
