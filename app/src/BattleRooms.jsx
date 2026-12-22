import React, { useState } from "react";
import { Icon, Sprite, ShinyMark } from "./art";
import { BATTLE_ROOM_FORMATS } from "../shared/battle-rooms.js";
import { FRIEND_TEAM_SIZE } from "../shared/friend-battle.js";
import { useFeedbackEnabled } from "./ConfirmedFeedback";
import "./battle-rooms.css";

export function RoomRoster({ roster, label }) {
  return <div className="battle-public-roster" role="group" aria-label={label}>
    {roster.map(({ species, form, shiny }, i) =>
      <span key={i} title={shiny ? `Shiny ${species}` : species}><Sprite species={species} form={form} shiny={!!shiny} size={28} /><small>{species}{shiny && <> <ShinyMark /></>}</small></span>)}
  </div>;
}

export default function BattleRooms({ player, lobbies, available, busy, blocked, onOpen, onJoin, onChoose, onNotReady, onLeave, onClose, onDecline }) {
  const feedback = useFeedbackEnabled();
  const mine = lobbies.find(room => room.joined);
  const [selected, setSelected] = useState(null);
  const format = mine?.format || selected || lobbies.find(room => room.invited)?.format;
  const options = lobbies.filter(room => room.format === format);
  const canEnter = available === true && !blocked && !mine && !busy;
  return (
    <section className="panel battle-rooms" aria-label="Battle Rooms">
      <h2><Icon name="battle" size={20} /> Battle Rooms</h2>
      {available === false ? <p role="status">Battle Rooms aren’t available on this server yet. You can still challenge a friend directly.</p> : <>
        <div className="battle-room-formats" role="group" aria-label="Room format">
          {Object.entries(BATTLE_ROOM_FORMATS).map(([id, entry]) => {
            const count = lobbies.filter(room => !room.joined && room.format === id).length;
            return <button key={id} type="button" className="btn secondary" aria-label={entry.label}
              aria-pressed={format === id} disabled={Boolean(mine && format !== id)}
              onClick={() => setSelected(value => value === id ? null : id)}>
              <span>{entry.label}</span><small>{mine?.format === id ? "Your room" : count ? `${count} open` : `${entry.seats.length} trainers`}</small>
            </button>;
          })}
        </div>
        {!format && <p className="muted small">Open a room or join a friend’s. The battle starts when every seat is filled and ready.</p>}
        {format && <div className="battle-room-list" aria-label={`${BATTLE_ROOM_FORMATS[format].label} rooms`}>
          {!mine && <div className="battle-room-start">
            <p className="muted small">{BATTLE_ROOM_FORMATS[format].detail} · Lv. 50</p>
            <button type="button" className="btn primary battle-room-open" disabled={!canEnter} onClick={() => onOpen(format)}>Open {BATTLE_ROOM_FORMATS[format].label} room</button>
          </div>}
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
            return <section className="battle-room-lobby" aria-label={`${room.host}’s room`} key={room.id}>
              <header>
                <strong>{room.host === player.name ? "Your room" : `${room.host}’s room`}</strong>
                <small role={room.joined ? "status" : undefined}>{room.invited ? "Invited" : isPreview && room.phase === "roster"
                  ? `${submitted}/${room.seats.length} rosters submitted` : `${ready}/${room.seats.length} ${isPreview ? "lineups locked" : "ready"}`}</small>
              </header>
              <ul aria-label="Seats">
                {room.seats.map((seat, index) => <li key={index}>
                  <div><small>{BATTLE_ROOM_FORMATS[room.format].seats[index]}</small><strong>{seat.name || (seat.occupied ? "Taken" : "Open seat")}{seat.name === player.name ? " (you)" : ""}</strong></div>
                  {!room.joined && (isPreview ? seat.joinable : !seat.occupied) ? <button type="button" className="btn secondary" disabled={!canEnter}
                    aria-label={`Join as ${BATTLE_ROOM_FORMATS[room.format].seats[index]}`} onClick={() => onJoin(room, index)}>Join</button>
                    : lockFeedback && seat.ready ? <small className="battle-room-ready room-lock"><Icon name="lock" size={14} />Locked</small>
                    : <small className={seat.ready ? "battle-room-ready" : ""}>{isPreview ? seat.ready ? "Locked" : seat.submitted ? "Roster submitted" : seat.occupied ? "Picking roster" : ""
                      : seat.ready ? "Ready" : seat.occupied ? "Picking team" : ""}</small>}
                  {seat.roster && <RoomRoster roster={seat.roster} label={`${seat.name}’s revealed roster`} />}
                </li>)}
              </ul>
              {room.joined && isPreview && <p className="muted small battle-room-help">{room.phase === "lineup"
                ? lockedHelp || "Choose your private lineup from your revealed roster. Only Pokémon species and forms are shown to other trainers."
                : "Team preview opens after every trainer has submitted a roster."}</p>}
              {room.invited && !room.joined && <div className="battle-room-actions">
                <button type="button" className="btn ghost" disabled={busy} onClick={() => onDecline(room)}>Decline invite</button>
              </div>}
              {room.joined && <div className="battle-room-actions">
                {mineSeat?.ready
                  ? <button type="button" className="btn secondary" disabled={busy} onClick={() => onNotReady(room)}>Unready</button>
                  : <button type="button" className="btn primary" disabled={busy || blocked} onClick={() => onChoose(room)}>{!isPreview ? "Pick team" : room.phase === "lineup" ? "Pick lineup" : mineSeat?.submitted ? "Edit roster" : "Pick preview roster"}</button>}
                <button type="button" className="btn ghost" disabled={busy} onClick={() => room.host === player.name ? onClose(room) : onLeave(room)}>
                  {room.host === player.name ? "Close room" : "Leave room"}
                </button>
              </div>}
            </section>;
          })}
          {!mine && !options.length && <p className="muted small">No friends have an open room in this format.</p>}
        </div>}
      </>}
    </section>
  );
}
