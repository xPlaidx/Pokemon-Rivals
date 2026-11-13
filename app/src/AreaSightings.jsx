import { LEGENDARIES } from "../shared/research-quests.js";
import React from "react";
import { areaEncounterCounts } from "../shared/area-encounters.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { spriteUrl } from "./sprites";
import { Icon } from "./art";
export default function AreaSightings({ player: p, area, onSelect }) {
  const counts = areaEncounterCounts(p, area.id),
    seen = new Set(p.pokedex?.seen),
    caught = new Set(p.pokedex?.caught);
  const ids = new Set([
    ...area.tables.flatMap((t) =>
      t.slots.map((s) => speciesData(s.species)?.id),
    ),
    ...LEGENDARIES.filter((l) => l.area === area.id).map(
      (l) => speciesData(l.species)?.id,
    ),
    ...Object.keys(counts),
  ]);
  const entries = [...ids]
    .map((id) => catalog.pokemon[id])
    .filter(Boolean)
    .sort((a, b) => a.number - b.number);
  if (!entries.length) return null;
  return (
    <section className="area-sightings" aria-label="Area sightings">
      <h3>Area sightings</h3>
      <p className="small muted">Active and idle encounters</p>
      <div className="area-sighting-list">
        {entries.map((s) => {
          const known = seen.has(s.id),
            n = (counts[s.id]?.active || 0) + (counts[s.id]?.idle || 0);
          return (
            <button
              type="button"
              disabled={!known}
              onClick={() => onSelect?.(s.id)}
              key={s.id}
              className={`panel area-sighting ${known ? "" : "undiscovered"}`}
              aria-label={
                known
                  ? `${s.name}, ${n} encountered here${caught.has(s.id) ? ", caught" : ""}`
                  : "Undiscovered Pokémon"
              }
            >
              <img
                className={known ? "" : "pokemon-silhouette"}
                src={spriteUrl(s.name)}
                alt=""
                width="56"
                height="56"
              />
              <span>
                <strong>{known ? s.name : "Unknown Pokémon"}</strong>
                <small>
                  No. {known ? String(s.number).padStart(3, "0") : "???"}
                </small>
              </span>
              {known && caught.has(s.id) && (
                <span aria-label="Caught">
                  <Icon name="ball" size={18} />
                </span>
              )}
              <span className="sighting-count">
                <strong>{n}</strong>
                <small>seen here</small>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
