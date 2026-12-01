// The command panel for a three-way battle: pick a move (and, for a move that hits one trainer, which of the two), a
// replacement, or forfeit. Choices stay hidden until all three trainers have chosen.
import React, { useEffect, useState } from "react";
import { Icon, Sprite } from "./art";
import MoveButton from "./MoveButton";
import SwitchRow from "./SwitchRow";
import { FriendAvatar } from "./Friends";

// Gold, Silver and Bronze: shown as a podium with the winner in the middle.
const MEDALS = { 1: "gold", 2: "silver", 3: "bronze" };
const ORDINALS = ["", "1st", "2nd", "3rd"];
const PODIUM_ORDER = [2, 1, 3];

// Moves that hit one opponent and so need to know which (the others hit everyone, or only you).
const AIMED = new Set(["normal", "any", "adjacentFoe", "randomNormal"]);

export default function FfaControls({ battle, busy, presenting, error, waitingFor, onChoose, onForfeit, onDone, onPlayAgain, avatarOf = () => undefined, shortcuts = null }) {
  const request = battle.request;
  const [mode, setMode] = useState("fight"); // "fight" | "team"
  const [pending, setPending] = useState(null); // a move waiting for its target
  const key = `${battle.turn}:${JSON.stringify(request?.forceSwitch || null)}`;
  useEffect(() => {
    setMode("fight");
    setPending(null);
  }, [key]);
  const disabled = busy || presenting;
  const foes = battle.foes || [];
  const seat = (side) => (battle.seats || []).find((s) => s.side === side);

  if (battle.ended) {
    const mine = (battle.placements || []).find((p) => p.side === battle.side);
    const ordinal = ["", "1st", "2nd", "3rd"][mine?.place || 0];
    return (
      <div className="doubles-controls ffa-controls">
        <h2>{mine?.place === 1 ? "You won the battle!" : `${battle.winner || "Nobody"} won. You placed ${ordinal}.`}</h2>
        <ol className="ffa-podium" aria-label="Final standings">
          {PODIUM_ORDER.map((place) => (battle.placements || []).filter((p) => p.place === place)).flat().map((p) => (
            <li key={p.side} className={`ffa-podium-slot ${MEDALS[p.place]}${p.side === battle.side ? " is-you" : ""}`}>
              <span className="ffa-podium-medal" aria-hidden="true">{p.place}</span>
              <FriendAvatar name={p.name} avatar={avatarOf(p.name)} size={p.place === 1 ? 64 : 52} />
              <b className="ffa-podium-name">{p.name}</b>
              <small>{ORDINALS[p.place]}{p.side === battle.side ? " · You" : ""}</small>
              <span className="ffa-podium-step" aria-hidden="true" />
            </li>
          ))}
        </ol>
        <div className="button-row">
          {onPlayAgain && <button type="button" className="btn secondary" onClick={onPlayAgain}>Battle again</button>}
          <button type="button" className="btn primary" onClick={onDone}>Back to Battles</button>
        </div>
      </div>
    );
  }
  if (battle.eliminated)
    return (
      <div className="doubles-controls ffa-controls waiting-state">
        <span className="live-dot" /> You are out. The other trainers are finishing the battle…
        <div className="button-row">
          <button type="button" className="btn ghost" disabled={busy} onClick={onDone}>Leave</button>
        </div>
      </div>
    );
  if (battle.waiting)
    return (
      <div className="doubles-controls ffa-controls waiting-state">
        <span className="live-dot" /> Waiting for {waitingFor || "the other trainers"}…
      </div>
    );
  if (!request) return <div className="doubles-controls ffa-controls">Getting ready…</div>;
  const forced = !!request.forceSwitch;
  let body, title;
  if (forced || mode === "team") {
    title = forced ? "Choose your next partner." : "Switch to…";
    body = (
      <div className="move-grid battle-switch-list">
        {(request.side?.pokemon || []).map((c, i) => (
          <SwitchRow key={`${c.ident}-${i}`} c={c} mate={battle.party?.[i]} disabled={disabled} onClick={() => onChoose(`switch ${i + 1}`)} />
        ))}
      </div>
    );
  } else if (pending) {
    title = `Aim ${pending.move} at…`;
    body = (
      <div className="doubles-targets">
        <div className="doubles-target-row">
          {foes.map((f) => {
            const s = seat(f.side);
            const mon = s?.active;
            return (
              <button key={f.side} type="button" className="btn secondary target-button" disabled={disabled} aria-label={`${mon?.name || "Pokémon"} (${f.name})`} onClick={() => onChoose(`move ${pending.number} ${f.loc}`)}>
                {mon && <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={72} />}
                <b>{mon?.name || f.name}</b>
              </button>
            );
          })}
        </div>
      </div>
    );
  } else {
    title = `What will ${battle.seats?.find((s) => s.self)?.active?.name || "your Pokémon"} do?`;
    const moves = request.active?.[0]?.moves || [];
    body = (
      <div className="move-grid">
        {moves.map((m, i) => (
          <MoveButton
            key={m.id || i}
            move={m}
            disabled={disabled}
            unavailable={m.disabled || m.pp === 0}
            onUse={() => {
              if (!AIMED.has(m.target) || foes.length === 0) return onChoose(`move ${i + 1}`);
              // Only one opponent left to hit: no need to ask.
              if (foes.length === 1) return onChoose(`move ${i + 1} ${foes[0].loc}`);
              setPending({ number: i + 1, move: m.move });
            }}
          />
        ))}
      </div>
    );
  }
  const tabs = [["fight", "Fight", "battle"], ["team", "Pokémon", "collection"], ["run", "Forfeit", "arrow"]];
  return (
    <div className="doubles-controls ffa-controls">
      {error && <p className="battle-action-error" role="alert">{error}</p>}
      {!forced && (
        <div className={`battle-command-row${shortcuts ? "" : " no-quick"}`}>
          <div className="battle-tabs ffa-tabs">
            {tabs.map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                className={mode === id ? "active" : ""}
                disabled={disabled}
                onClick={() => {
                  if (id === "run") return onForfeit();
                  setPending(null);
                  setMode(id);
                }}
              >
                <Icon name={icon} size={18} />
                {label}
              </button>
            ))}
          </div>
          {shortcuts}
        </div>
      )}
      {title && <h2>{title}</h2>}
      {body}
      {pending && (
        <div className="button-row">
          <button type="button" className="btn ghost" disabled={disabled} onClick={() => setPending(null)}>Back</button>
        </div>
      )}
      {forced && (
        <div className="button-row">
          <button type="button" className="btn ghost danger" disabled={busy} onClick={onForfeit}>Forfeit</button>
        </div>
      )}
    </div>
  );
}
