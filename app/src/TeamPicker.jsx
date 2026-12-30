import { competitiveUnavailableReason } from "../shared/friend-battle.js";
import React, { useState } from "react";
import { useCollectionBox } from "./collection-position";
import CollectionFilters, { useCollectionFilters, CollectionEmpty, sortedList, isListSort } from "./CollectionFilters";
import FavoriteMark from "./FavoriteMark";
import HeldItemMark from "./HeldItemMark";
import { Sprite, Icon, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { AppSelect } from "./ui";
import { ITEMS } from "../shared/items.js";
import { speciesLabel } from "../shared/game-data.js";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";

// The Collection screen as a team chooser: the party across the top, the boxes under it, a short preview of the Pokémon you
// touch, and the same search, favorites and sort controls. It is generic: any number of picks (`max`), any battle format.
// A tap picks (or drops) a Pokémon and previews it. `canPick(c)` marks who is unavailable (e.g. away on an expedition).
export default function TeamPicker({ player: p, selected, max, onToggle, canPick: allowed = () => true, note, busy = false, levelNote, entryPreview }) {
  const canPick=c=>!competitiveUnavailableReason(p,c.id)&&allowed(c);
  const [box, setBox] = useCollectionBox(p);
  const [previewId, setPreviewId] = useState(null);
  const filters = useCollectionFilters();
  const mon = (id) => (p.party || []).find((c) => c.id === id);
  const baseSlots = storageSlots(p);
  const bySpecies = isListSort(filters.sort);
  const sortedIds = bySpecies ? sortedList(baseSlots.map(mon).filter(Boolean), filters.sort).map((c) => c.id) : [];
  const slots = bySpecies
    ? [...sortedIds, ...Array(Math.max(1, Math.ceil(sortedIds.length / BOX_SIZE)) * BOX_SIZE - sortedIds.length).fill(null)]
    : baseSlots;
  const boxes = Math.max(1, slots.length / BOX_SIZE);
  const current = Math.min(box, boxes - 1);
  const full = selected.length >= max;
  const reasonOf = (c) => (!canPick(c) ? competitiveUnavailableReason(p,c.id) || note?.(c) || "Unavailable" : null);
  const tap = (c) => {
    setPreviewId(c.id);
    // A full team still lets you look at the others; only picking more is blocked.
    if (busy || !canPick(c) || (full && !selected.includes(c.id))) return;
    onToggle(c.id);
  };
  const tile = (c, key, inParty) => {
    const at = selected.indexOf(c.id);
    const blocked = !canPick(c);
    const entry = entryPreview?.(c);
    const shown = entry || c;
    return (
      <button
        type="button"
        key={key}
        className={`${inParty ? "" : "box-slot "}${c.heldItem ? "has-held-item " : ""}${blocked ? "is-away unavailable " : ""}${!filters.matches(c) ? "collection-nonmatch " : ""}${at >= 0 ? "selected team-picked" : ""}${previewId === c.id ? " previewing" : ""}`}
        aria-pressed={at >= 0}
        aria-label={`${c.nickname || speciesLabel(c.species)}, level ${c.level}${entry ? `, enters as ${speciesLabel(entry.species)} level 5` : ""}${c.heldItem&&!entry ? `, holding ${ITEMS[c.heldItem]?.name || c.heldItem}` : ""}${c.favorite ? ", favorite" : ""}${blocked ? `, ${reasonOf(c)}` : at >= 0 ? `, team slot ${at + 1}` : ""}`}
        onClick={() => tap(c)}
      >
        <Sprite species={shown.species} form={shown.form} gender={shown.gender} shiny={shown.shiny} size={52} />
        {c.favorite && <FavoriteMark />}
        {!entry&&<HeldItemMark item={c.heldItem} />}
        {entry?<><small className="pyramid-picker-base" title={speciesLabel(entry.species)}>{speciesLabel(entry.species)}</small><small className="pyramid-picker-level">Lv. {entry.level}{c.shiny&&<> <ShinyMark/></>}</small></>:<small>
          Lv. {shown.level}
          {c.shiny && <> <ShinyMark /></>}
        </small>}
        {at >= 0 && <span className="team-picked-order" aria-hidden="true">{at + 1}</span>}
      </button>
    );
  };
  const matchingBoxed = slots.map(mon).filter(Boolean).filter(filters.matches);
  const ids = filters.active ? matchingBoxed.map((c) => c.id) : slots.slice(current * BOX_SIZE, (current + 1) * BOX_SIZE);
  const party = (p.teamIds || []).map(mon);
  const chosen = mon(previewId);
  const chosenAt = chosen ? selected.indexOf(chosen.id) : -1;
  const chosenEntry = chosen && entryPreview?.(chosen);
  const preview = chosenEntry || chosen;
  const anyMatch = (p.party || []).some(filters.matches);
  return (
    <div className="storage-board team-picker">
      <CollectionFilters filters={filters} sortable />
      {filters.active && !anyMatch && <CollectionEmpty />}
      <section className="box-party" aria-label="Your party">
        <div className="party-slots">
          {Array.from({ length: 6 }, (_, i) => {
            const c = party[i];
            return c ? tile(c, c.id, true) : <div key={`e${i}`} className="empty-party-slot" aria-label={`Empty party slot ${i + 1}`}>+</div>;
          })}
        </div>
      </section>
      <div className="storage-box" aria-label="Boxes">
        {filters.active ? (
          <p className="collection-result-count" role="status">{matchingBoxed.length} boxed Pokémon</p>
        ) : (
          <div className="box-toolbar">
            <button type="button" aria-label="Previous box" disabled={boxes <= 1} onClick={() => setBox((current - 1 + boxes) % boxes)}>
              <Icon name="back" size={18} />
            </button>
            <AppSelect label="Box" hideLabel value={current} onChange={(e) => setBox(Number(e.target.value))}>
              {Array.from({ length: boxes }, (_, i) => (
                <option key={i} value={i}>{bySpecies ? `Box ${i + 1} of ${boxes}` : p.boxNames?.[i] || `Box ${i + 1}`}</option>
              ))}
            </AppSelect>
            <button type="button" aria-label="Next box" disabled={boxes <= 1} onClick={() => setBox((current + 1) % boxes)}>
              <Icon name="chevron" size={18} />
            </button>
          </div>
        )}
        <div className="box-grid" aria-label={filters.active ? "Matching boxed Pokémon" : p.boxNames?.[current] || `Box ${current + 1}`}>
          {ids.map((id, i) => {
            const c = mon(id);
            return c ? tile(c, id, false) : <div key={`b${i}`} className="box-slot empty" aria-label={`Empty box slot ${current * BOX_SIZE + i + 1}`} />;
          })}
        </div>
      </div>
      {chosen && (
        <section className="storage-selection team-preview" aria-label={`${chosen.nickname || speciesLabel(chosen.species)}, preview`}>
          <div className="storage-selection-title">
            <Sprite species={preview.species} form={preview.form} gender={preview.gender} shiny={preview.shiny} size={48} />
            <strong>
              {chosenEntry?speciesLabel(preview.species):chosen.nickname||speciesLabel(chosen.species)} · {chosenEntry?"Lv.\u00a0"+preview.level:"Lv. "+preview.level}
              {chosenEntry&&<small className="team-preview-level">From {chosen.nickname||speciesLabel(chosen.species)} · {"Lv.\u00a0"+chosen.level}</small>}
              {levelNote && <small className="team-preview-level">{levelNote}</small>}
            </strong>
            <button type="button" className="btn secondary storage-party-button" disabled={busy || !canPick(chosen) || (chosenAt < 0 && full)} onClick={() => onToggle(chosen.id)}>
              {chosenAt >= 0 ? "Remove" : "Add to team"}
            </button>
          </div>
          <ul className="storage-selection-facts" aria-label="Details">
            {chosenEntry?<li>Run copy · Starter moves, no held item</li>:<>
            {(chosen.types || []).map((t) => <li key={t} className={`type ${t.toLowerCase()}`}>{t}</li>)}
            {chosen.nature && <li>{chosen.nature} nature</li>}
            {chosen.ability && <li>Ability: {typeof chosen.ability === "string" ? chosen.ability : chosen.ability.name}</li>}
            <li className="storage-selection-item">
              {chosen.heldItem ? <><ItemIcon id={chosen.heldItem} size={20} /> {ITEMS[chosen.heldItem]?.name || chosen.heldItem}</> : "No held item"}
            </li>
            </>}
            {!canPick(chosen) && <li>{reasonOf(chosen)}</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
