import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ITEMS } from "../shared/items.js";
import { itemUsable } from "../shared/region-content.js";
import { speciesLabel } from "../shared/game-data.js";
import { ItemIcon } from "./item-art";
import { Icon } from "./art";
import { useAnchoredPicker } from "./surface-motion";
import { filterHeldItems } from "./held-item-filter.js";

// The held items in the bag that a Pokémon can be given, A to Z.
export function bagHeldItems(p) {
  return Object.entries(ITEMS)
    .filter(([id, item]) => item.kind === "held" && (p.items?.[id] || 0) > 0 && itemUsable(p, id))
    .sort((a, b) => a[1].name.localeCompare(b[1].name));
}

// The held item as a compact icon and name, used on Day Care cards.
export function HeldItemLine({ item }) {
  return (
    <span className="held-item-line" data-empty={item ? "false" : "true"}>
      {item ? <ItemIcon id={item} size={20} /> : null}
      <span>{item ? ITEMS[item]?.name || item : "No item"}</span>
    </span>
  );
}

// One sheet to give, swap or take back a held item. A tap on an item gives it at once and closes the sheet (taking one back keeps it open), so
// nothing grows, jumps or needs a second tap.
export default function HeldItemSheet({ player: p, mon, busy, onEquip, onClose }) {
  const all = bagHeldItems(p).filter(([id]) => id !== mon.heldItem);
  const [query, setQuery] = useState("");
  const searchId = useId();
  const panel = useRef(null), dismiss = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useAnchoredPicker(panel, dismiss);
  const items = filterHeldItems(all, query);
  const name = mon.nickname || speciesLabel(mon.species);
  const choose = async (item) => {
    if (busy) return;
    const result = await onEquip(mon.id, item);
    // Taking an item back keeps the sheet open, showing "No item", so another can be given straight away.
    if (item && result?.ok !== false) onClose();
  };
  // Fit the sheet to what is really visible, so the keyboard never covers the list, and keep the page behind from scrolling.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      root.style.setProperty("--held-vh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
      root.style.setProperty("--held-vtop", `${Math.round(vv ? vv.offsetTop : 0)}px`);
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    const key = (e) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", key);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("keydown", key);
      root.style.removeProperty("--held-vh");
      root.style.removeProperty("--held-vtop");
    };
  }, []);
  // Closes with the X, Close, a tap outside or choosing an item (Take back keeps it open). There is no swipe down.
  return createPortal(
    <div className="modal-backdrop incubator-sheet-backdrop held-item-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} data-refreshed-arrival="local" className="panel modal incubator-sheet held-item-sheet" role="dialog" aria-modal="true" aria-label={`Held item for ${name}`}>
        <button ref={dismiss} type="button" className="icon-button egg-sheet-x" onClick={onClose} aria-label="Close top">
          <Icon name="close" />
        </button>
        <h3>{name}’s held item</h3>
        <div className="held-item-current">
          <HeldItemLine item={mon.heldItem} />
          {mon.heldItem && (
            <button type="button" className="btn secondary" disabled={busy} onClick={() => choose(null)}>Take back</button>
          )}
        </div>
        {all.length > 0 && (
          <label htmlFor={searchId} className="collection-search held-item-search">
            <Icon name="search" size={18} />
            <span className="sr-only">Search items</span>
            <input
              id={searchId}
              type="search"
              placeholder="Search items"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="collection-search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                <Icon name="close" size={14} />
              </button>
            )}
          </label>
        )}
        {items.length ? (
          <div className="egg-pick-list" aria-label="Items to give">
            {items.map(([id, item]) => (
              <button type="button" key={id} className="egg-pick" disabled={busy} onClick={() => choose(id)}>
                <ItemIcon id={id} size={28} />
                <span><strong>{item.name}</strong><small>×{p.items[id]}</small></span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted held-item-empty">{all.length ? "No items match your search." : "No other held items in your bag."}</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
