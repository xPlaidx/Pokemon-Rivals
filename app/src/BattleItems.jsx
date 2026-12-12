import React, { useState } from "react";
import { ITEMS } from "../shared/items.js";
import { effectiveItem, buildItemOk } from "../shared/builds.js";
import { speciesLabel } from "../shared/game-data.js";

export function battleChoices(picked, builds, items) {
  return Object.fromEntries(picked.flatMap(id => {
    if (Object.hasOwn(items, id)) return [[id, { buildId: builds[id] || null, item: items[id] }]];
    return builds[id] ? [[id, builds[id]]] : [];
  }));
}

export default function BattleItems({ player, picked, builds, items, onChange, searchable = false }) {
  const [search, setSearch] = useState("");
  const choices = Object.keys(ITEMS).filter(id => buildItemOk(player, id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  const query = searchable ? search.trim().toLowerCase() : "";
  const matching = query ? choices.filter(id => ITEMS[id].name.toLowerCase().includes(query)) : choices;
  const held = picked.map(id => {
    const mon = player.party.find(c => c.id === id);
    return mon && (Object.hasOwn(items, id) ? items[id] : effectiveItem(player, mon, builds[id]));
  }).filter(Boolean);
  const duplicates = held.filter((id, index) => held.indexOf(id) !== index);
  if (!picked.length) return null;
  return <section className="battle-items" aria-label="Battle held items">
    <strong>Held items for this battle</strong>
    {duplicates.length > 0 && <p className="small" role="status">{[...new Set(duplicates)].map(id => ITEMS[id]?.name || id).join(", ")} is selected more than once.</p>}
    {searchable && <>
      <label className="battle-item-search">
        <span>Search held items</span>
        <input type="search" value={search} placeholder="Search by item name"
          enterKeyHint="done" autoComplete="off" autoCorrect="off"
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
      </label>
      {query && !matching.length && <p className="muted small" role="status">No held items match your search.</p>}
    </>}
    {picked.map(id => {
      const mon = player.party.find(c => c.id === id);
      if (!mon) return null;
      const override = Object.hasOwn(items, id);
      const original = effectiveItem(player, mon, builds[id]);
      const selected = override ? items[id] : null;
      // Keep a current override visible even if the next query excludes it.
      const options = selected && !matching.includes(selected) && choices.includes(selected)
        ? choices.filter(item => item === selected || matching.includes(item))
        : matching;
      return <label key={id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span>{mon.nickname || speciesLabel(mon.species)}</span>
        <select aria-label={`Held item for ${mon.nickname || speciesLabel(mon.species)}`} value={override ? (items[id] || "none") : "default"} onChange={event => {
          const value = event.target.value;
          onChange(current => {
            const next = { ...current };
            if (value === "default") delete next[id];
            else next[id] = value === "none" ? null : value;
            return next;
          });
        }}>
          <option value="default">{original ? ITEMS[original]?.name || original : "No item"} (original)</option>
          <option value="none">No item</option>
          {options.map(item => <option key={item} value={item}>{ITEMS[item].name}</option>)}
        </select>
      </label>;
    })}
  </section>;
}
