// The command panel for a double battle: pick an action for each of your two Pokémon in turn, then send both at once.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BATTLE_RESTORE } from "../shared/items.js";
import BattleBag from "./BattleBag";
import BattleItemTargets from "./BattleItemTargets";
import { Icon, Sprite } from "./art";
import MoveButton from "./MoveButton";
import SwitchRow from "./SwitchRow";
import { speciesLabel } from "../shared/game-data.js";

// Moves aimed at one chosen Pokémon. "normal" and "any" may hit a foe or an ally; the others are narrower.
const AIMED = new Set(["normal", "any", "adjacentFoe", "adjacentAlly", "adjacentAllyOrSelf"]);
const nameOf = (mon) => mon?.name || mon?.species || "Pokémon";
const isFainted = (c) => /\bfnt\b/.test(String(c?.condition || ""));

// Who a move can be aimed at: foes are 1 and 2, allies -1 and -2 (the user's own slot only for ally-or-self moves). Each choice
// carries the Pokémon's name (its nickname when it has one) and its sprite details.
export function targetChoices(kind, slot, foes, mine) {
  const out = [];
  const pick = (m, target, ally) => out.push({ target, ally, species: m.species, shiny: m.shiny, form: m.form, gender: m.gender, label: m.name || speciesLabel(m.species) });
  if (kind !== "adjacentAlly") foes.forEach((m, i) => m && !m.fainted && pick(m, i + 1, false));
  if (["normal", "any", "adjacentAlly", "adjacentAllyOrSelf"].includes(kind))
    mine.forEach((m, i) => {
      if (!m || m.fainted) return;
      if (i === slot && kind !== "adjacentAllyOrSelf") return;
      pick(m, -(i + 1), true);
    });
  return out;
}

export default function DoublesControls({ battle, busy, presenting, error, waitingFor, onChoose, onForfeit, onDone, player = {}, shortcuts = null, frontierCanPause = false }) {
  const request = battle.request;
  const competitive = !!(battle.tower || battle.tournament);
  const mine = battle.selfActive || [];
  const foes = battle.opponentActive || [];
  const [picks, setPicks] = useState([]); // the actions chosen so far, one per slot that needs a decision
  const [pending, setPending] = useState(null); // a move waiting for its target
  const [ally, setAlly] = useState(null); // a target on your own side waiting for a yes
  const [mode, setMode] = useState("fight"); // "fight" | "team" | "bag" | "bagtarget"
  const [bagItem, setBagItem] = useState(null);
  // A forced replacement can be selected while the other trainer is
  // choosing, and two taps may land before React re-renders. Use a draft
  // per authoritative request, independent of a stale event closure.
  const forced = Array.isArray(request?.forceSwitch) ? request.forceSwitch : null;
  const rosterKey = forced ? JSON.stringify((request?.side?.pokemon || []).map(c => [c.ident, !!c.active, isFainted(c)])) : "";
  const key = `${battle.turn}:${JSON.stringify(forced)}:${rosterKey}`;
  const replacements = useRef({ key: null, picks: [], submitting: false });
  if (replacements.current.key !== key)
    replacements.current = { key, picks: [], submitting: false };
  useEffect(() => {
    setPicks([]);
    setPending(null);
    setAlly(null);
    setMode("fight");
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
        {shortcuts}
      </div>
    );
  if (!request) return <div className="doubles-controls">Getting ready…</div>;

  const draft = forced ? replacements.current : null;
  const selected = draft ? draft.picks : picks;
  const slots = forced ? forced.length : request.active?.length || 2;
  const fainted = (i) => isFainted(request.side?.pokemon?.[i]);
  // A slot needs no decision when its Pokémon fainted with nothing to replace it (or no replacement is asked for).
  const autoPass = (i) => (forced ? !forced[i] : fainted(i) || !request.active?.[i]);
  const deciding = Array.from({ length: slots }, (_, i) => i).filter((i) => !autoPass(i));
  const slot = deciding[selected.length];
  const usedSwitches = new Set(selected.filter((p) => p.startsWith("switch ")).map((p) => p.slice(7)));
  const bench = (request.side?.pokemon || []).filter((c, i) => !c.active && !isFainted(c) && !usedSwitches.has(String(i + 1)));
  const submit = (list) => onChoose(Array.from({ length: slots }, (_, i) => (autoPass(i) ? "pass" : list[deciding.indexOf(i)])).join(", "));
  const advance = (action) => {
    if (forced) {
      const live = replacements.current;
      if (live.key !== key || live.submitting || busy || presenting || live.picks.length >= deciding.length) return;
      const used = new Set(live.picks.filter(p => p.startsWith("switch ")).map(p => Number(p.slice(7))));
      const candidates = (request.side?.pokemon || []).map((c,i) => ({c,slot:i+1})).filter(({c,slot}) => c && !c.active && !isFainted(c) && !used.has(slot));
      if (action === "pass" ? candidates.length !== 0 : !candidates.some(({slot}) => action === `switch ${slot}`)) return;
      const next = [...live.picks, action];
      live.picks = next;
      setPicks(next);
      if (next.length >= deciding.length) {
        // Lock both slots atomically, including a duplicate/third rapid tap.
        live.submitting = true;
        const release = () => {
          if (replacements.current !== live) return;
          // A same-request rejection may be retried; never auto-replay.
          live.submitting = false;
          live.picks = next.slice(0, -1);
          setPicks(live.picks);
        };
        Promise.resolve(submit(next)).then(release, release);
      }
      return;
    }
    const next = [...picks, action];
    if (next.length >= deciding.length) submit(next);
    else {
      setPicks(next);
      setPending(null);
      setAlly(null);
      setMode("fight");
      setBagItem(null);
    }
  };
  if (draft?.submitting) return (
    <div className="doubles-controls waiting-state">
      <span className="live-dot" /> Sending replacements…
    </div>
  );
  if (slot === undefined) {
    // Nothing to decide at all (every slot passes): send it on.
    return (
      <div className="doubles-controls">
        <button type="button" className="btn primary" disabled={busy || presenting} onClick={() => submit([])}>Continue</button>
      </div>
    );
  }
  const back = () => {
    if (ally) return setAlly(null);
    if (pending) return setPending(null);
    if (mode === "bagtarget") return setMode("bag");
    if (mode === "bag" || mode === "team") return setMode("fight");
    setPicks((p) => p.slice(0, -1));
  };
  const who = mine[slot];
  const disabled = busy || presenting;

  let body, title;
  if (forced || mode === "team") {
    title = forced ? "Choose your next partner." : `Switch ${nameOf(who)} for…`;
    body = (
      <>
        {forced && <p className="doubles-slot-note">Send out a partner for {nameOf(who)}.</p>}
        <div className="move-grid battle-switch-list">
          {(request.side?.pokemon || []).map((c, i) => (
            <SwitchRow key={`${c.ident}-${i}`} c={c} mate={battle.party?.[i]} disabled={disabled || usedSwitches.has(String(i + 1))} onClick={() => advance(`switch ${i + 1}`)} />
          ))}
          {forced && bench.length === 0 && (
            <button type="button" className="btn secondary" disabled={disabled} onClick={() => advance("pass")}>Continue</button>
          )}
        </div>
      </>
    );
  } else if (mode === "bag") {
    title = null;
    body = <BattleBag player={player} queued={picks} disabled={disabled}
      onItem={(id) => { setBagItem(id); setMode("bagtarget"); }} />;
  } else if (mode === "bagtarget") {
    title = null;
    body = (
      <BattleItemTargets
        key={bagItem}
        item={bagItem}
        party={battle.party || []}
        activeCount={slots}
        taken={new Set(picks.map((p) => p.split(" ")).filter((p) => p[0] === "item" && BATTLE_RESTORE[p[1]]?.revive).map((p) => p[2]))}
        disabled={disabled}
        onBack={() => setMode("bag")}
        onPick={(id, move) => advance(`item ${bagItem} ${id}${move ? ` ${move}` : ""}`)}
      />
    );
  } else if (ally) {
    title = `Aim ${pending?.move} at your own ${ally.label}?`;
    body = (
      <div className="doubles-ally-confirm">
        <Sprite species={ally.species} form={ally.form} gender={ally.gender} shiny={ally.shiny} size={80} />
        <p>This will hit your ally, not a foe.</p>
        <div className="button-row">
          <button type="button" className="btn primary" disabled={disabled} onClick={() => advance(`move ${pending.number} ${ally.target}`)}>Yes, use it</button>
          <button type="button" className="btn secondary" disabled={disabled} onClick={() => setAlly(null)}>No</button>
        </div>
      </div>
    );
  } else if (pending) {
    title = `Choose a target for ${pending.move}.`;
    const choices = targetChoices(pending.target, slot, foes, mine);
    const foeChoices = choices.filter((c) => !c.ally),
      allyChoices = choices.filter((c) => c.ally);
    const button = (c) => (
      <button
        key={c.target}
        style={{ gridColumn: Math.abs(c.target) }}
        type="button"
        className={`btn secondary target-button${c.ally ? " is-ally" : ""}`}
        disabled={disabled}
        aria-label={c.label}
        onClick={() => {
          // Hitting your own side with an ordinary attack needs a yes; moves made for allies do not.
          if (c.ally && ["normal", "any"].includes(pending.target)) setAlly(c);
          else advance(`move ${pending.number} ${c.target}`);
        }}
      >
        <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={72} />
        <span>{c.label}</span>
      </button>
    );
    body = (
      <div className="doubles-targets">
        {foeChoices.length > 0 && <div className="doubles-target-row">{foeChoices.map(button)}</div>}
        {allyChoices.length > 0 && <div className="doubles-target-row">{allyChoices.map(button)}</div>}
      </div>
    );
  } else {
    title = `What will ${nameOf(who)} do?`;
    const moves = request.active?.[slot]?.moves || [];
    body = (
      <div className="move-grid">
        {moves.map((m, i) => (
          <MoveButton
            key={m.id || i}
            move={m}
            disabled={disabled}
            unavailable={m.disabled || m.pp === 0}
            onUse={() => {
              if (!AIMED.has(m.target)) return advance(`move ${i + 1}`);
              const options = targetChoices(m.target, slot, foes, mine);
              // Only one possible target: no need to ask.
              if (options.length === 1 && !(options[0].ally && ["normal", "any"].includes(m.target))) return advance(`move ${i + 1} ${options[0].target}`);
              setPending({ number: i + 1, move: m.move, target: m.target });
            }}
          />
        ))}
      </div>
    );
  }
  // The same four commands as a single battle: Fight and Bag over Pokémon and Forfeit.
  const tabs = competitive
    ? [["fight", "Fight", "battle"], ["run", frontierCanPause?"Leave":"Retire", "arrow"], ["team", "Pokémon", "collection"]]
    : [["fight", "Fight", "battle"], ["bag", "Bag", "bag"], ["team", "Pokémon", "collection"], ["run", "Forfeit", "arrow"]];
  const menu = mode === "bagtarget" ? "bag" : mode;
  return (
    <div className="doubles-controls">
      {error && <p className="battle-action-error" role="alert">{error}</p>}
      {!forced && (
        <div className={`battle-command-row${shortcuts ? "" : " no-quick"}`}>
          <div className={`battle-tabs${competitive ? " tower-tabs" : ""}`}>
            {tabs.map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                className={menu === id ? "active" : ""}
                disabled={busy || presenting}
                onClick={() => {
                  if (id === "run") return onForfeit();
                  setPending(null);
                  setAlly(null);
                  setBagItem(null);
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
      {title && <h2 className={forced ? "sr-only" : undefined} style={forced ? { margin: 0 } : undefined}>{title}</h2>}
      {body}
      {(picks.length > 0 || pending || ally) && mode !== "bagtarget" && !forced && (
        <div className="button-row">
          <button type="button" className="btn ghost" disabled={disabled} onClick={back}>Back</button>
        </div>
      )}
      {forced && (
        <div className="button-row">
          <button type="button" className="btn ghost danger" disabled={busy} onClick={onForfeit}>{competitive ? frontierCanPause?"Leave":"Retire" : "Forfeit"}</button>
        </div>
      )}
    </div>
  );
}
