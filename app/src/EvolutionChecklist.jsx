import React, { useState } from "react";
import { Icon, Sprite } from "./art";
import { evolutionLive, speciesData, speciesLabel } from "../shared/game-data.js";
import { evolutionChecklistEntry } from "./evolution-checklist";
import "./evolution-checklist.css";

export default function EvolutionChecklist({ pokemon, player, evolutions, busy, caughtSpecies, onAction }) {
  const [showAll, setShowAll] = useState(false);
  const entries = evolutions.map(evolution => ({ evolution, ...evolutionChecklistEntry(player, pokemon, evolution) }));
  // Show the most actionable path first. All alternatives remain available without leaving the section.
  const priority = row => row.action?.label === "Evolve" ? 3 : row.action?.label === "Rare Candy" ? 2
    : row.action?.label === "Find" ? 1 : 0;
  const primary = entries.reduce((best, row) => !best || priority(row) > priority(best) ? row : best, null);
  const alternatives = entries.filter(row => row !== primary);
  const render = ({ evolution, status, action }) => (
    <div className="evolution-requirement evolution-checklist-item" key={evolution.target}>
      <div className="evolution-target">
        {evolutionLive(evolution) && <Sprite species={evolution.target} shiny={!!pokemon.shiny} size={36} />}
        <div className="evolution-copy">
          <strong>{speciesLabel(evolution.target)}{caughtSpecies && (() => {
            const registered = caughtSpecies.includes(speciesData(evolution.target)?.id);
            const label = registered ? "Registered in the Pokédex" : "Not registered in the Pokédex";
            return <span className={`evolution-registered${registered ? " is-registered" : ""}`} role="img" aria-label={label} title={label}><Icon name="ball" size={14} /></span>;
          })()}</strong>
          <small>{status}</small>
        </div>
      </div>
      {onAction && action && <button className={`btn ${action.label === "Evolve" ? "primary" : "secondary"} evolution-action`}
        type="button" disabled={busy} onClick={() => onAction(action)}>
        {action.label}<span className="sr-only"> for {speciesLabel(evolution.target)}</span>
      </button>}
    </div>
  );
  return <>
    <h3>Evolution checklist</h3>
    <div className="learned-moves evolution-checklist">
      {primary ? render(primary) : <p>No further evolution.</p>}
      {alternatives.length > 0 && <>
        <button type="button" className="evolution-alternatives" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>
          <span aria-hidden="true">{showAll ? "▾" : "▸"}</span> Other evolution paths
        </button>
        {showAll && alternatives.map(render)}
      </>}
    </div>
  </>;
}
