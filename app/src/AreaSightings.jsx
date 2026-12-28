import { areaSightingIndex, knownSightingIds } from "../shared/area-sightings.js";
import React from "react";
import { speciesData, speciesLabel } from "../shared/game-data.js";
import { spriteUrl } from "./sprites";
import { useSpriteStyle } from "./art";
import { Icon, ShinyMark } from "./art";
import { chainCountFor } from "../shared/trainer-actions.js";
// A Hunt button beside each Pokémon you can find here: it makes that Pokémon your shiny target, turns on Hunt
// mode. You can hunt species you own.
export default function AreaSightings({ player: p, area, onSelect, onHunt, method, methods = [], huntBusy }) {
  const style = useSpriteStyle();
  const { tables, counts, entries, lockedIds } = areaSightingIndex(p, area);
  const knownIds = knownSightingIds(p), caught = new Set(p.pokedex?.caught);
  if (!entries.length) return null;
  const owned = (id) => p.party?.find((c) => speciesData(c.species)?.id === id);
  // The method to hunt with: the one picked on this page if the Pokémon is in it, otherwise any unlocked one that has it.
  const huntMethod = (id) => {
    const has = (m) => tables.some((t) => t.method === m && t.slots.some((sl) => speciesData(sl.species)?.id === id));
    if (method && has(method)) return method;
    return methods.find(has) || null;
  };
  const chainNow = p.huntTarget ? chainCountFor(p) : 0;
  return (
    <section className="area-sightings" aria-label="Area sightings">
      <h3>Area sightings</h3>
      <p className="small muted">Active and idle encounters</p>
      <div className="area-sighting-list">
        {entries.map((s) => {
          const known = knownIds.has(s.id),
            n = (counts[s.id]?.active || 0) + (counts[s.id]?.idle || 0),
            hm = onHunt && known ? huntMethod(s.id) : null,
            // Caught is enough: the one you caught may have evolved, been traded or released since.
            mine = hm ? owned(s.id) || (caught.has(s.id) ? { species: s.name } : null) : null,
            hunting = !!mine && speciesData(p.huntTarget || "")?.id === s.id;
          if (lockedIds.has(s.id))
            return (
              <div className="area-sighting-row" key={s.id}>
                <div className="panel area-sighting undiscovered post-game-locked" role="group" aria-label={`${s.name}, locked until you become Champion`}>
                  <img className="pokemon-silhouette" src={spriteUrl(s.name, { style })} alt="" width="56" height="56" />
                  <span>
                    <strong>{speciesLabel(s.name)} <Icon name="lock" size={16} /></strong>
                    <small>Post-game · Become Champion</small>
                  </span>
                </div>
              </div>
            );
          return (
            <div className="area-sighting-row" key={s.id}>
            <button
              type="button"
              disabled={!known}
              onClick={() => onSelect?.(s.id)}
              className={`panel area-sighting ${known ? "" : "undiscovered"}`}
              aria-label={
                known
                  ? `${s.name}, ${n} encountered here${caught.has(s.id) ? ", caught" : ""}`
                  : "Undiscovered Pokémon"
              }
            >
              <img
                className={known ? "" : "pokemon-silhouette"}
                src={spriteUrl(s.name, { style })}
                alt=""
                width="56"
                height="56"
              />
              <span>
                <strong>
                  {known ? speciesLabel(s.name) : "Unknown Pokémon"}
                  {known && caught.has(s.id) && (
                    <span className="sighting-caught" aria-label="Caught">
                      <Icon name="ball" size={16} />
                    </span>
                  )}
                </strong>
                <small>
                  No. {known ? String(s.number).padStart(3, "0") : "???"}
                </small>
              </span>
              <span className="sighting-count">
                <strong>{n}</strong>
                <small>seen here</small>
              </span>
            </button>
            {hm && (
              <button
                type="button"
                className={`area-hunt${hunting ? " on" : ""}`}
                disabled={huntBusy || (!mine && true)}
                aria-pressed={hunting}
                aria-label={
                  !mine ? `Catch a ${speciesLabel(s.name, true)} first to hunt it` : hunting ? `Stop hunting ${s.name}` : `Hunt shiny ${s.name}`
                }
                onClick={() => onHunt(mine.species, hm)}
              >
                <ShinyMark />
                <span>{!mine ? "Catch first" : hunting ? "Hunting" : "Hunt"}</span>
                {hunting && chainNow > 0 && <small>Chain {chainNow}</small>}
              </button>
            )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
