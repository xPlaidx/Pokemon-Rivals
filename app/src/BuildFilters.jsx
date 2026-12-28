import React, { useId, useState } from "react";
import { Icon } from "./art";
import { AppSelect } from "./ui";
import { catalog, speciesData, speciesLabel } from "../shared/game-data.js";
import { speciesWithForm } from "../shared/forms.js";
import { ITEMS } from "../shared/items.js";
import "./build-filters.css";

const TYPE_OPTIONS = ["Bug", "Dark", "Dragon", "Electric", "Fighting", "Fire", "Flying", "Ghost", "Grass", "Ground", "Ice", "Normal", "Poison", "Psychic", "Rock", "Steel", "Water"];
const normalize = text => String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const itemName = id => id ? ITEMS[id]?.name || id : "No item";

export function useBuildFilters(player, builds) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const roster = new Map(player.party.map(c => [c.id, c]));
  const active = !!terms.length || !!type;
  const matches = builds.filter(b => {
    const c = roster.get(b.pokemonId);
    if (!c) return false;
    if (type && !(speciesData(c.species,c.form)?.types || c.types || []).includes(type)) return false;
    if (!terms.length) return true;
    const text = normalize([b.name, c.nickname, c.species, speciesWithForm(speciesLabel(c.species),c.form),
      itemName(b.item), ...(b.moves || []).map(id => catalog.moves[id]?.name || id)].join(" "));
    return terms.every(term => text.includes(term));
  });
  const reset = () => { setQuery(""); setType(""); };
  return {query,setQuery,type,setType,active,matches,total:builds.length,reset};
}

// Search by preset title or species/nickname, including multiple terms across fields.
function BuildSearch({ filters, desktop = false }) {
  const id = useId();
  return <label htmlFor={id} className={desktop ? "lab-competitive-search build-search" : "collection-search build-search"}>
    <Icon name="search" size={18} />
    <span className="sr-only">Search builds</span>
    <input id={id} aria-label="Search builds" type="search" placeholder={desktop ? "Build, Pokémon, move, item" : "Search builds"}
      value={filters.query} onChange={e=>filters.setQuery(e.target.value)} />
    {filters.query && <button type="button" className="collection-search-clear" aria-label="Clear build search"
      onClick={()=>filters.setQuery("")}><Icon name="close" size={14}/></button>}
  </label>;
}

export function BuildSearchRow({filters,desktop=false}) {
  return <div className={`collection-filters build-search-row${desktop ? " desktop-build-search-row" : ""}`}>
    <BuildSearch filters={filters} desktop={desktop}/>
    <AppSelect label="Pokémon type" hideLabel value={filters.type} onChange={e=>filters.setType(e.target.value)}>
      <option value="">Any type</option>
      {TYPE_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
    </AppSelect>
  </div>;
}

export default function BuildFilters({ filters, desktop = false }) {
  // The desktop has the same search + type row in its existing header toolbar.
  if (desktop && !filters.active) return null;
  return <section className={`build-filter-bar${desktop ? " desktop-build-filters" : ""}`} aria-label="Filter builds">
    {!desktop && <BuildSearchRow filters={filters}/>}
    {filters.active && <div className="build-filter-summary">
      <button type="button" className="btn secondary build-filter-reset" onClick={filters.reset}>Reset filters</button>
      <small className="muted" role="status">{filters.matches.length.toLocaleString()} of {filters.total.toLocaleString()} builds</small>
    </div>}
  </section>;
}
