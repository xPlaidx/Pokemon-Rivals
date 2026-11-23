import React, { useId, useState } from "react";
import { Icon } from "./art";
import { speciesLabel } from "../shared/game-data.js";

export function matchesCollection(c, query = "", favorites = false) {
  if (!c || (favorites && !c.favorite)) return false;
  const text = query
    .trim()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  return (
    !text ||
    [c.species, c.nickname, speciesLabel(c.species)].some((name) =>
      String(name || "")
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .includes(text),
    )
  );
}
export function useCollectionFilters() {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false);
  return {
    query,
    setQuery,
    favorites,
    setFavorites,
    active: !!query.trim() || favorites,
    matches: (c) => matchesCollection(c, query, favorites),
  };
}
export default function CollectionFilters({ filters, onChange }) {
  const id = useId();
  return (
    <div className="collection-filters" role="search" aria-label="Collection">
      <label htmlFor={id} className="collection-search">
        <Icon name="search" size={18} />
        <span className="sr-only">Search Pokémon</span>
        <input
          id={id}
          type="search"
          placeholder="Search Pokémon"
          value={filters.query}
          onChange={(e) => {
            filters.setQuery(e.target.value);
            onChange?.();
          }}
        />
      </label>
      <button
        type="button"
        className={`btn secondary collection-favorites${filters.favorites ? " active" : ""}`}
        aria-label="Favorites only"
        aria-pressed={filters.favorites}
        onClick={() => {
          filters.setFavorites(!filters.favorites);
          onChange?.();
        }}
      >
        <Icon name="star" size={20} />
        <span className="sr-only">Favorites only</span>
      </button>
    </div>
  );
}
export function CollectionEmpty() {
  return (
    <p className="collection-empty muted" role="status">
      No Pokémon match your search and filters.
    </p>
  );
}
