import React, { useId, useState, useSyncExternalStore } from "react";
import { Icon, ShinyMark } from "./art";
import { AppSelect } from "./ui";
import { speciesLabel } from "../shared/game-data.js";
import { sortByIvs, sortBySpecies, isBestFit } from "../shared/collection-sort.js";

export function matchesCollection(c, query = "", favorites = false, shiny = false) {
  if (!c || (favorites && !c.favorite) || (shiny && !c.shiny)) return false;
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
let shared = { query: "", favorites: false, shiny: false, sort: "default" };
const listeners = new Set();
const setShared = (patch) => {
  shared = { ...shared, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const sharedCollectionFilter = () => shared;
export const clearSharedCollectionFilter = () => setShared({ query: "", favorites: false, shiny: false });
// "Shiny" and "Eggs" in the dropdown are filters: only those Pokémon are shown (the boxes list them, page by page).
// "Best Fit" is only offered on the idle expedition collection picker, which passes the place's favored types.
export const passesSortFilter = (c, sort, favored = []) =>
  sort === "shiny" ? !!c.shiny : sort === "eggs" ? !!c.hatched : sort === "bestfit" ? isBestFit(c, favored) : true;
export const isListSort = (sort) => sort === "species" || sort === "ivs" || sort === "shiny" || sort === "eggs" || sort === "bestfit";
// What a list view shows, in order: Species and IVs sort everything, Shiny and Eggs keep only their own.
export const sortedList = (list, sort, favored = []) =>
  sort === "species" ? sortBySpecies(list) : sort === "ivs" ? sortByIvs(list) : list.filter((c) => passesSortFilter(c, sort, favored));
export const sharedCollectionMatches = (c) => matchesCollection(c, shared.query, shared.favorites, shared.shiny) && passesSortFilter(c, shared.sort);
// Paging through details follows the Collection sort too: with Species or IVs chosen, the boxed Pokémon page in that order.
export const sharedCollectionOrder = (boxed) => (shared.sort === "species" || shared.sort === "ivs" ? sortedList(boxed, shared.sort) : boxed);
export const sharedCollectionActive = () => !!shared.query.trim() || shared.favorites || shared.shiny || shared.sort === "shiny" || shared.sort === "eggs";
export function useCollectionFilters(keep = false, favored = [], initialQuery = "") {
  const [query, setQuery] = useState(initialQuery);
  const [favorites, setFavorites] = useState(false);
  const [shiny, setShiny] = useState(false);
  const [sort, setSort] = useState("default");
  const kept = useSyncExternalStore(subscribe, sharedCollectionFilter);
  const q = keep ? kept.query : query, f = keep ? kept.favorites : favorites, sh = keep ? kept.shiny : shiny;
  const sortMode = keep ? kept.sort : sort;
  return {
    query: q,
    setQuery: keep ? (query) => setShared({ query }) : setQuery,
    favorites: f,
    setFavorites: keep ? (favorites) => setShared({ favorites }) : setFavorites,
    shiny: sh,
    setShiny: keep ? (shiny) => setShared({ shiny }) : setShiny,
    sort: keep ? kept.sort : sort,
    setSort: keep ? (sort) => setShared({ sort }) : setSort,
    active: !!q.trim() || f || sh,
    matches: (c) => matchesCollection(c, q, f, sh) && passesSortFilter(c, sortMode, favored),
    matchesSearch: (c) => matchesCollection(c, q, f, sh),
  };
}
export default function CollectionFilters({ filters, onChange, sortable = false, bestFit = false }) {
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
          <option value="ivs">IVs</option>
          <option value="shiny">Shiny</option>
          <option value="eggs">Eggs</option>
          {bestFit && <option value="bestfit">Best Fit</option>}
        </AppSelect>
      )}
      <button
        type="button"
        className={`btn secondary collection-shiny${filters.shiny ? " active" : ""}`}
        aria-label="Shiny only"
        aria-pressed={filters.shiny}
        onClick={() => {
          filters.setShiny(!filters.shiny);
          onChange?.();
        }}
      >
        <ShinyMark size={22} title="Shiny" />
        <span className="sr-only">Shiny only</span>
      </button>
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
