import { FRIEND_BATTLE_LEVEL, FFA_TEAM_SIZE, FRIEND_TEAM_SIZE } from "../shared/friend-battle.js";
import { TEST_TRAINER } from "../shared/friend-activity.js";
import React, { useState } from "react";
import { Sprite, Icon } from "./art";
export default function SimulatedFriends({
  busy,
  blocked,
  onBlocked,
  onChallenge,
  onTrade,
}) {
  const [rival, setRival] = useState(null);
  const [style, setStyle] = useState("singles");
  // Three-way battles: the two rivals who play against you (trainer AIs).
  const [ffaRivals, setFfaRivals] = useState(["maya", "ethan"]);
  const friends = [
    {
      id: "test",
      name: TEST_TRAINER,
      partner: "Pikachu",
      status: "Ready to battle or trade",
    },
    {
      id: "maya",
      name: "Maya",
      partner: "Squirtle",
      status: "Ready to battle",
    },
    { id: "ethan", name: "Ethan", partner: "Charmander", status: "Online" },
  ];
  return (
    <section className="simulated-friends">
      <div className="panel-heading">
        <h2>Your rivals</h2>
        <span className="status-chip">Simulated</span>
      </div>
      <p className="muted">Local test rivals for offline battles and trades.</p>
      {friends.map((f) => (
        <section className="panel simulated-friend" key={f.id}>
          <Sprite species={f.partner} size={56} />
          <div>
            <strong>{f.name}</strong>
            <small>
              <span className="live-dot" />
              {f.status}
            </small>
          </div>
          <div className="simulated-friend-actions">
            {f.id === "test" && (
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => (blocked ? onBlocked?.() : onTrade())}
              >
                Trade
              </button>
            )}
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => setRival(f)}
            >
              Battle
            </button>
          </div>
        </section>
      ))}
      {rival && (
        <section className="panel simulated-invite">
          <h2>Battle {rival.name}</h2>
          <div className="segmented battle-style" role="group" aria-label="Battle style">
            {[["singles", "Singles"], ["doubles", "Doubles"], ["ffa", "Triples"]].map(([id, label]) => (
              <button key={id} type="button" className={style === id ? "active" : ""} aria-pressed={style === id} onClick={() => setStyle(id)}>{label}</button>
            ))}
          </div>
          {style === "ffa" && (
            <div className="ffa-opponents" role="group" aria-label="Opponents">
              <p className="small muted">Pick the two rivals you battle. They are played by trainer AIs.</p>
              <div className="segmented battle-style">
                {friends.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={ffaRivals.includes(f.id) ? "active" : ""}
                    aria-pressed={ffaRivals.includes(f.id)}
                    onClick={() => setFfaRivals((cur) => (cur.includes(f.id) ? cur.filter((x) => x !== f.id) : [...cur, f.id].slice(-2)))}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="small muted">
            {style === "ffa"
              ? `Three trainers, ${FFA_TEAM_SIZE} Pokémon each, one on the field at a time, all at Lv. ${FRIEND_BATTLE_LEVEL}. Everyone picks in secret, then the turn plays out. Last trainer standing wins.`
              : style === "doubles"
              ? `Your first ${FRIEND_TEAM_SIZE.doubles.min} Pokémon face a rival team, two at a time on each side. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`
              : `Your first ${FRIEND_TEAM_SIZE.singles.min} Pokémon face a rival team. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`}
          </p>
          <div className="button-row">
            <button className="btn secondary" onClick={() => setRival(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={busy || (style === "ffa" && ffaRivals.length !== 2)}
              onClick={() =>
                blocked
                  ? onBlocked?.()
                  : onChallenge({ rival: rival.id, rental: false, style, ...(style === "ffa" ? { rivals: ffaRivals } : {}) })
              }
            >
              {style === "ffa" ? "Start triples battle" : "Start simulated battle"}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
