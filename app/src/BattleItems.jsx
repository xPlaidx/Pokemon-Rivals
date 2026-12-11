import React from "react";
import { ITEMS } from "../shared/items.js";
import { effectiveItem, buildItemOk } from "../shared/builds.js";
import { speciesLabel } from "../shared/game-data.js";

export function battleChoices(picked, builds, items) {
  return Object.fromEntries(picked.flatMap(id => {
    if (Object.hasOwn(items, id)) return [[id, { buildId: builds[id] || null, item: items[id] }]];
    return builds[id] ? [[id, builds[id]]] : [];
  }));
}

export default function BattleItems({ player, picked, builds, items, onChange }) {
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
      const override = Object.hasOwn(items, id);
      const original = effectiveItem(player, mon, builds[id]);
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
          {choices.map(item => <option key={item} value={item}>{ITEMS[item].name}</option>)}
        </select>
      </label>;
    })}
  </section>;
}
