import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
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

function BattleItemRow({ name, original, value, choices, onSelect, searchable }) {
  const [isSearching, setIsSearching] = useState(false);
  const [search, setSearch] = useState("");
  const input = useRef(null);
  const searchButton = useRef(null);
  const searchID = useId();
  const query = isSearching ? search.trim().toLowerCase() : "";
  const matching = query ? choices.filter(id => ITEMS[id].name.toLowerCase().includes(query)) : choices;
  // Filtering does not replace the selection or hide the ways to remove/reset an override.
  const options = choices.filter(item => item === value || matching.includes(item));

  function closeSearch(restoreFocus = false) {
    setIsSearching(false);
    setSearch("");
    if (restoreFocus) searchButton.current?.focus();
  }

  return <div className={searchable ? "battle-item-row searchable" : "battle-item-row"}>
    <div className="battle-item-controls">
      <span className="battle-item-name">{name}</span>
      <select aria-label={`Held item for ${name}`} value={value} onChange={e => onSelect(e.target.value)}>
        <option value="default">{original ? ITEMS[original]?.name || original : "No item"} (original)</option>
        <option value="none">No item</option>
        {options.map(item => <option key={item} value={item}>{ITEMS[item].name}</option>)}
      </select>
      {searchable && <button ref={searchButton} type="button" className="icon-button battle-item-search-button"
        aria-label={`Search held items for ${name}`} aria-expanded={isSearching}
        aria-controls={isSearching ? searchID : undefined}
        onClick={() => {
          if (isSearching) { closeSearch(); return; }
          // Focus during the user's tap so WKWebView can open the keyboard.
          flushSync(() => setIsSearching(true));
          input.current?.focus();
        }}>
        <Icon name="search" size={16} />
      </button>}
    </div>
    {isSearching && <div className="battle-item-search">
      <input id={searchID} ref={input} type="search" value={search}
        aria-label={`Filter held items for ${name}`} placeholder="Search by item name"
        enterKeyHint="done" autoComplete="off" autoCorrect="off"
        onChange={e => setSearch(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
          if (e.key === "Escape") { e.preventDefault(); closeSearch(true); }
        }} />
      {query && !matching.length && <p className="muted small" role="status">No held items match your search.</p>}
    </div>}
  </div>;
}

export default function BattleItems({ player, picked, builds, items, onChange, searchable = false }) {
  const choices = Object.keys(ITEMS).filter(id => buildItemOk(player, id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  const held = picked.map(id => {
    const mon = player.party.find(c => c.id === id);
    return mon && (Object.hasOwn(items, id) ? items[id] : effectiveItem(player, mon, builds[id]));
  }).filter(Boolean);
  const duplicates = held.filter((id, index) => held.indexOf(id) !== index);
  if (!picked.length) return null;
  return <section className="battle-items" aria-label="Battle held items">
    <strong>Held items for this battle</strong>
    {duplicates.length > 0 && <p className="small" role="status">{[...new Set(duplicates)].map(id => ITEMS[id]?.name || id).join(", ")} is selected more than once.</p>}
    {picked.map(id => {
      const mon = player.party.find(c => c.id === id);
      if (!mon) return null;
      return <BattleItemRow key={id} name={mon.nickname || speciesLabel(mon.species)}
        original={effectiveItem(player, mon, builds[id])}
        value={Object.hasOwn(items, id) ? (items[id] || "none") : "default"}
        choices={choices} searchable={searchable} onSelect={value => {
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
