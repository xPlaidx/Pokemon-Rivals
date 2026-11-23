// The command panel for a double battle: pick an action for each of your two Pokémon in turn, then send both at once.
import React, { useEffect, useMemo, useState } from "react";
import { ITEMS, battleUsable } from "../shared/items.js";

// Moves aimed at one chosen Pokémon. "normal" and "any" may hit a foe or an ally; the others are narrower.
const AIMED = new Set(["normal", "any", "adjacentFoe", "adjacentAlly", "adjacentAllyOrSelf"]);
const nameOf = (mon) => mon?.name || mon?.species || "Pokémon";
const isFainted = (c) => /\bfnt\b/.test(String(c?.condition || ""));

// Who a move can be aimed at: foes are 1 and 2, allies -1 and -2 (the user's own slot only for ally-or-self moves).
export function targetChoices(kind, slot, foes, mine) {
  const out = [];
  if (kind !== "adjacentAlly") foes.forEach((m, i) => m && !m.fainted && out.push({ target: i + 1, label: `${nameOf(m)} (foe)` }));
  if (["normal", "any", "adjacentAlly", "adjacentAllyOrSelf"].includes(kind))
    mine.forEach((m, i) => {
      if (!m || m.fainted) return;
      if (i === slot && kind !== "adjacentAllyOrSelf") return;
      out.push({ target: -(i + 1), label: `${nameOf(m)} (${i === slot ? "itself" : "ally"})` });
    });
  return out;
}

export default function DoublesControls({ battle, busy, presenting, error, waitingFor, onChoose, onForfeit, onDone, items = {} }) {
  const request = battle.request;
  const mine = battle.selfActive || [];
  const foes = battle.opponentActive || [];
  const bench = useMemo(
    () => (request?.side?.pokemon || []).map((c, index) => ({ ...c, index: index + 1 })).filter((c) => !c.active && !isFainted(c)),
    [request],
  );
  const [picks, setPicks] = useState([]); // the actions chosen so far, one per slot that needs a decision
  const [pending, setPending] = useState(null); // a move waiting for its target
  const [mode, setMode] = useState("moves"); // "moves" | "switch" | "bag" | "bagtarget"
  const [bagItem, setBagItem] = useState(null);
  const key = `${battle.turn}:${JSON.stringify(request?.forceSwitch || null)}`;
  useEffect(() => {
    setPicks([]);
    setPending(null);
    setMode("moves");
    setBagItem(null);
  }, [key]);

  if (battle.ended) {
    const won = battle.winner && battle.winner === battle.self?.trainer;
    return (
      <div className="doubles-controls">
        <h2>{battle.winner ? (won ? "You won the battle!" : `${battle.winner} won the battle.`) : "The battle ended."}</h2>
        <button type="button" className="btn primary" onClick={onDone}>Back to Friends</button>
      </div>
    );
  }
  if (battle.waiting)
    return (
      <div className="doubles-controls waiting-state">
        <span className="live-dot" /> Waiting for {waitingFor || "your friend"}…
      </div>
    );
  if (!request) return <div className="doubles-controls">Getting ready…</div>;

  const forced = Array.isArray(request.forceSwitch) ? request.forceSwitch : null;
  const slots = forced ? forced.length : request.active?.length || 2;
  const fainted = (i) => isFainted(request.side?.pokemon?.[i]);
  // A slot needs no decision when its Pokémon fainted with nothing to replace it (or no replacement is asked for).
  const autoPass = (i) => (forced ? !forced[i] : fainted(i) || !request.active?.[i]);
  const deciding = Array.from({ length: slots }, (_, i) => i).filter((i) => !autoPass(i));
  const slot = deciding[picks.length];
  const usedSwitches = new Set(picks.filter((p) => p.startsWith("switch ")).map((p) => p.slice(7)));
  const submit = (list) => onChoose(Array.from({ length: slots }, (_, i) => (autoPass(i) ? "pass" : list[deciding.indexOf(i)])).join(", "));
  const advance = (action) => {
    const next = [...picks, action];
    if (next.length >= deciding.length) submit(next);
    else {
      setPicks(next);
      setPending(null);
      setMode("moves");
      setBagItem(null);
    }
  };
  if (slot === undefined) {
    // Nothing to decide at all (every slot passes): send it on.
    return (
      <div className="doubles-controls">
        <button type="button" className="btn primary" disabled={busy || presenting} onClick={() => submit([])}>Continue</button>
      </div>
    );
  }
  const back = () => {
    if (pending) return setPending(null);
    if (mode === "bagtarget") return setMode("bag");
    if (mode === "bag" || mode === "switch") return setMode("moves");
    setPicks((p) => p.slice(0, -1));
  };
  const who = mine[slot];
  const disabled = busy || presenting;

  let body, title;
  if (forced || mode === "switch") {
    const choices = bench.filter((c) => !usedSwitches.has(String(c.index)));
    title = forced ? `Choose a partner to send out for ${nameOf(who)}.` : `Switch ${nameOf(who)} for…`;
    body = (
      <div className="move-grid battle-switch-list">
        {choices.length === 0 && <p className="muted">No Pokémon left to send out.</p>}
        {choices.map((c) => (
          <button key={c.ident} type="button" className="btn secondary switch-row" disabled={disabled} onClick={() => advance(`switch ${c.index}`)}>
            <span>{c.details?.split(",")[0] || c.ident}</span>
            <small>{String(c.condition).split(" ")[0]}</small>
          </button>
        ))}
        {forced && choices.length === 0 && (
          <button type="button" className="btn secondary" disabled={disabled} onClick={() => advance("pass")}>Continue</button>
        )}
      </div>
    );
  } else if (mode === "bag") {
    title = `Use which item with ${nameOf(who)}'s turn?`;
    const usable = Object.keys(items).filter((id) => items[id] > 0 && battleUsable(id));
    body = (
      <div className="move-grid battle-switch-list">
        {usable.length === 0 && <p className="muted">You have no items you can use in battle.</p>}
        {usable.map((id) => (
          <button key={id} type="button" className="btn secondary" disabled={disabled} onClick={() => { setBagItem(id); setMode("bagtarget"); }}>
            <span>{ITEMS[id]?.name || id}</span>
            <small>×{items[id]}</small>
          </button>
        ))}
      </div>
    );
  } else if (mode === "bagtarget") {
    title = `Use ${ITEMS[bagItem]?.name || "the item"} on…`;
    body = (
      <div className="move-grid battle-switch-list">
        {(request.side?.pokemon || []).map((c, i) => {
          const id = battle.party?.[i]?.id;
          return (
            <button key={c.ident} type="button" className="btn secondary switch-row" disabled={disabled || isFainted(c) || !id} onClick={() => advance(`item ${bagItem} ${id}`)}>
              <span>{c.details?.split(",")[0] || c.ident}</span>
              <small>{String(c.condition).split(" ")[0]}</small>
            </button>
          );
        })}
      </div>
    );
  } else if (pending) {
    title = `Choose a target for ${nameOf(who)}.`;
    body = (
      <div className="move-grid doubles-targets">
        {targetChoices(pending.target, slot, foes, mine).map(({ target, label }) => (
          <button key={target} type="button" className="btn secondary" disabled={disabled} onClick={() => advance(`move ${pending.number} ${target}`)}>
            {label}
          </button>
        ))}
      </div>
    );
  } else {
    title = `What will ${nameOf(who)} do?`;
    const moves = request.active?.[slot]?.moves || [];
    body = (
      <div className="move-grid doubles-moves">
        {moves.map((m, i) => (
          <button
            key={m.id || i}
            type="button"
            className="btn secondary move-button"
            disabled={disabled || m.disabled || m.pp === 0}
            onClick={() => {
              if (!AIMED.has(m.target)) return advance(`move ${i + 1}`);
              const options = targetChoices(m.target, slot, foes, mine);
              // Only one possible target: no need to ask.
              if (options.length === 1) return advance(`move ${i + 1} ${options[0].target}`);
              setPending({ number: i + 1, move: m.move, target: m.target });
            }}
          >
            <span>{m.move}</span>
            <small>{m.pp}/{m.maxpp}</small>
          </button>
        ))}
        <button type="button" className="btn secondary" disabled={disabled || bench.length === usedSwitches.size} onClick={() => setMode("switch")}>
          Switch
        </button>
        <button type="button" className="btn secondary" disabled={disabled} onClick={() => setMode("bag")}>
          Bag
        </button>
      </div>
    );
  }
  return (
    <div className="doubles-controls">
      <h2>{title}</h2>
      {error && <p className="battle-action-error" role="alert">{error}</p>}
      {body}
      <div className="button-row">
        {(picks.length > 0 || pending || mode !== "moves") && !forced && (
          <button type="button" className="btn ghost" disabled={disabled} onClick={back}>Back</button>
        )}
        <button type="button" className="btn ghost danger" disabled={busy} onClick={onForfeit}>Forfeit</button>
      </div>
    </div>
  );
}
