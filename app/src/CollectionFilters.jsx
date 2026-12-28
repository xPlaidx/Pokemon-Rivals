import React, { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Icon, ShinyMark } from "./art";
import { AppSelect } from "./ui";
import { isNewPokemon } from "../shared/recent-pokemon.js";
import { speciesLabel } from "../shared/game-data.js";
import { sortByIvs, sortBySpecies, isBestFit, matchesTraining } from "../shared/collection-sort.js";
import { normalizePokemonTabMemory, mergePokemonTabMemory } from "./pokemon-tab-memory.js";
import { IDLE_BONUS_FILTERS, isIdleBonusFilter, matchesIdleBonusFilter } from "../shared/idle-bonus.js";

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
// Collection and Pokémon details share the view; expedition and other pickers keep independent filters.
const defaults = { query: "", favorites: false, shiny: false, evMax: false, ivMax: false, recent: false, sort: "default" };
const preferencesDefault = { remember: false, protect: true, rememberTab: false };
let shared = defaults, preferences = preferencesDefault, owner = null;
let pokemonTab = normalizePokemonTabMemory(null);
const listeners = new Set();
const publish = () => listeners.forEach((listener) => listener());
const key = (kind) => `rivals.collection.${kind}.v1:${owner}`;
function read(kind) {
  try { return owner ? JSON.parse(localStorage.getItem(key(kind))) : null; } catch { return null; }
}
function persist(kind, value) {
  if (!owner) return true;
  try {
    if (value == null) localStorage.removeItem(key(kind));
    else localStorage.setItem(key(kind), JSON.stringify(value));
    return true;
  } catch { return false; }
}
export function loadCollectionOwner(identity) {
  if (owner === identity) return;
  owner = identity;
  const stored = read("preferences");
  preferences = { remember: stored?.remember === true, protect: stored?.protect !== false, rememberTab: stored?.rememberTab === true };
  pokemonTab = normalizePokemonTabMemory(preferences.rememberTab ? read("pokemon-tab") : null);
  const saved = preferences.remember ? read("filters") : null;
  shared = saved ? {
    query: typeof saved.query === "string" ? saved.query.slice(0, 100) : "",
    favorites: saved.favorites === true,
    shiny: saved.shiny === true,
    evMax: saved.evMax === true,
    ivMax: saved.ivMax === true,
    recent: saved.recent === true,
    sort: ["default", "species", "ivs", "shiny", "eggs"].includes(saved.sort) ? saved.sort : "default",
  } : defaults;
  publish();
}
export function setCollectionPreference(name, value) {
  const next = { ...preferences, [name]: value === true };
  if (!persist("preferences", next)) return false;
  preferences = next;
  if (name === "remember" && !next.remember) {
    shared = defaults;
    persist("filters", null);
  } else if (name === "remember") persist("filters", shared);
  if (name === "rememberTab" && !next.rememberTab) {
    pokemonTab = normalizePokemonTabMemory(null);
    persist("pokemon-tab", null);
  }
  publish();
  return true;
}
export const collectionPreferences = () => preferences;
export const getPokemonTabMemory = () => pokemonTab;
export function rememberPokemonTab(patch) {
  if (!preferences.rememberTab || !owner) return;
  const next = mergePokemonTabMemory(pokemonTab, patch);
  if (JSON.stringify(next) === JSON.stringify(pokemonTab)) return;
  pokemonTab = next;
  persist("pokemon-tab", next);
}
export function resetUnrememberedCollection() {
  if (!preferences.remember && shared !== defaults) clearSharedCollectionFilter();
}
const setShared = (patch) => {
  shared = patch === defaults ? defaults : { ...shared, ...patch };
  if (preferences.remember) persist("filters", shared);
  publish();
};
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const sharedCollectionFilter = () => shared;
export const clearSharedCollectionFilter = () => setShared(defaults);
export const useCollectionPreferences = () => useSyncExternalStore(subscribe, collectionPreferences);
// "Shiny" and "Eggs" in the dropdown are filters: only those Pokémon are shown (the boxes list them, page by page).
// "Best Fit" is only offered on the idle expedition collection picker, which passes the place's favored types.
export const passesSortFilter = (c, sort, favored = []) =>
  sort === "shiny" ? !!c.shiny : sort === "eggs" ? !!c.hatched : sort === "bestfit" ? isBestFit(c, favored) :
    isIdleBonusFilter(sort) ? matchesIdleBonusFilter(c, sort, favored) : true;
export const isListSort = (sort) => sort === "species" || sort === "ivs" || sort === "shiny" || sort === "eggs" || sort === "bestfit" || isIdleBonusFilter(sort);
// What a list view shows, in order: Species and IVs sort everything, Shiny and Eggs keep only their own.
export const sortedList = (list, sort, favored = []) =>
  sort === "species" ? sortBySpecies(list) : sort === "ivs" ? sortByIvs(list) : list.filter((c) => passesSortFilter(c, sort, favored));
export const sharedCollectionMatches = (c, player) => (!shared.recent || isNewPokemon(c, player)) && matchesCollection(c, shared.query, shared.favorites, shared.shiny) && matchesTraining(c, shared.evMax, shared.ivMax) && passesSortFilter(c, shared.sort);
// Paging through details follows the Collection sort too: with Species or IVs chosen, the boxed Pokémon page in that order.
export const sharedCollectionOrder = (boxed) => (shared.sort === "species" || shared.sort === "ivs" ? sortedList(boxed, shared.sort) : boxed);
export const sharedCollectionActive = () => !!shared.query.trim() || shared.favorites || shared.shiny || shared.evMax || shared.ivMax || shared.recent || shared.sort === "shiny" || shared.sort === "eggs";
export function useCollectionFilters(keep = false, favored = [], initialQuery = "", player = null) {
  const [query, setQuery] = useState(initialQuery);
  const [favorites, setFavorites] = useState(false);
  const [shiny, setShiny] = useState(false);
  const [sort, setSort] = useState("default");
  const [evMax, setEvMax] = useState(false);
  const [ivMax, setIvMax] = useState(false);
  const [recent, setRecent] = useState(false);
  const [clock, setClock] = useState(Date.now);
  const kept = useSyncExternalStore(subscribe, sharedCollectionFilter);
  const q = keep ? kept.query : query, f = keep ? kept.favorites : favorites, sh = keep ? kept.shiny : shiny;
  const sortMode = keep ? kept.sort : sort;
  const ev = keep ? kept.evMax : evMax, iv = keep ? kept.ivMax : ivMax;
  const fresh = keep ? kept.recent : recent;
  useEffect(() => { if (!fresh) return; setClock(Date.now()); const timer = setInterval(() => setClock(Date.now()), 30000); return () => clearInterval(timer); }, [fresh]);
  const matchesNew = (c) => !fresh || isNewPokemon(c, player, Math.max(clock, Date.now()));
  return {
    query: q,
    setQuery: keep ? (query) => setShared({ query: query.slice(0, 100) }) : setQuery,
    favorites: f,
    setFavorites: keep ? (favorites) => setShared({ favorites }) : setFavorites,
    shiny: sh,
    setShiny: keep ? (shiny) => setShared({ shiny }) : setShiny,
    sort: keep ? kept.sort : sort,
    setSort: keep ? (sort) => setShared({ sort }) : setSort,
    evMax: ev,
    setEvMax: keep ? (evMax) => setShared({ evMax }) : setEvMax,
    ivMax: iv,
    setIvMax: keep ? (ivMax) => setShared({ ivMax }) : setIvMax,
    recent: fresh,
    setRecent: keep ? (recent) => setShared({ recent }) : setRecent,
    active: !!q.trim() || f || sh || ev || iv || fresh,
    matches: (c) => matchesNew(c) && matchesCollection(c, q, f, sh) && matchesTraining(c, ev, iv) && passesSortFilter(c, sortMode, favored),
    matchesSearch: (c) => matchesNew(c) && matchesCollection(c, q, f, sh) && matchesTraining(c, ev, iv),
  };
}
export default function CollectionFilters({ filters, onChange, sortable = false, bestFit = false, expeditionBonuses = false }) {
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
          {expeditionBonuses && IDLE_BONUS_FILTERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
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
export function TrainingFilters({ filters, onChange, label = false, showNew = false }) {
  return (
    <div className="collection-training" role="group" aria-label={showNew ? "Collection status filters" : "Training filters"}>
      {label && <span className="collection-training-label">Training</span>}
      {[
        ...(showNew ? [["New", "new", filters.recent, filters.setRecent, "Acquired in the last 24 hours"]] : []),
        ["EV Max", "ev", filters.evMax, filters.setEvMax, "All six earned EV stats at 252"],
        ["IV Max", "iv", filters.ivMax, filters.setIvMax, "All six IV stats at 31"],
      ].map(([name, kind, active, toggle, title]) => (
        <button key={kind} type="button" className="collection-training-filter"
          aria-label={name} aria-pressed={active} title={title}
          onClick={() => { toggle(!active); onChange?.(); }}>
          <span className={`collection-training-dot ${kind}`} aria-hidden="true" />{name}
        </button>
      ))}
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
