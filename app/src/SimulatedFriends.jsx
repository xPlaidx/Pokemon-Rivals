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
  const [rival, setRival] = useState(null),
    [rental, setRental] = useState(false);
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
          <div className="mode-options">
            <button
              className={!rental ? "selected" : ""}
              aria-pressed={!rental}
              onClick={() => setRental(false)}
            >
              <Icon name="collection" />
              <span>
                <strong>Owned party</strong>
                <small>First three Pokémon at their current levels.</small>
              </span>
            </button>
            <button
              className={rental ? "selected" : ""}
              aria-pressed={rental}
              onClick={() => setRental(true)}
            >
              <Icon name="shield" />
              <span>
                <strong>Rental battle</strong>
                <small>Both trainers use level 50 starter teams.</small>
              </span>
            </button>
          </div>
          <p className="small muted">
            {rental
              ? `${rival.name} accepts equal-level rentals.`
              : "Your rival will bring a team at a similar level."}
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
                  : onChallenge({ rival: rival.id, rental })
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
