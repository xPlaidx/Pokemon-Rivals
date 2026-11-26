import React, { useId, useState, useSyncExternalStore } from "react";
import { Icon } from "./art";
import { AppSelect } from "./ui";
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
let shared = { query: "", favorites: false, sort: "default" };
const listeners = new Set();
const setShared = (patch) => {
  shared = { ...shared, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const sharedCollectionFilter = () => shared;
export const clearSharedCollectionFilter = () => setShared({ query: "", favorites: false });
// Species sorting only changes how boxes are shown (A to Z by species); the saved box layout is never rearranged.
export const sortBySpecies = (list) =>
  [...list].sort(
    (a, b) =>
      speciesLabel(a.species).localeCompare(speciesLabel(b.species)) ||
      (b.level || 0) - (a.level || 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
// "Shiny" and "Eggs" in the dropdown are filters: only those Pokémon are shown (the boxes list them, page by page).
export const passesSortFilter = (c, sort) => (sort === "shiny" ? !!c.shiny : sort === "eggs" ? !!c.hatched : true);
export const isListSort = (sort) => sort === "species" || sort === "shiny" || sort === "eggs";
export const sharedCollectionMatches = (c) => matchesCollection(c, shared.query, shared.favorites) && passesSortFilter(c, shared.sort);
// Paging through details follows the Collection sort too: with Species chosen, the boxed Pokémon page A to Z.
export const sharedCollectionOrder = (boxed) => (shared.sort === "species" ? sortBySpecies(boxed) : boxed);
export const sharedCollectionActive = () => !!shared.query.trim() || shared.favorites || shared.sort === "shiny" || shared.sort === "eggs";
export function useCollectionFilters(keep = false) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [sort, setSort] = useState("default");
  const kept = useSyncExternalStore(subscribe, sharedCollectionFilter);
  const q = keep ? kept.query : query, f = keep ? kept.favorites : favorites;
  const sortMode = keep ? kept.sort : sort;
  return {
    query: q,
    setQuery: keep ? (query) => setShared({ query }) : setQuery,
    favorites: f,
    setFavorites: keep ? (favorites) => setShared({ favorites }) : setFavorites,
    sort: keep ? kept.sort : sort,
    setSort: keep ? (sort) => setShared({ sort }) : setSort,
    active: !!q.trim() || f,
    matches: (c) => matchesCollection(c, q, f) && passesSortFilter(c, sortMode),
  };
}
export default function CollectionFilters({ filters, onChange, sortable = false }) {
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
        {filters.query && (
          <button
            type="button"
            className="collection-search-clear"
            aria-label="Clear search"
            onClick={() => {
              filters.setQuery("");
              onChange?.();
            }}
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </label>
      {sortable && (
        <AppSelect
          label="Sort"
          hideLabel
          fitContent
          value={filters.sort}
          onChange={(e) => {
            filters.setSort(e.target.value);
            onChange?.();
          }}
        >
          <option value="default">Default</option>
          <option value="species">Species</option>
          <option value="shiny">Shiny</option>
          <option value="eggs">Eggs</option>
        </AppSelect>
      )}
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
