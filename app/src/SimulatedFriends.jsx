import { FRIEND_BATTLE_LEVEL, FFA_TEAM_SIZE, FRIEND_TEAM_SIZE, QUADS_TEAM_SIZE, friendPool } from "../shared/friend-battle.js";
import { friendItemProblem } from "../shared/friend-item-clause.js";
import { TEST_TRAINER } from "../shared/friend-activity.js";
import React, { useState } from "react";
import { Sprite, Icon } from "./art";
export default function SimulatedFriends({
  busy,
  player,
  blocked,
  onBlocked,
  onChallenge,
  onTrade,
}) {
  const [rival, setRival] = useState(null);
  const [style, setStyle] = useState("singles");
  // Three-way battles: the two rivals who play against you (trainer AIs).
  const [ffaRivals, setFfaRivals] = useState(["maya", "ethan"]);
  // Quads: one simulated rival is your partner, the other two are the opposing team.
  const [quadsPartner, setQuadsPartner] = useState("test");
  const itemProblem = player ? friendItemProblem(friendPool(player,"party").slice(0,FRIEND_TEAM_SIZE[style].min).map(mon=>mon.heldItem)) : null;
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
            {[["singles", "Singles"], ["doubles", "Doubles"], ["ffa", "Triples"], ["quads", "Quads"]].map(([id, label]) => (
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
          {style === "quads" && (
            <div className="ffa-opponents" role="group" aria-label="Your partner">
              <p className="small muted">Pick your partner. The other two rivals are the opposing team. All are played by trainer AIs.</p>
              <div className="segmented battle-style">
                {friends.map((f) => (
                  <button key={f.id} type="button" className={quadsPartner === f.id ? "active" : ""} aria-pressed={quadsPartner === f.id} onClick={() => setQuadsPartner(f.id)}>
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="small muted">
            {style === "quads"
              ? `Two teams of two. Each trainer plays one Pokémon at a time, ${QUADS_TEAM_SIZE} Pokémon each, all at Lv. ${FRIEND_BATTLE_LEVEL}. You pick for yours; your partner's fights beside it. A trainer with no Pokémon left is out and their partner fights on.`
              : style === "ffa"
              ? `Three trainers, ${FFA_TEAM_SIZE} Pokémon each, one on the field at a time, all at Lv. ${FRIEND_BATTLE_LEVEL}. Everyone picks in secret, then the turn plays out. Last trainer standing wins.`
              : style === "doubles"
              ? `Your first ${FRIEND_TEAM_SIZE.doubles.min} Pokémon face a rival team, two at a time on each side. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`
              : `Your first ${FRIEND_TEAM_SIZE.singles.min} Pokémon face a rival team. Both teams battle at Lv. ${FRIEND_BATTLE_LEVEL}.`}
          </p>
          {itemProblem && <p className="small" role="status">{itemProblem} Change held items in your party.</p>}
          <div className="button-row">
            <button className="btn secondary" onClick={() => setRival(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={busy || !!itemProblem || (style === "ffa" && ffaRivals.length !== 2) || (style === "quads" && friends.length < 3)}
              onClick={() =>
                blocked
                  ? onBlocked?.()
                  : onChallenge({ rival: rival.id, rental: false, style, ...(style === "ffa" ? { rivals: ffaRivals } : style === "quads" ? { partner: quadsPartner, rivals: friends.map((f) => f.id).filter((id) => id !== quadsPartner).slice(0, 2) } : {}) })
              }
            >
              {style === "quads" ? "Start Quads battle" : style === "ffa" ? "Start triples battle" : "Start simulated battle"}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
