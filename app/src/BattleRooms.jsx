import React, { useState } from "react";
import { Icon } from "./art";
import { BATTLE_ROOM_FORMATS } from "../shared/battle-rooms.js";
import "./battle-rooms.css";

export default function BattleRooms({ player, lobbies, available, busy, blocked, onOpen, onJoin, onChoose, onNotReady, onLeave, onClose }) {
  const mine = lobbies.find(room => room.joined);
  const [selected, setSelected] = useState(null);
  const format = mine?.format || selected;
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
            return <section className="battle-room-lobby" aria-label={`${room.host}’s room`} key={room.id}>
              <header>
                <strong>{room.host === player.name ? "Your room" : `${room.host}’s room`}</strong>
                <small role={room.joined ? "status" : undefined}>{ready}/{room.seats.length} ready</small>
              </header>
              <ul aria-label="Seats">
                {room.seats.map((seat, index) => <li key={index}>
                  <div><small>{BATTLE_ROOM_FORMATS[room.format].seats[index]}</small><strong>{seat.name || (seat.occupied ? "Taken" : "Open seat")}{seat.name === player.name ? " (you)" : ""}</strong></div>
                  {!room.joined && !seat.occupied ? <button type="button" className="btn secondary" disabled={!canEnter}
                    aria-label={`Join as ${BATTLE_ROOM_FORMATS[room.format].seats[index]}`} onClick={() => onJoin(room, index)}>Join</button>
                    : <small className={seat.ready ? "battle-room-ready" : ""}>{seat.ready ? "Ready" : seat.occupied ? "Picking team" : ""}</small>}
                </li>)}
              </ul>
              {room.joined && <div className="battle-room-actions">
                {mineSeat?.ready
                  ? <button type="button" className="btn secondary" disabled={busy} onClick={() => onNotReady(room)}>Unready</button>
                  : <button type="button" className="btn primary" disabled={busy || blocked} onClick={() => onChoose(room)}>Pick team</button>}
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
