import { useCollectionBox } from "./collection-position";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { researchBlock } from "../shared/oak-research.js";
import { speciesLabel } from "../shared/game-data.js";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { Icon, Sprite, ShinyMark } from "./art";
import FavoriteMark from "./FavoriteMark";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";

export default function OakResearchPicker({
  player: p,
  selected,
  busy,
  onClose,
  onChoose,
}) {
  const [box, setBox] = useCollectionBox(p);
  const [picked, setPicked] = useState(selected);
  const filters = useCollectionFilters();
  const slots = storageSlots(p),
    boxes = slots.length / BOX_SIZE;
  const current = Math.min(box, boxes - 1);
  const mons = new Map(p.party.map((c) => [c.id, c]));
  const results = slots.filter((id) => filters.matches(mons.get(id)));
  const visible = filters.active
    ? results
    : slots.slice(current * BOX_SIZE, (current + 1) * BOX_SIZE);
  const valid =
    picked.length > 0 && picked.every((id) => !researchBlock(p, mons.get(id)));
  const toggle = (id) =>
    setPicked((ids) =>
      ids.includes(id)
        ? ids.filter((x) => x !== id)
        : ids.length < 100
          ? [...ids, id]
          : ids,
    );
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <SwipePage
        back={onClose}
        className="panel catch-summary oak-research-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Collection for research"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="subpage-heading">
          <BackButton label="Back to Oak research" onClick={onClose} />
          <h2 className="page-title">
            <Icon name="collection" size={24} />
            Collection
          </h2>
        </header>
        <p className="muted">
          Choose boxed Pokémon for research. Favorites and Pokémon that are busy
          stay protected.
        </p>
        <CollectionFilters filters={filters} />
        {filters.active && !results.length && <CollectionEmpty />}
        <div className="storage-board oak-research-storage">
          <div className="storage-box">
            {!filters.active && (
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
                      {p.boxNames?.[i] || `Box ${i + 1}`}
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
            <div
              className="box-grid"
              aria-label={
                filters.active
                  ? "Matching boxed Pokémon"
                  : p.boxNames?.[current] || `Box ${current + 1}`
              }
            >
              {visible.map((id, i) => {
                const c = mons.get(id),
                  chosen = picked.includes(id),
                  why = researchBlock(p, c);
                return c ? (
                  <button
                    key={filters.active ? id : i}
                    type="button"
                    className={`box-slot${chosen ? " selected" : ""}`}
                    aria-pressed={chosen}
                    disabled={
                      busy || (!chosen && (!!why || picked.length >= 100))
                    }
                    title={why || undefined}
                    aria-label={`${c.nickname || speciesLabel(c.species)}, level ${c.level}${why ? `, ${why}` : ""}`}
                    onClick={() => toggle(id)}
                  >
                    <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                    <small>
                      Lv. {c.level}
                      {c.shiny && <ShinyMark />}
                    </small>
                    {c.favorite && <FavoriteMark />}
                    {chosen && (
                      <span className="oak-research-check" aria-hidden="true">
                        <Icon name="check" size={14} />
                      </span>
                    )}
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
        <div className="oak-research-picker-footer">
          <span role="status">{picked.length} Pokémon selected</span>
          <button
            type="button"
            className="btn primary"
            disabled={busy || !valid}
            onClick={() => onChoose(picked)}
          >
            Use selection
          </button>
        </div>
      </SwipePage>
    </div>,
    document.body,
  );
}
