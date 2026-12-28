import { useSearchWindow } from "./SearchWindow";
import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
  sortedList,
  isListSort,
} from "./CollectionFilters";
import React, { useState } from "react";
import { Sprite, FitSprite, Icon, ShinyMark } from "./art";
import FavoriteMark from "./FavoriteMark";
import { AppSelect } from "./ui";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { speciesData, speciesLabel } from "../shared/game-data.js";
import { conditionLater } from "../shared/condition.js";
import { expeditionFit } from "../shared/collection-sort.js";
import { IDLE_PARTY_MAX } from "../shared/idle-bonus.js";

export default function IdlePokemonPicker({
  player: p,
  source,
  selected,
  onToggle,
  favored = [],
  expeditionBonuses = false,
  busy,
  max = IDLE_PARTY_MAX,
  canPick = () => true,
  note,
  displayLevel, // optional battle-level label; selection and filters still use the owned Pokémon
  initialQuery = "",
  speciesFilter = null,
  replaceSelection = false, // single-pick callers can switch without first deselecting
  fitArt = false, // centre each Pokémon's visible art in its box tile
}) {
  const [box, setBox] = useCollectionBox(p);
  const filters = useCollectionFilters(false, favored, initialQuery);
  const index = new Map(p.party.map(c => [c.id, c]));
  const mon0 = id => index.get(id);
  const bySpecies = isListSort(filters.sort);
  const baseSlots = storageSlots(p);
  // Species view: boxed Pokémon A to Z, padded to whole boxes (the saved layout is not changed).
  const boxedAll = baseSlots.map(mon0).filter(Boolean);
  const sortedIds = (bySpecies ? sortedList(boxedAll, filters.sort, favored) : []).map((c) => c.id);
  const slots = bySpecies
    ? [...sortedIds, ...Array(Math.max(1, Math.ceil(sortedIds.length / BOX_SIZE)) * BOX_SIZE - sortedIds.length).fill(null)]
    : baseSlots;
  const boxes = slots.length / BOX_SIZE;
  const current = Math.min(box, boxes - 1);
  const mon = mon0;
  const full = selected.length >= max;
  const fitCount = (c) => expeditionFit(c, favored);
  const disabled = (c) => busy || !canPick(c) || (!replaceSelection && !selected.includes(c.id) && full);
  const mark = (c) => (
    <>
      {c.favorite && <FavoriteMark />}
      {selected.includes(c.id) && (
        <span className="ix-check" aria-hidden="true">
          <Icon name="check" size={14} />
        </span>
      )}
    </>
  );
  const matchingSpecies = (c) => !speciesFilter || speciesData(c.species)?.id === speciesFilter;
  const showMatches = filters.active || !!speciesFilter;
  const visible =
    source === "party"
      ? p.teamIds.map(mon).filter(Boolean).filter(filters.matchesSearch).filter(matchingSpecies)
      : slots.map(mon).filter(Boolean).filter(filters.matches).filter(matchingSpecies);
  const windowed = useSearchWindow(visible, showMatches, filters, [source, speciesFilter]);
  const controls = (
    <>
      <CollectionFilters filters={filters} sortable={source !== "party"} bestFit expeditionBonuses={expeditionBonuses} />
      {!visible.length && <CollectionEmpty />}
    </>
  );
  if (source === "party")
    return (
      <>
        {controls}
        <ul className="idle-picker-party" aria-label="Party Pokémon">
          {visible.map((c) => {
            const health = conditionLater(c.condition, Date.now());
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="idle-picker-party-row"
                  aria-pressed={selected.includes(c.id)}
                  disabled={disabled(c)}
                  onClick={() => onToggle(c.id)}
                >
                  <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                  <span className="idle-picker-copy">
                    <span className="idle-picker-name">
                      <strong>
                        {c.nickname || speciesLabel(c.species)}{" "}
                        {c.shiny && <ShinyMark />}
                      </strong>
                      {fitCount(c) > 0 && (
                        <em className="idle-picker-fit">
                          {fitCount(c) > 1 ? "Great Fit" : "Good Fit"}
                        </em>
                      )}
                    </span>
                    <span className="idle-picker-types">
                      <small>Lv. {displayLevel ?? c.level}</small>
                      {speciesData(c.species, c.form).types.map((t) => (
                        <span key={t} className={`type ${t.toLowerCase()}`}>
                          {t}
                        </span>
                      ))}
                    </span>
                    {note?.(c) && <small className="idle-picker-note">{note(c)}</small>}
                    {health && (
                      <>
                        <span
                          className="idle-picker-hp"
                          role="meter"
                          aria-label="HP"
                          aria-valuemin={0}
                          aria-valuemax={health.maxhp}
                          aria-valuenow={health.hp}
                          data-tone={
                            health.hp / health.maxhp > 0.5
                              ? "green"
                              : health.hp / health.maxhp > 0.2
                                ? "yellow"
                                : "red"
                          }
                        >
                          <i
                            style={{
                              width: `${Math.max(0, Math.min(100, (100 * health.hp) / health.maxhp))}%`,
                            }}
                          />
                        </span>
                        <small>
                          HP {health.hp}/{health.maxhp}
                          {health.status
                            ? ` · ${health.status.toUpperCase()}`
                            : ""}
                        </small>
                      </>
                    )}
                  </span>
                  {mark(c)}
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
  return (
    <div className={`storage-board idle-storage-picker${expeditionBonuses ? " idle-storage-with-bonuses" : ""}`}>
      {controls}
      <div className="storage-box">
        {!showMatches && (
          <div className="box-toolbar">
            <button
              type="button"
              aria-label="Previous box"
              onClick={() => setBox((current - 1 + boxes) % boxes)}
            >
              <Icon name="back" size={18} />
            </button>
            <AppSelect
              label="Box"
              hideLabel
              value={current}
              onChange={(e) => setBox(Number(e.target.value))}
            >
              {Array.from({ length: boxes }, (_, i) => (
                <option key={i} value={i}>
                  {bySpecies ? `Box ${i + 1} of ${boxes}` : p.boxNames?.[i] || `Box ${i + 1}`}
                </option>
              ))}
            </AppSelect>
            <button
              type="button"
              aria-label="Next box"
              onClick={() => setBox((current + 1) % boxes)}
            >
              <Icon name="chevron" size={18} />
            </button>
          </div>
        )}
        {windowed.controls}
        <div
          className="box-grid"
          aria-label={
            showMatches
              ? "Matching boxed Pokémon"
              : p.boxNames?.[current] || `Box ${current + 1}`
          }
        >
          {(showMatches
            ? windowed.rows.map((c) => c.id)
            : slots.slice(current * BOX_SIZE, (current + 1) * BOX_SIZE)
          ).map((id, i) => {
            const c = mon(id);
            return c ? (
              <button
                type="button"
                key={i}
                className={`box-slot${selected.includes(c.id) ? " selected" : ""}${canPick(c) ? "" : " unavailable"}`}
                aria-label={`${c.nickname || speciesLabel(c.species)}, level ${displayLevel ?? c.level}${note?.(c) ? `, ${note(c)}` : ""}${c.favorite ? ", favorite" : ""}${fitCount(c) ? (fitCount(c) > 1 ? ", Great Fit" : ", Good Fit") : ""}`}
                aria-pressed={selected.includes(c.id)}
                disabled={disabled(c)}
                onClick={() => onToggle(c.id)}
              >
                {fitArt
                  ? <FitSprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={48} pad={3} />
                  : <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />}
                <small>
                  Lv. {displayLevel ?? c.level}
                  {c.shiny && <ShinyMark />}
                </small>
                {fitCount(c) > 0 && (
                  <em
                    className="idle-picker-box-fit"
                    data-fit={fitCount(c) > 1 ? "great" : "good"}
                  >
                    {fitCount(c) > 1 ? "Great" : "Good"}
                  </em>
                )}
                {mark(c)}
              </button>
            ) : (
              <div
                key={i}
                className="box-slot empty"
                aria-label={`Empty box slot ${current * BOX_SIZE + i + 1}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
