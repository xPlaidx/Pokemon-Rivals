import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sprite, ShinyMark } from "./art";
import { SwipePage } from "./ui";
import PokeBallLoading, { useDelayedLoading } from "./PokeBallLoading";
import { ivTotal, MAX_IV_TOTAL } from "../shared/collection-sort.js";
import { EV_TOTAL_MAX } from "../shared/ev-limits.js";
import { FRIEND_BATTLE_LEVEL } from "../shared/friend-battle.js";
import "./collection-compare.css";

const VIEWS = [["iv", "IVs"], ["ev", "EVs"], ["stats", `Lv. ${FRIEND_BATTLE_LEVEL} stats`]];
const ALL = [["HP", "hp"], ["Attack", "atk"], ["Defense", "def"], ["Sp. Atk", "spa"], ["Sp. Def", "spd"], ["Speed", "spe"]];

export default function CollectionCompare({ pair, onClose, onOpen }) {
  const [view, setView] = useState("iv");
  const [calculateStats, setCalculateStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const [retry, setRetry] = useState(0);
  const needsStats = view === "stats" && !calculateStats;
  const showStatsLoader = useDelayedLoading(needsStats && !statsError);
  useEffect(() => {
    if (!needsStats) return;
    let active = true;
    import("./collection-compare-stats").then(({ collectionStatsAt50 }) => {
      if (active) setCalculateStats(() => collectionStatsAt50);
    }, () => {
      if (active) setStatsError(true);
    });
    return () => { active = false; };
  }, [needsStats, retry]);
  const scaled = view === "stats" && calculateStats ? pair.map(calculateStats) : null;
  const title = useId();
  const dialog = useRef(null);
  const done = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    done.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, []);

  const row = (label, values, { numeric = false, cap } = {}) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {values.map((value, i) => {
        const higher = numeric && value > values[1 - i];
        return (
          <td key={i} className={higher ? "is-higher" : undefined}>
            {value}{cap != null && <small> / {cap}</small>}
            {higher && <span className="compare-sr"> (higher)</span>}
          </td>
        );
      })}
    </tr>
  );

  function keys(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      onClose();
    }
    if (event.key !== "Tab") return;
    const buttons = [...(dialog.current?.querySelectorAll("button:not([disabled])") || [])];
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return createPortal(
    <div className="modal-backdrop" onClick={event => event.target === event.currentTarget && onClose()}>
      <SwipePage
        back={onClose}
        forwardedRef={dialog}
        className="panel modal collection-compare"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        onKeyDown={keys}
      >
        <header className="collection-compare-heading">
          <h2 id={title}>Compare {pair[0].species}</h2>
          <button ref={done} type="button" className="btn ghost" onClick={onClose}>Done</button>
        </header>
        <div className="collection-compare-views" role="group" aria-label="Compare view">
          {VIEWS.map(([id, label]) => <button key={id} type="button"
            className={`btn ${view === id ? "primary" : "secondary"}`}
            aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
        </div>
        <table className="collection-compare-grid">
          <colgroup><col className="collection-compare-label" /><col /><col /></colgroup>
          <thead>
            <tr>
              <td />
              {pair.map((mon, i) => {
                const name = mon.nickname || mon.species;
                return (
                  <th scope="col" key={mon.id}>
                    <button type="button" className="btn secondary compare-profile"
                      aria-label={`View ${name}, level ${mon.level}, Pokémon ${i + 1} details`}
                      onClick={() => onOpen(mon)}>
                      <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={42} />
                      <strong>{name} {mon.shiny && <ShinyMark />}</strong>
                      <small>Lv. {mon.level}</small>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {view === "iv" && row("Total IVs", pair.map(ivTotal), { numeric: true, cap: MAX_IV_TOTAL })}
            {view === "ev" && row("Total EVs", pair.map(mon => ALL.reduce((sum, [, key]) => sum + (mon.evs?.[key] ?? 0), 0)), { numeric: true, cap: EV_TOTAL_MAX })}
            {view === "stats" && !scaled && <tr><td colSpan={3} className="collection-compare-status">
              {statsError ? <>
                <span role="status">Couldn’t load Lv. {FRIEND_BATTLE_LEVEL} stats.</span>
                <button type="button" className="btn secondary"
                  onClick={() => { setStatsError(false); setRetry(value => value + 1); }}>Retry</button>
              </> : showStatsLoader ? <PokeBallLoading label={`Loading Lv. ${FRIEND_BATTLE_LEVEL} stats…`} /> : null}
            </td></tr>}
            {(view !== "stats" || scaled) && ALL.map(([label, key]) => row(label,
              view === "iv" ? pair.map(mon => mon.ivs?.[key] ?? 31)
                : view === "ev" ? pair.map(mon => mon.evs?.[key] ?? 0)
                : scaled.map(stats => stats[key]),
              { numeric: true },
            ))}
            {row("Nature", pair.map(mon => mon.nature || "—"))}
            {row("Ability", pair.map(mon => (typeof mon.ability === "string" ? mon.ability : mon.ability?.name) || "—"))}
          </tbody>
        </table>
        <p className="collection-compare-note">
          {view === "stats"
            ? `Stats at Lv. ${FRIEND_BATTLE_LEVEL}, before held-item effects or battle boosts.`
            : "Highlights show higher numbers, not necessarily a better build."}
        </p>
      </SwipePage>
    </div>,
    document.body,
  );
}
