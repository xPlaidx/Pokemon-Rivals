import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { TRADE_WISHLIST_LIMIT, isWishlistSpecies } from "../shared/trade-wishlist.js";
import { Icon, Sprite } from "./art";

const species = Object.values(catalog.pokemon).sort((a, b) => a.name.localeCompare(b.name));

export function TradeWishlistPicks({ ids, onRemove, onSelect }) {
  const show = (ids || []).filter(isWishlistSpecies).slice(0, TRADE_WISHLIST_LIMIT);
  if (!show.length) return null;
  return <ul className="trade-wishlist-picks">
    {show.map(id => {
      const name = catalog.pokemon[id].name;
      const content = <><span aria-hidden="true"><Sprite species={name} size={26} /></span><span>{speciesLabel(name)}</span></>;
      return <li key={id}>{onRemove ? (
        <button type="button" className="btn secondary" aria-label={`Remove ${speciesLabel(name)}`} onClick={() => onRemove(id)}>
          {content}<Icon name="close" size={12} />
        </button>
      ) : onSelect ? <button type="button" className="btn secondary" onClick={() => onSelect(name)} aria-label={`Trade ${speciesLabel(name)}`}>{content}</button> : <span className="trade-wishlist-chip">{content}</span>}</li>;
    })}
  </ul>;
}

export function TradeWishlistDialog({ initial, onSave, onClose }) {
  const label = useId(), dialog = useRef(null), submitting = useRef(false);
  const [picks, setPicks] = useState(initial);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const search = query.trim().toLowerCase();
  const matches = species.filter(mon => !search || mon.name.toLowerCase().includes(search) ||
    speciesLabel(mon.name).toLowerCase().includes(search) || mon.id.includes(search));
  const full = picks.length === TRADE_WISHLIST_LIMIT;
  const close = () => { if (!submitting.current) onClose(); };
  useLayoutEffect(() => {
    const el = dialog.current, opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  const toggle = (id) => setPicks(prev => prev.includes(id) ? prev.filter(x => x !== id) :
    prev.length < TRADE_WISHLIST_LIMIT ? [...prev, id] : prev);
  async function save(e) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try { await onSave(picks); }
    catch (err) { setError(err?.message || "Couldn’t save your wishlist. Try again."); return; }
    finally { setSaving(false); submitting.current = false; }
    onClose();
  }

  return createPortal(
    <dialog ref={dialog} className="panel trade-wishlist-dialog" aria-labelledby={label}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <form onSubmit={save}>
        <div className="catch-summary-heading">
          <h2 id={label}>Trade wishlist</h2>
          <button type="button" className="icon-button" onClick={close} disabled={saving} aria-label="Close trade wishlist"><Icon name="close" /></button>
        </div>
        <p className="muted">Pick up to three Pokémon you’re looking for. Only your friends can see this list.</p>
        <div className="trade-wishlist-selection" aria-label="Selected Pokémon">
          <small aria-live="polite">{picks.length} / {TRADE_WISHLIST_LIMIT} selected</small>
          <TradeWishlistPicks ids={picks} onRemove={saving ? null : toggle} />
        </div>
        <input type="search" aria-label="Search Pokémon for wishlist" placeholder="Search Pokémon" value={query} onChange={e => setQuery(e.target.value)} />
        <div className="trade-wishlist-results" aria-label="Pokémon matches">
          {matches.slice(0, 30).map(mon => {
            const selected = picks.includes(mon.id);
            return <button type="button" className="btn secondary" key={mon.id} aria-pressed={selected}
              disabled={saving || (full && !selected)} onClick={() => toggle(mon.id)}>
              <span aria-hidden="true"><Sprite species={mon.name} size={30} /></span><span>{speciesLabel(mon.name)}</span>{selected && <span aria-hidden="true">✓</span>}
            </button>;
          })}
          {!matches.length && <p className="muted">No Pokémon match that search.</p>}
          {matches.length > 30 && <small className="muted">Search to narrow the list.</small>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save wishlist"}</button>
      </form>
    </dialog>, document.body,
  );
}
