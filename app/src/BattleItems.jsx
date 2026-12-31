import React, { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./art";
import { ITEMS } from "../shared/items.js";
import { effectiveItem, buildItemOk } from "../shared/builds.js";
import { speciesLabel } from "../shared/game-data.js";

export function battleChoices(picked, builds, items) {
  return Object.fromEntries(picked.flatMap(id => {
    if (Object.hasOwn(items, id)) return [[id, { buildId: builds[id] || null, item: items[id] }]];
    return builds[id] ? [[id, builds[id]]] : [];
  }));
}

export function BattleItemRow({ name, original, value, choices, onSelect, searchable, open, onOpen, conflict = false, disabled = false }) {
  const [search, setSearch] = useState("");
  const trigger = useRef(null);
  const field = useRef(null);
  const menuID = useId();
  const label = item => item ? ITEMS[item]?.name || item : "No item";
  const originalLabel = label(original);
  const selection = value === "default" ? originalLabel : label(value === "none" ? null : value);
  const query = search.trim().toLowerCase();
  const matching = query ? choices.filter(id => label(id).toLowerCase().includes(query)) : choices;
  useEffect(() => {
    if (!searchable || !open || !field.current) return;
    const input = field.current;
    const viewport = window.visualViewport;
    const scroller = input.closest(".tower-setup-scroll, .team-setup-body");
    let frame = 0;
    let settled = 0;
    const reveal = () => {
      frame = 0;
      if (document.activeElement !== input || !scroller || document.documentElement.dataset.keyboard !== "up") return;
      const bounds = scroller.getBoundingClientRect();
      const rect = input.getBoundingClientRect();
      const visibleTop = Math.max(bounds.top, viewport?.offsetTop || 0);
      const visibleBottom = Math.min(bounds.bottom, (viewport?.offsetTop || 0) + (viewport?.height || innerHeight));
      const result = input.parentElement.querySelector(".battle-item-results > :first-child")?.getBoundingClientRect();
      const targetBottom = result?.bottom ?? rect.bottom;
      const room = visibleBottom - visibleTop - 8;
      if (room <= 0) return;
      const delta = rect.top < visibleTop + 4 || targetBottom - rect.top > room
        ? rect.top - visibleTop - 4
        : Math.max(0, targetBottom - visibleBottom + 4);
      // Scroll only the sheet. Keep the header and surrounding page in place.
      if (delta) scroller.scrollTop += delta;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(reveal); };
    const onFocus = () => { queue(); clearTimeout(settled); settled = setTimeout(queue, 420); };
    queue();
    input.addEventListener("focus", onFocus);
    viewport?.addEventListener("resize", queue);
    viewport?.addEventListener("scroll", queue);
    return () => {
      input.removeEventListener("focus", onFocus);
      viewport?.removeEventListener("resize", queue);
      viewport?.removeEventListener("scroll", queue);
      cancelAnimationFrame(frame);
      clearTimeout(settled);
    };
  }, [open, searchable, query]);
  function close(restoreFocus = false) {
    onOpen(false);
    setSearch("");
    if (restoreFocus) trigger.current?.focus();
  }
  function choose(item) {
    onSelect(item);
    close(true);
  }
  return <div className={searchable ? "battle-item-row searchable" : "battle-item-row"} data-item-conflict={conflict||undefined}>
    <div className="battle-item-controls">
      <span className="battle-item-name">{name}</span>
      {searchable ? <button ref={trigger} type="button" className="battle-item-trigger"
        aria-label={`Held item for ${name}: ${selection}`} disabled={disabled} aria-expanded={open} aria-controls={open ? menuID : undefined}
        onClick={() => {
          if (open) close();
          else { setSearch(""); onOpen(true); }
        }}>
        <span>{selection}</span><Icon name="search" size={16} />
      </button> : <select aria-label={`Held item for ${name}`} disabled={disabled} value={value} onChange={e => onSelect(e.target.value)}>
        <option value="default">{originalLabel} (original)</option>
        <option value="none">No item</option>
        {choices.map(item => <option key={item} value={item}>{label(item)}</option>)}
      </select>}
    </div>
    {searchable && open && <div id={menuID} className="battle-item-picker" role="group" aria-label={`Choose held item for ${name}`}
      onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); } }}>
      <input ref={field} type="search" value={search} aria-label={`Search held items for ${name}`} placeholder="Search items"
        enterKeyHint="search" autoComplete="off" autoCorrect="off" onChange={e => setSearch(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (query && matching.length === 1) choose(matching[0]); else e.currentTarget.blur(); } }} />
      <div className="battle-item-results">
        {!query && <>
          <button type="button" aria-pressed={value === "default"} onClick={() => choose("default")}>{originalLabel} (original)</button>
          <button type="button" aria-pressed={value === "none"} onClick={() => choose("none")}>No item</button>
        </>}
        {matching.map(item => <button key={item} type="button" aria-pressed={value === item} onClick={() => choose(item)}>{label(item)}</button>)}
        {query && !matching.length && <p className="muted small" role="status">No held items match your search.</p>}
      </div>
    </div>}
  </div>;
}

export default function BattleItems({ player, picked, builds, items, onChange, searchable = false, friendClause = false, friendPreviewSize = null }) {
  const [openItem, setOpenItem] = useState(null);
  const choices = Object.keys(ITEMS).filter(id => buildItemOk(player, id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  const held = picked.map(id => {
    const mon = player.party.find(c => c.id === id);
    return mon && (Object.hasOwn(items, id) ? items[id] : effectiveItem(player, mon, builds[id]));
  }).filter(Boolean);
  const duplicates = held.filter((id, index) => held.indexOf(id) !== index);
  if (!picked.length) return null;
  return <section className="battle-items" aria-label="Battle held items">
    <strong>Held items for this battle</strong>
    {duplicates.length > 0 && <p className="small" role="status">{[...new Set(duplicates)].map(id => ITEMS[id]?.name || id).join(", ")} is selected more than once.{friendClause && (friendPreviewSize !== null ? " If these Pokémon enter together, change one or choose No item." : " Change one or choose No item.")}</p>}
    {picked.map(id => {
      const mon = player.party.find(c => c.id === id);
      if (!mon) return null;
      return <BattleItemRow key={id} name={mon.nickname || speciesLabel(mon.species)}
        original={effectiveItem(player, mon, builds[id])}
        value={Object.hasOwn(items, id) ? (items[id] || "none") : "default"}
        choices={choices} searchable={searchable} conflict={duplicates.includes(Object.hasOwn(items,id)?items[id]:effectiveItem(player,mon,builds[id]))} open={openItem === id}
        onOpen={open => setOpenItem(open ? id : null)} onSelect={value => {
          onChange(current => {
            const next = { ...current };
            if (value === "default") delete next[id];
            else next[id] = value === "none" ? null : value;
            return next;
          });
        }} />;
    })}
  </section>;
}
