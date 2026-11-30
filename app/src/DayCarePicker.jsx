import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";
import React, { useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon, ShinyMark } from "./art";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { breedSpecies, daycareSlotBlock } from "../shared/eggs.js";
import { daycareIds } from "../shared/daycare.js";
import { ITEMS } from "../shared/items.js";
import { itemUsable } from "../shared/region-content.js";
import HeldItemMark from "./HeldItemMark";
import { ItemIcon } from "./item-art";

// Choose a Pokémon for the Day Care from your party and boxes. It looks like the
// Collection, but a tap picks a Pokémon instead of moving it.
export default function DayCarePicker({
  player: p,
  pair,
  side,
  busy,
  back,
  onChoose,
  onEquip,
}) {
  const [box, setBox] = useCollectionBox(p),
    [selected, setSelected] = useState(null),
    [editingItem, setEditingItem] = useState(false),
    [itemChoice, setItemChoice] = useState("");
  const filters = useCollectionFilters();
  const slots = storageSlots(p),
    boxCount = Math.ceil(slots.length / BOX_SIZE),
    currentBox = Math.min(box, boxCount - 1);
  const mon = (id) => p.party.find((c) => c.id === id);
  const there = daycareIds(p);
  const state = p.daycare?.pairs?.[pair];
  const other = mon(
    side === "a" ? state?.b : side === "b" ? state?.a : state?.a || state?.b,
  );
  const wanted = side === "a" ? "Male" : side === "b" ? "Female" : null;
  // Why a Pokémon cannot go in (null when it can).
  const blocked = (c) =>
    p.idleExpedition?.team.some((x) => x.id === c.id)
      ? "On an expedition"
      : p.teamIds.includes(c.id) && p.teamIds.length <= 1
        ? "Your only party Pokémon"
        : there.includes(c.id)
          ? "Already at the Day Care"
          : state && side
            ? daycareSlotBlock(p, state, side, c)
            : null;
  const matches = (c) => !!other && !!breedSpecies(other, c);
  const chosen = mon(selected);
  const heldItems = Object.entries(ITEMS).filter(([id, item]) =>
    item.kind === "held" && (p.items?.[id] || 0) > 0 && itemUsable(p, id)
  ).sort((a, b) => a[1].name.localeCompare(b[1].name));
  const visible = slots.filter((id) => filters.matches(mon(id)));
  const shownParty = p.teamIds.map(mon).filter(Boolean).filter(filters.matches);
  const tile = (c, key, className) => (
    <button
      key={key}
      type="button"
      disabled={busy || !!blocked(c) || !filters.matches(c)}
      className={`${!filters.matches(c) ? "collection-nonmatch " : ""}${className}${selected === c.id ? " selected" : ""}${matches(c) ? " daycare-match" : ""}`}
      aria-label={`${c.species}${c.gender === "M" ? ", male" : c.gender === "F" ? ", female" : ""}, level ${c.level}${c.heldItem ? `, holding ${ITEMS[c.heldItem]?.name || c.heldItem}` : ""}${matches(c) ? ", can make an egg" : ""}${blocked(c) ? `, ${blocked(c)}` : ""}`}
      aria-pressed={selected === c.id}
      onClick={() => { setSelected(selected === c.id ? null : c.id); setEditingItem(false); setItemChoice(""); }}
    >
      <HeldItemMark item={c.heldItem} />
      <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
      <small>
        Lv. {c.level}
        {c.shiny && (
          <>
            {" "}
            <ShinyMark />
          </>
        )}
      </small>
    </button>
  );
  return (
    <SwipePage back={back} className="eggs-page daycare-pick-page">
      <header className="subpage-heading">
        <BackButton label="Back to Day Care" onClick={back} />
        <h1 className="page-title">
          {wanted
            ? `Choose a ${wanted === "Male" ? "male" : "female"}`
            : "Choose a Pokémon"}
        </h1>
      </header>
      <p className="muted daycare-pick-hint">
        {wanted
          ? `This is the ${wanted} slot: only ${wanted === "Male" ? "males" : "females"} and Dittos can go in, the others are greyed out.${other ? ` Pokémon marked with an egg can make an egg with ${other.nickname || speciesLabel(other.species)}.` : ""}`
          : other
            ? `Pick a partner for ${other.nickname || speciesLabel(other.species)}. Pokémon marked with an egg can make an egg together.`
            : "Pick a Pokémon to train at the Day Care. A male and a female of one species, or a Ditto with anything else, can make eggs."}
      </p>
      <CollectionFilters filters={filters} onChange={() => setSelected(null)} />
      {!visible.length && !shownParty.length && <CollectionEmpty />}
      <div className="storage-board picker-board">
        <section className="box-party" aria-label="Party">
          <div className="party-slots">
            {Array.from({ length: 6 }, (_, i) => {
              const c = mon(p.teamIds[i]);
              return c ? (
                tile(c, i, "")
              ) : (
                <div
                  key={i}
                  className="empty-party-slot"
                  aria-label={`Empty party slot ${i + 1}`}
                >
                  +
                </div>
              );
            })}
          </div>
        </section>
        <div className="storage-box" aria-label="Boxes">
          {!filters.active && (
            <div className="box-toolbar">
              <button
                aria-label="Previous box"
                disabled={currentBox === 0}
                onClick={() => setBox(currentBox - 1)}
              >
                ‹
              </button>
              <div className="box-name-button" role="presentation">
                <strong>
                  {p.boxNames?.[currentBox] || `Box ${currentBox + 1}`}
                </strong>
                <small>
                  {
                    slots
                      .slice(
                        currentBox * BOX_SIZE,
                        currentBox * BOX_SIZE + BOX_SIZE,
                      )
                      .filter(Boolean).length
                  }{" "}
                  stored
                </small>
              </div>
              <button
                aria-label="Next box"
                disabled={currentBox >= boxCount - 1}
                onClick={() => setBox(currentBox + 1)}
              >
                ›
              </button>
            </div>
          )}
          <div className="box-grid" aria-label={`Box ${currentBox + 1}`}>
            {(filters.active
              ? visible
              : slots.slice(
                  currentBox * BOX_SIZE,
                  currentBox * BOX_SIZE + BOX_SIZE,
                )
            ).map((id, i) => {
              const c = mon(id),
                index = currentBox * BOX_SIZE + i;
              return c ? (
                tile(c, index, "box-slot")
              ) : (
                <div
                  key={index}
                  className="box-slot empty"
                  aria-label={`Empty box slot ${index + 1}`}
                />
              );
            })}
          </div>
        </div>
      </div>
      {chosen && (
        <section
          className="storage-selection daycare-pick-bar"
          aria-label="Selected Pokémon"
        >
          <div className="daycare-pick-details"><strong>
            {chosen.nickname || speciesLabel(chosen.species)} · Lv.{" "}
            {chosen.level}
          </strong>
          <div className="daycare-held-item">
            {chosen.heldItem && <ItemIcon id={chosen.heldItem} size={22} />}
            <span>{chosen.heldItem ? ITEMS[chosen.heldItem]?.name || chosen.heldItem : "No held item"}</span>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setEditingItem(!editingItem)}>
              {editingItem ? "Done" : "Change item"}
            </button>
          </div>
          {editingItem && <div className="daycare-item-editor">
            <label>Give an item
              <select aria-label="Held item" value={itemChoice} onChange={(e) => setItemChoice(e.target.value)}>
                <option value="">Choose an item</option>
                {heldItems.map(([id, item]) => <option key={id} value={id}>{item.name} ×{p.items[id]}</option>)}
              </select>
            </label>
            <button type="button" className="btn secondary" disabled={busy || !itemChoice} onClick={() => { onEquip(chosen.id, itemChoice); setItemChoice(""); }}>Give</button>
            {chosen.heldItem && <button type="button" className="btn secondary" disabled={busy} onClick={() => onEquip(chosen.id, null)}>Remove</button>}
          </div>}
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => onChoose(chosen.id)}
          >
            Leave at Day Care
          </button>
        </section>
      )}
    </SwipePage>
  );
}
