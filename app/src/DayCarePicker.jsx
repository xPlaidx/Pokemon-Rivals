import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";
import React, { useState } from "react";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon, ShinyMark } from "./art";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { offspringSpecies, daycareTransferMoves } from "../shared/eggs.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { daycareIds } from "../shared/daycare.js";
import { ITEMS } from "../shared/items.js";
import HeldItemMark from "./HeldItemMark";
import HeldItemSheet, { HeldItemLine } from "./HeldItemSheet";
import DayCareMoves from "./DayCareMoves";

// Choose a Pokémon for the Day Care from your party and boxes. It looks like the
// Collection, but a tap picks a Pokémon instead of moving it.
export default function DayCarePicker({
  player: p,
  pair,
  side,
  busy,
  back,
  onChoose,
  replacingId,
  onEmpty,
  onEquip,
}) {
  const [box, setBox] = useCollectionBox(p),
    [selected, setSelected] = useState(null),
    [itemSheet, setItemSheet] = useState(false);
  const filters = useCollectionFilters();
  const slots = storageSlots(p),
    boxCount = Math.ceil(slots.length / BOX_SIZE),
    currentBox = Math.min(box, boxCount - 1);
  const mon = (id) => p.party.find((c) => c.id === id);
  const there = daycareIds(p);
  const state = p.daycare?.pairs?.[pair];
  const replacing = mon(replacingId);
  const stale = !!replacingId && state?.[side] !== replacingId;
  const other = mon(
    side === "a" ? state?.b : side === "b" ? state?.a : state?.a || state?.b,
  );
  // Why a Pokémon cannot go in (null when it can).
  const blocked = (c) =>
    p.idleExpedition?.team.some((x) => x.id === c.id)
      ? "On an expedition"
      : !replacing && p.teamIds.includes(c.id) && p.teamIds.length <= 1
        ? "Your only party Pokémon"
        : there.includes(c.id)
          ? "Already at the Day Care"
          : null;
  const eligibility = (c) => {
    const egg = other && offspringSpecies(other, c);
    return { breeds: !!egg && speciesAvailable(p, egg), learns: daycareTransferMoves(c, other), teaches: daycareTransferMoves(other, c) };
  };
  const chosen = mon(selected);
  const visible = slots.filter((id) => filters.matches(mon(id)));
  const shownParty = p.teamIds.map(mon).filter(Boolean).filter(filters.matches);
  const tile = (c, key, className) => {
    const { breeds, learns, teaches } = eligibility(c);
    const trains = learns.length + teaches.length > 0;
    return (
    <button
      key={key}
      type="button"
      disabled={busy || stale || !!blocked(c) || !filters.matches(c)}
      className={`${!filters.matches(c) ? "collection-nonmatch " : ""}${className}${selected === c.id ? " selected" : ""}${breeds ? " daycare-match" : ""}${trains ? " daycare-move-match" : ""}`}
      aria-label={`${c.species}${c.gender === "M" ? ", male" : c.gender === "F" ? ", female" : ""}, level ${c.level}${c.heldItem ? `, holding ${ITEMS[c.heldItem]?.name || c.heldItem}` : ""}${breeds ? ", can make an egg" : ""}${trains ? ", can share egg moves" : ""}${blocked(c) ? `, ${blocked(c)}` : ""}`}
      aria-pressed={selected === c.id}
      onClick={() => { setSelected(selected === c.id ? null : c.id); setItemSheet(false); }}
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
  };
  const chosenFit = chosen && other && eligibility(chosen);
  return (
    <SwipePage back={back} className="eggs-page daycare-pick-page">
      <header className="subpage-heading">
        <BackButton label="Back to Day Care" onClick={back} />
        <h1 className="page-title">{replacing ? "Replace Pokémon" : "Choose a Pokémon"}</h1>
      </header>
      <p className="muted daycare-pick-hint">
        {other
          ? `Pick a partner for ${other.nickname || speciesLabel(other.species)}. An egg badge means they can breed. An outlined tile means they can share egg moves.`
          : "Either slot accepts any Pokémon. The partner determines whether they can make eggs or share moves."}
      </p>
      {replacing && <div className="daycare-replace-summary">
        <span>{stale ? "This slot changed. Go back and open it again." : `Replacing ${replacing.nickname || speciesLabel(replacing.species)}`}</span>
        {!stale && <button type="button" className="btn secondary" disabled={busy} onClick={() => onEmpty(replacingId)}>Leave slot empty</button>}
      </div>}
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
          <DayCareMoves mon={chosen} />
          {chosenFit && <div className="daycare-picker-fit muted">
            <small>{chosenFit.breeds ? "Can make eggs." : "Can't make eggs together."}</small>
            {chosenFit.learns.length > 0 && <small><strong>Can learn:</strong> {chosenFit.learns.map(id => catalog.moves[id].name).join(", ")}</small>}
            {chosenFit.teaches.length > 0 && <small><strong>Can teach:</strong> {chosenFit.teaches.map(id => catalog.moves[id].name).join(", ")}</small>}
            {!chosenFit.learns.length && !chosenFit.teaches.length && <small>No egg moves to share.</small>}
          </div>}
          <button type="button" className="daycare-item" disabled={busy} aria-label={`Held item: ${chosen.heldItem ? ITEMS[chosen.heldItem]?.name || chosen.heldItem : "none"}. Change`} onClick={() => setItemSheet(true)}>
            <HeldItemLine item={chosen.heldItem} />
            <span className="daycare-item-change">Change</span>
          </button>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={busy || stale || !!blocked(chosen)}
            onClick={() => onChoose(chosen.id)}
          >
            {replacing ? "Swap into Day Care" : "Leave at Day Care"}
          </button>
        </section>
      )}
      {chosen && itemSheet && <HeldItemSheet player={p} mon={chosen} busy={busy} onEquip={onEquip} onClose={() => setItemSheet(false)} />}
    </SwipePage>
  );
}
