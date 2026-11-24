import { FRIEND_BATTLE_LEVEL } from "../shared/friend-battle.js";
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
            {[["singles", "Singles"], ["doubles", "Doubles"]].map(([id, label]) => (
              <button key={id} type="button" className={style === id ? "active" : ""} aria-pressed={style === id} onClick={() => setStyle(id)}>{label}</button>
            ))}
          </div>
          <p className="small muted">
            {style === "doubles"
              ? `Your first four Pokémon face a rival team, two at a time on each side. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`
              : `Your first three Pokémon face a rival team. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`}
          </p>
          <div className="button-row">
            <button className="btn secondary" onClick={() => setRival(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                blocked
                  ? onBlocked?.()
                  : onChallenge({ rival: rival.id, rental: false, style })
              }
            >
              Start simulated battle
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
