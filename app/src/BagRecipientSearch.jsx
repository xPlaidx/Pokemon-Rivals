import React, { useMemo, useRef, useState } from "react";
import { Sprite } from "./art";
import { bagRecipientSearch } from "./bag-recipient-search";

export default function BagRecipientSearch({ pokemon, eligible, activeIds, busy, onSelect }) {
  const field = useRef(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(16);
  const results = useMemo(() => bagRecipientSearch(pokemon, query, eligible, activeIds), [pokemon, query, eligible, activeIds]);
  return (
    <div className="bag-preview-search">
      <label>
        <strong>Find a Pokémon</strong>
        <input ref={field} type="search" aria-label="Search eligible Pokémon" placeholder="Species or nickname" value={query}
          enterKeyHint="search" autoComplete="off" spellCheck={false}
          onChange={(e) => { setQuery(e.target.value); setLimit(16); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      </label>
      <p className="muted small" role="status">{query.trim() ? `${results.length} eligible match${results.length === 1 ? "" : "es"}` : "Search by name to see only Pokémon that can use this item."}</p>
      {results.length > 0 && (
        <ul className="bag-preview-results">
          {results.slice(0, limit).map((mon) => (
            <li key={mon.id}>
              <button className="btn secondary" type="button" disabled={busy}
                onPointerDown={(e) => { if (document.activeElement === field.current) e.preventDefault(); }}
                onClick={() => { field.current?.blur(); onSelect(mon.id); }}>
                <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={38} />
                <span><strong>{mon.nickname || mon.species}</strong>
                  <small>{[mon.nickname && mon.species, mon.form, `Lv. ${mon.level}`, mon.shiny && "Shiny", activeIds.includes(mon.id) && "Party"].filter(Boolean).join(" · ")}</small>
                </span>
                {mon.condition && <small>{mon.condition.hp}/{mon.condition.maxhp} HP</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {results.length > limit && <button type="button" className="btn secondary" onClick={() => setLimit(limit + 16)}>More matches</button>}
    </div>
  );
}
