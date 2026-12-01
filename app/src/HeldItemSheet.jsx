import React from "react";
import { ITEMS } from "../shared/items.js";
import { itemUsable } from "../shared/region-content.js";
import { speciesLabel } from "../shared/game-data.js";
import { ItemIcon } from "./item-art";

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

// One sheet to give, swap or take back a held item. A tap on an item gives it at once and closes the sheet, so
// nothing grows, jumps or needs a second tap.
export default function HeldItemSheet({ player: p, mon, busy, onEquip, onClose }) {
  const [query, setQuery] = React.useState("");
  const available = bagHeldItems(p).filter(([id]) => id !== mon.heldItem);
  const needle = query.trim().toLowerCase();
  const items = needle ? available.filter(([, item]) => item.name.toLowerCase().includes(needle)) : available;
  const name = mon.nickname || speciesLabel(mon.species);
  const choose = async (item) => {
    if (busy) return;
    const result = await onEquip(mon.id, item);
    if (result?.ok !== false) onClose();
  };
  return (
    <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal incubator-sheet held-item-sheet" role="dialog" aria-modal="true" aria-label={`Held item for ${name}`}>
        <h3>{name}’s held item</h3>
        <div className="held-item-current">
          <HeldItemLine item={mon.heldItem} />
          {mon.heldItem && (
            <button type="button" className="btn secondary" disabled={busy} onClick={() => choose(null)}>Take back</button>
          )}
        </div>
        {available.length > 0 && (
          <input type="search" className="held-item-search" aria-label="Search held items" placeholder="Search items" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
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
          <p className="muted">{available.length ? "No items match your search." : "No other held items in your bag."}</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
