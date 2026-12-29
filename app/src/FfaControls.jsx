// The command panel for a three-way battle: pick a move (and, for a move that hits one trainer, which of the two), a
// replacement, or forfeit. Choices stay hidden until all three trainers have chosen.
import React, { useEffect, useState } from "react";
import { Icon, Sprite } from "./art";
import MoveButton from "./MoveButton";
import SwitchRow from "./SwitchRow";
import { FriendAvatar } from "./Friends";
import { pacingOverridden } from "./game-preferences";

// Gold, Silver and Bronze: shown as a podium with the winner in the middle.
const MEDALS = { 1: "gold", 2: "silver", 3: "bronze" };
const ORDINALS = ["", "1st", "2nd", "3rd"];
const PODIUM_ORDER = [2, 1, 3];

// Moves that hit one opponent and so need to know which (the others hit everyone, or only you).
const AIMED = new Set(["normal", "any", "adjacentFoe", "randomNormal"]);
// Quads (2v2) also has moves for a partner ("adjacentAlly", "adjacentAllyOrSelf"), and ordinary attacks may be aimed at the partner.
const QUADS_AIMED = new Set([...AIMED, "adjacentAlly", "adjacentAllyOrSelf"]);

// Who a move can be aimed at in Quads: the opponents (loc 1, 2), your partner (loc -2) and, for moves that allow it, yourself.
export function quadsTargets(kind, battle) {
  const monOf = (side) => (battle.seats || []).find((s) => s.side === side)?.active || null;
  const out = [];
  if (kind !== "adjacentAlly" && kind !== "adjacentAllyOrSelf") for (const f of battle.foes || []) out.push({ ...f, mon: monOf(f.side), ally: false });
  if (["normal", "any", "adjacentAlly", "adjacentAllyOrSelf"].includes(kind)) for (const a of battle.allies || []) out.push({ ...a, mon: monOf(a.side), ally: true });
  if (kind === "adjacentAllyOrSelf") out.push({ loc: -1, side: battle.side, name: "You", mon: monOf(battle.side), self: true });
  return out;
}

// Time left on the room's turn timer as m:ss (null when there is no timer).
function useCountdown(deadline) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);
  if (!deadline) return null;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

// One bubble per trainer still in the battle: a green check once they have chosen, a pulsing dot while they are still choosing.
export function ReadyBubbles({ battle, avatarOf, deadline }) {
  const left = useCountdown(deadline);
  const seats = (battle.seats || []).filter((s) => !s.out);
  if (battle.ended || seats.length < 2) return null;
  return (
    <div className="ffa-ready" aria-label="Who has chosen">
      <ul className="ffa-ready-list">
        {seats.map((s) => {
          const state = s.ready ? "ready" : s.choosing === false ? "idle" : "waiting";
          return (
            <li key={s.side} className={`ffa-ready-bubble ${state}${s.self ? " is-you" : ""}`}>
              <FriendAvatar name={s.trainer} avatar={avatarOf(s.trainer)} size={28} />
              <span className="ffa-ready-text">
                <b>{s.self ? "You" : s.trainer}</b>
                <small>{state === "ready" ? "✓ Ready" : state === "idle" ? "…" : s.ai ? "Thinking…" : "Choosing…"}</small>
              </span>
            </li>
          );
        })}
      </ul>
      {pacingOverridden() && <p className="ffa-ready-timer muted small">Friend battles use normal text and 1.25× battle speed.</p>}
      {left && <p className="ffa-ready-timer muted small">Turn timer {left}: a trainer who has not chosen then is played by an AI.</p>}
    </div>
  );
}

// What happened last turn, to read again while you choose.
function Recap({ lines }) {
  if (!lines?.length) return null;
  return (
    <details className="ffa-recap">
      <summary>Last turn</summary>
      <ol>{lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </details>
  );
}

export default function FfaControls({ battle, busy, presenting, error, waitingFor, onChoose, onForfeit, onDone, onPlayAgain, resultActions, avatarOf = () => undefined, shortcuts = null, deadline = null }) {
  const request = battle.request;
  const [mode, setMode] = useState("fight"); // "fight" | "team"
  const [pending, setPending] = useState(null); // a move waiting for its target
  const [allyPick, setAllyPick] = useState(null); // an attack aimed at your partner, waiting for a yes
  const quads = battle.format === "quads";
  const key = `${battle.turn}:${JSON.stringify(request?.forceSwitch || null)}`;
  useEffect(() => {
    setMode("fight");
    setPending(null);
    setAllyPick(null);
  }, [key]);
  const disabled = busy || presenting;
  const foes = battle.foes || [];
  const seat = (side) => (battle.seats || []).find((s) => s.side === side);

  if (battle.ended && quads) {
    const seats = battle.seats || [];
    const team = (which) => seats.filter((s) => s.team === which);
    const card = (which, label) => (
      <div className={`quads-team-card ${which}${(which === "mine") === !!battle.won ? " won" : ""}`}>
        <h3>{label}{(which === "mine") === !!battle.won ? " · Winners" : ""}</h3>
        <div className="quads-members">
          {team(which).map((s) => (
            <span key={s.side} className="quads-member">
              <FriendAvatar name={s.trainer} avatar={avatarOf(s.trainer)} size={48} />
              <b>{s.self ? "You" : s.trainer}</b>
            </span>
          ))}
        </div>
      </div>
    );
    return (
      <div className="doubles-controls ffa-controls quads-controls">
        <h2>{battle.won ? "Your team won the battle!" : `${battle.winner || "The other team"} won.`}</h2>
        {battle.capped && <p className="muted small">The battle was called after a long fight: the team with the most HP left wins.</p>}
        <div className="quads-teams" aria-label="Teams">
          {card("mine", "Your team")}
          {card("foe", "Opponents")}
        </div>
        {resultActions || <div className="button-row">
          {onPlayAgain && <button type="button" className="btn secondary" onClick={onPlayAgain}>Battle again</button>}
          <button type="button" className="btn primary" onClick={onDone}>Back to Battles</button>
        </div>}
      </div>
    );
  }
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
              <small>{ORDINALS[p.place]}</small>
              <span className="ffa-podium-step" aria-hidden="true" />
            </li>
          ))}
        </ol>
        {resultActions || <div className="button-row">
          {onPlayAgain && <button type="button" className="btn secondary" onClick={onPlayAgain}>Battle again</button>}
          <button type="button" className="btn primary" onClick={onDone}>Back to Battles</button>
        </div>}
      </div>
    );
  }
  if (battle.eliminated)
    return (
      <div className="doubles-controls ffa-controls waiting-state">
        <span className="live-dot" /> {quads ? `You are out. ${battle.partner || "Your partner"} is fighting on for your team…` : `You are out${battle.outPlace ? `: you placed ${ORDINALS[battle.outPlace]}` : ""}. The other trainers are finishing the battle…`}
        <Recap lines={battle.recap} />
        <div className="button-row">
          <button type="button" className="btn ghost" disabled={busy} onClick={onDone}>Leave</button>
        </div>
      </div>
    );
  if (battle.waiting)
    return (
      <div className="doubles-controls ffa-controls waiting-state">
        <ReadyBubbles battle={battle} avatarOf={avatarOf} deadline={deadline} />
        <p className="ffa-waiting-line"><span className="live-dot" /> Waiting for {(battle.seats || []).filter((x) => !x.out && !x.ready && !x.self && x.choosing !== false).map((x) => x.trainer).join(" and ") || waitingFor || "the other trainers"}…</p>
        {shortcuts}
        <Recap lines={battle.recap} />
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
  } else if (quads && allyPick) {
    title = `Aim ${pending?.move} at your partner's ${allyPick.name}?`;
    body = (
      <div className="doubles-ally-confirm">
        <Sprite species={allyPick.species} form={allyPick.form} gender={allyPick.gender} shiny={allyPick.shiny} size={80} />
        <p>This will hit your partner, not a foe.</p>
        <div className="button-row">
          <button type="button" className="btn primary" disabled={disabled} onClick={() => onChoose(`move ${pending.number} ${allyPick.loc}`)}>Yes, use it</button>
          <button type="button" className="btn secondary" disabled={disabled} onClick={() => setAllyPick(null)}>No</button>
        </div>
      </div>
    );
  } else if (quads && pending) {
    title = `Choose a target for ${pending.move}.`;
    const choices = quadsTargets(pending.target, battle);
    const button = (c) => (
      <button
        key={c.loc}
        type="button"
        className={`btn secondary target-button${c.ally ? " is-ally" : ""}`}
        disabled={disabled}
        aria-label={`${c.mon?.name || "Pokémon"} (${c.self ? "yourself" : c.ally ? "your partner" : c.name})`}
        onClick={() => (c.ally && ["normal", "any"].includes(pending.target) ? setAllyPick({ ...c.mon, loc: c.loc, name: c.mon?.name }) : onChoose(`move ${pending.number} ${c.loc}`))}
      >
        {c.mon && <Sprite species={c.mon.species} form={c.mon.form} gender={c.mon.gender} shiny={c.mon.shiny} size={72} />}
        <b>{c.self ? "Yourself" : c.mon?.name || c.name}</b>
      </button>
    );
    body = (
      <div className="doubles-targets">
        <div className="doubles-target-row">{choices.filter((c) => !c.ally && !c.self).map(button)}</div>
        {choices.some((c) => c.ally || c.self) && <div className="doubles-target-row">{choices.filter((c) => c.ally || c.self).map(button)}</div>}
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
              if (quads) {
                if (!QUADS_AIMED.has(m.target)) return onChoose(`move ${i + 1}`);
                const options = quadsTargets(m.target, battle);
                if (options.length === 0 || m.target === "randomNormal") return onChoose(`move ${i + 1}`);
                // Only one possible target: no need to ask (an attack that could hit the partner always asks).
                if (options.length === 1 && !(options[0].ally && ["normal", "any"].includes(m.target))) return onChoose(`move ${i + 1} ${options[0].loc}`);
                return setPending({ number: i + 1, move: m.move, target: m.target });
              }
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
    <div className={`doubles-controls ffa-controls${quads ? " quads-controls" : ""}`}>
      {error && <p className="battle-action-error" role="alert">{error}</p>}
      <ReadyBubbles battle={battle} avatarOf={avatarOf} deadline={deadline} />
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
      <Recap lines={battle.recap} />
    </div>
  );
}
