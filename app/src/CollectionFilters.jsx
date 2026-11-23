import React, { useId, useState, useSyncExternalStore } from "react";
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
// The Collection tab's search is shared so it survives opening a Pokémon's details (and the details can page through the results).
let shared = { query: "", favorites: false };
const listeners = new Set();
const setShared = (patch) => {
  shared = { ...shared, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const sharedCollectionFilter = () => shared;
export const clearSharedCollectionFilter = () => setShared({ query: "", favorites: false });
export const sharedCollectionMatches = (c) => matchesCollection(c, shared.query, shared.favorites);
export const sharedCollectionActive = () => !!shared.query.trim() || shared.favorites;
export function useCollectionFilters(keep = false) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false);
  const kept = useSyncExternalStore(subscribe, sharedCollectionFilter);
  const q = keep ? kept.query : query, f = keep ? kept.favorites : favorites;
  return {
    query: q,
    setQuery: keep ? (query) => setShared({ query }) : setQuery,
    favorites: f,
    setFavorites: keep ? (favorites) => setShared({ favorites }) : setFavorites,
    active: !!q.trim() || f,
    matches: (c) => matchesCollection(c, q, f),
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
