import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sprite, ShinyMark } from "./art";
import { SwipePage } from "./ui";
import { ivTotal, MAX_IV_TOTAL } from "../shared/collection-sort.js";
import "./collection-compare.css";

const BASIC = [["Attack", "atk"], ["Speed", "spe"]];
const ALL = [["HP", "hp"], ["Attack", "atk"], ["Defense", "def"], ["Sp. Atk", "spa"], ["Sp. Def", "spd"], ["Speed", "spe"]];

export default function CollectionCompare({ pair, onClose, onOpen }) {
  const [showAll, setShowAll] = useState(false);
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

  const row = (label, values, numeric = false) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {values.map((value, i) => {
        const higher = numeric && value > values[1 - i];
        return (
          <td key={i} className={higher ? "is-higher" : undefined}>
            {value}{label === "Total IVs" && <small> / {MAX_IV_TOTAL}</small>}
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
            {row("Total IVs", pair.map(ivTotal), true)}
            {(showAll ? ALL : BASIC).map(([label, key]) => row(label, pair.map(mon => mon.ivs?.[key] ?? 31), true))}
            {row("Nature", pair.map(mon => mon.nature || "—"))}
            {row("Ability", pair.map(mon => (typeof mon.ability === "string" ? mon.ability : mon.ability?.name) || "—"))}
          </tbody>
        </table>
        <button type="button" className="btn secondary collection-compare-more" aria-expanded={showAll}
          onClick={() => setShowAll(value => !value)}>{showAll ? "Show fewer IVs" : "Show all IVs"}</button>
      </SwipePage>
    </div>,
    document.body,
  );
}
