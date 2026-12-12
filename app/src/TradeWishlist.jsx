import React, { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { catalog, speciesData, speciesLabel } from "../shared/game-data.js";
import { TRADE_WISHLIST_LIMIT, isWishlistSpecies } from "../shared/trade-wishlist.js";
import { regionalDex } from "../shared/region-progress.js";
import { Icon, Sprite } from "./art";

const species = Object.values(catalog.pokemon).sort((a, b) => a.number - b.number);
const regions = [["kanto", "Kanto"], ["johto", "Johto"], ["hoenn", "Hoenn"], ["sinnoh", "Sinnoh"]]
  .map(([id, name]) => ({ id, name, species: new Set(regionalDex(id)) }));
const PAGE_SIZE = 48;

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

export function TradeWishlistDialog({ initial, player, onSave, onClose }) {
  const label = useId(), gridID = useId(), dialog = useRef(null), submitting = useRef(false);
  const slotButtons = useRef([]);
  const results = useRef(null), searchInput = useRef(null);
  const [picks, setPicks] = useState(() => Array.from({ length: TRADE_WISHLIST_LIMIT }, (_, i) => initial?.[i] ?? null));
  const [slot, setSlot] = useState(null);
  const [view, setView] = useState("missing");
  const [region, setRegion] = useState("all");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const caught = useMemo(() => new Set([
    ...(player?.pokedex?.caught || []),
    ...(player?.party || []).map(mon => speciesData(mon.species)?.id).filter(Boolean),
  ]), [player?.pokedex?.caught, player?.party]);
  const regional = regions.find(entry => entry.id === region)?.species;
  const search = query.trim().toLowerCase();
  const matches = useMemo(() => species.filter(mon =>
    (view === "all" || !caught.has(mon.id)) &&
    (!regional || regional.has(mon.id)) &&
    (!search || mon.name.toLowerCase().includes(search) ||
      speciesLabel(mon.name).toLowerCase().includes(search) || mon.id.includes(search))
  ), [view, caught, regional, search]);
  const count = picks.filter(Boolean).length;
  const close = () => { if (!submitting.current) onClose(); };
  useLayoutEffect(() => {
    const el = dialog.current, opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => { if (results.current) results.current.scrollTop = 0; }, [slot, view, region, query]);
  function resetResults() { setLimit(PAGE_SIZE); }
  function openSlot(i) {
    if (slot === i) { setSlot(null); return; }
    if (slot === null) {
      setView("missing");
      setRegion("all");
      setSearching(false);
      setQuery("");
    }
    resetResults();
    setSlot(i);
  }
  function choose(id) {
    if (slot === null || picks.some((pick, i) => pick === id && id !== null && i !== slot)) return;
    setPicks(current => current.map((pick, i) => i === slot ? id : pick));
    const button = slotButtons.current[slot];
    setSlot(null);
    button?.focus({ preventScroll: true });
  }
  async function save(e) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try { await onSave(picks.filter(Boolean)); }
    catch (err) { setError(err?.message || "Couldn’t save your wishlist. Try again."); return; }
    finally { setSaving(false); submitting.current = false; }
    onClose();
  }

  return createPortal(
    <dialog ref={dialog} className="panel trade-wishlist-dialog" aria-labelledby={label}
      onCancel={e => { e.preventDefault(); if (slot !== null) { slotButtons.current[slot]?.focus(); setSlot(null); } else close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <form onSubmit={save}>
        <div className="catch-summary-heading">
          <h2 id={label}>Trade wishlist</h2>
          <button type="button" className="icon-button" onClick={close} disabled={saving} aria-label="Close trade wishlist"><Icon name="close" /></button>
        </div>
        <p className="muted">Pick up to three Pokémon. Only your friends can see your wishlist.</p>
        <div className="trade-wishlist-selection" aria-label="Wishlist slots">
          <small aria-live="polite">{count} / {TRADE_WISHLIST_LIMIT} selected</small>
          <div className="trade-wishlist-slots">
            {picks.map((id, i) => {
              const mon = catalog.pokemon[id];
              return <button key={i} type="button" className="btn secondary trade-wishlist-tile"
                ref={el => { slotButtons.current[i] = el; }}
                aria-label={mon ? `Replace ${speciesLabel(mon.name)} in slot ${i + 1}` : `Add Pokémon to slot ${i + 1}`}
                aria-expanded={slot === i} aria-controls={slot === i ? gridID : undefined}
                disabled={saving} onClick={() => openSlot(i)}>
                {mon ? <span aria-hidden="true"><Sprite species={mon.name} size={38} /></span> : <span aria-hidden="true"><Icon name="plus" size={22} /></span>}
                <span>{mon ? speciesLabel(mon.name) : "Add Pokémon"}</span>
              </button>;
            })}
          </div>
        </div>
        {slot !== null && <section id={gridID} className="trade-wishlist-browser" aria-label={`Pick Pokémon for slot ${slot + 1}`}>
          <div className="trade-wishlist-filters">
            <select aria-label="Wishlist Pokédex filter" value={view} disabled={saving} onChange={e => { setView(e.target.value); resetResults(); }}>
              <option value="missing">Missing from my Pokédex</option><option value="all">All Pokémon</option>
            </select>
            <select aria-label="Wishlist region" value={region} disabled={saving} onChange={e => { setRegion(e.target.value); resetResults(); }}>
              <option value="all">All regions</option>
              {regions.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
            <button type="button" className="icon-button" aria-label="Search wishlist Pokémon" disabled={saving} aria-expanded={searching}
              onClick={() => {
                if (searching) { setSearching(false); setQuery(""); resetResults(); }
                else { flushSync(() => setSearching(true)); searchInput.current?.focus({ preventScroll: true }); }
              }}><Icon name="search" size={18} /></button>
          </div>
          {searching && <input ref={searchInput} type="search" aria-label="Search Pokémon for wishlist" placeholder="Search Pokémon" value={query}
            disabled={saving} onChange={e => { setQuery(e.target.value); resetResults(); }}
            enterKeyHint="search" onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />}
          <div ref={results} className="trade-wishlist-results" role="group" aria-label="Pokémon matches">
            {matches.slice(0, limit).map(mon => {
              const chosen = picks.includes(mon.id);
              return <button type="button" className="btn secondary trade-wishlist-tile" key={mon.id}
                disabled={saving || chosen} onClick={() => choose(mon.id)}
                aria-label={speciesLabel(mon.name) + (chosen ? " (already on wishlist)" : "")}>
                <span aria-hidden="true"><Sprite species={mon.name} size={38} /></span><span>{speciesLabel(mon.name)}{chosen && " ✓"}</span>
              </button>;
            })}
            {!matches.length && <p className="muted trade-wishlist-more">No Pokémon match these filters.</p>}
            {matches.length > limit && <button className="btn secondary trade-wishlist-more" type="button"
              disabled={saving} onClick={() => setLimit(limit + PAGE_SIZE)}>Show more Pokémon</button>}
          </div>
          {picks[slot] && <button type="button" className="btn secondary trade-wishlist-remove" disabled={saving}
            onClick={() => choose(null)}>Remove {speciesLabel(catalog.pokemon[picks[slot]].name)}</button>}
        </section>}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save wishlist"}</button>
      </form>
    </dialog>, document.body,
  );
}
