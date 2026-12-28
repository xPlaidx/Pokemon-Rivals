import { useSearchWindow } from "./SearchWindow";
import { idleReservationIds } from "../shared/idle-sessions.js";
import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";
import React, { useMemo, useRef, useState } from "react";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { AppSelect, BackButton, SwipePage } from "./ui";
import { Sprite, Icon, ShinyMark } from "./art";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { daycareBreedingSpecies, daycareTransferMoves } from "../shared/eggs.js";
import { daycareIds } from "../shared/daycare.js";
import { ITEMS } from "../shared/items.js";
import HeldItemMark from "./HeldItemMark";
import HeldItemSheet, { HeldItemLine } from "./HeldItemSheet";
import DayCareMoves from "./DayCareMoves";
import "./daycare-partners.css";

const FITS = [["all", "All"], ["breed", "Can breed"], ["moves", "Can share moves"]];
const pokemonName = mon => mon.nickname || speciesLabel(mon.species);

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
    [itemSheet, setItemSheet] = useState(false),
    [fit, setFit] = useState("all");
  const preview = useRef(null);
  const filters = useCollectionFilters();
  const slots = storageSlots(p),
    boxCount = Math.ceil(slots.length / BOX_SIZE),
    currentBox = Math.min(box, boxCount - 1);
  const pokémonById = useMemo(() => new Map(p.party.map(c => [c.id, c])), [p.party]);
  const mon = id => pokémonById.get(id);
  const there = daycareIds(p);
  const state = p.daycare?.pairs?.[pair];
  const replacing = mon(replacingId);
  const stale = !!replacingId && state?.[side] !== replacingId;
  const other = mon(
    side === "a" ? state?.b : side === "b" ? state?.a : state?.a || state?.b,
  );
  // Why a Pokémon cannot go in (null when it can).
  const blocked = (c) =>
    idleReservationIds(p).has(c.id)
      ? "On an expedition"
      : !replacing && p.teamIds.includes(c.id) && p.teamIds.length <= 1
        ? "Your only party Pokémon"
        : there.includes(c.id)
          ? "Already at the Day Care"
          : null;
  const availability = useMemo(() => new Map(other ? p.party.filter(c => c.id !== other.id).map(c => [c.id, {
    offspring: side === "a" ? daycareBreedingSpecies(p, c, other) : daycareBreedingSpecies(p, other, c),
    learns: daycareTransferMoves(c, other),
    teaches: daycareTransferMoves(other, c),
  }]) : []), [p.party, p.currentRegion, p.regionsOpen, p.simulated, p.simRegionLock, other, side]);
  const matched = c => {
    if (!filters.matches(c)) return false;
    if (!other || fit === "all") return true;
    const info = availability.get(c.id);
    return !blocked(c) && (fit === "breed" ? !!info?.offspring : !!(info?.learns.length || info?.teaches.length));
  };
  const chosen = mon(selected);
  const visible = slots.filter(id => matched(mon(id)));
  const windowed = useSearchWindow(visible, filters.active, filters, fit);
  const shownParty = p.teamIds.map(mon).filter(Boolean).filter(matched);
  const isFitFiltered = !!other && fit !== "all";
  const choose = c => {
    const next = selected === c.id ? null : c.id;
    setSelected(next);
    setItemSheet(false);
    if (other && next && !matchMedia("(min-width: 540px) and (max-height: 500px)").matches) requestAnimationFrame(() => {
      const card = preview.current, bounds = card?.getBoundingClientRect();
      if (bounds && (bounds.top < 65 || bounds.bottom > innerHeight - 100)) card.scrollIntoView({ block: "center" });
    });
  };
  const setPartnerFit = next => { setFit(next); setSelected(null); setItemSheet(false); };
  const tile = (c, key, className) => {
    const info = availability.get(c.id);
    const trains = !!(info?.learns.length || info?.teaches.length);
    const match = matched(c);
    return (
    <button
      key={key}
      type="button"
      disabled={busy || stale || !!blocked(c) || !match}
      className={`${!match ? "collection-nonmatch " : ""}${className}${selected === c.id ? " selected" : ""}${trains ? " daycare-move-match" : ""}`}
      aria-label={`${c.species}${c.gender === "M" ? ", male" : c.gender === "F" ? ", female" : ""}, level ${c.level}${c.heldItem ? `, holding ${ITEMS[c.heldItem]?.name || c.heldItem}` : ""}${info?.offspring ? ", can breed" : ""}${trains ? ", can share egg moves" : ""}${blocked(c) ? `, ${blocked(c)}` : ""}`}
      aria-pressed={selected === c.id}
      onClick={() => choose(c)}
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
  const chosenFit = chosen && availability.get(chosen.id);
  const hasMoves = !!(chosenFit?.learns.length || chosenFit?.teaches.length);
  const partyName = mon => {
    const name = pokemonName(mon);
    if (!chosen || !other || pokemonName(chosen) !== pokemonName(other)) return name;
    const chosenSlot = side === "a" ? 1 : 2;
    return `${name} (Slot ${mon.id === chosen.id ? chosenSlot : 3 - chosenSlot})`;
  };
  const previewTransfer = (from, to, ids) => ids.length ? <li key={from.id}>
    <strong>{partyName(from)} → {partyName(to)}</strong>
    <small>{ids.map(id => catalog.moves[id].name).join(", ")}</small>
  </li> : null;
  const renderPreview = previewRef => chosenFit && (
    <section ref={previewRef} className="panel daycare-partner-preview" aria-label="Partner preview">
          <div className="daycare-partner-title">
            <div><h2>{pokemonName(chosen)}</h2>
              <small className="muted">{hasMoves ? "Can train moves" : "No egg moves to share"} · {chosenFit.offspring ? `${speciesLabel(chosenFit.offspring)} egg` : "No egg together"}</small>
            </div>
            <Sprite species={chosen.species} form={chosen.form} gender={chosen.gender} shiny={chosen.shiny} size={40}/>
          </div>
          {hasMoves && <ul className="daycare-partner-transfers" aria-label="Moves this pair can pass">
            {previewTransfer(other, chosen, chosenFit.learns)}
            {previewTransfer(chosen, other, chosenFit.teaches)}
          </ul>}
          <small className="muted">{hasMoves ? "Only equipped moves can pass. Review before depositing." : "You can still deposit this Pokémon."}</small>
        </section>
  );
  return (
    <SwipePage back={back} className="eggs-page daycare-pick-page">
      <header className="subpage-heading">
        <BackButton label="Back to Day Care" onClick={back} />
        <h1 className="page-title">{replacing ? "Replace Pokémon" : "Choose a Pokémon"}</h1>
      </header>
      {replacing && <div className="daycare-replace-summary">
        <span>{stale ? "This slot changed. Go back and open it again." : `Replacing ${pokemonName(replacing)}`}</span>
        {!stale && <button type="button" className="btn secondary" disabled={busy} onClick={() => onEmpty(replacingId)}>Leave slot empty</button>}
      </div>}
      <div className={`daycare-picker-tools${other ? " has-partner" : ""}`}>
        {other ? <section className="panel daycare-partner-controls" aria-label="Partner finder">
          <div className="daycare-partner-title">
            <div><h2>Find a partner for {pokemonName(other)}</h2><small className="muted">Check egg and move fit before depositing.</small></div>
            <Sprite species={other.species} form={other.form} gender={other.gender} shiny={other.shiny} size={38}/>
          </div>
          <div className="daycare-partner-filters" role="group" aria-label="Partner compatibility">
            {FITS.map(([value,label]) => <button key={value} type="button" className={`btn ${fit === value ? "primary" : "secondary"}`}
              aria-pressed={fit === value} disabled={busy} onClick={() => setPartnerFit(value)}>{label}</button>)}
          </div>
          <div className="daycare-partner-filter-compact">
            <AppSelect hideLabel label={`Partner compatibility for ${pokemonName(other)}`} compactDisplay={{all:"All partners",breed:"Can breed",moves:"Share moves"}[fit]} value={fit} disabled={busy} onChange={e => setPartnerFit(e.target.value)}>
              {FITS.map(([value,label]) => <option key={value} value={value}>{value === "all" ? "All partners" : label}</option>)}
            </AppSelect>
          </div>
        </section> : <p className="muted daycare-pick-hint">Either slot accepts any Pokémon. Select one to see its current moves.</p>}
        <CollectionFilters filters={filters} onChange={() => { setSelected(null); setItemSheet(false); }} />
      </div>
      {!visible.length && !shownParty.length && (isFitFiltered
        ? <p className="muted daycare-partner-empty" role="status">No matching partners. Try All or clear your search.</p>
        : <CollectionEmpty />)}
      {other && <div aria-live="polite" className="daycare-partner-result portrait-partner-result">{renderPreview(preview)}</div>}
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
          {windowed.controls}
          <div className="box-grid" aria-label={filters.active ? "Search results" : `Box ${currentBox + 1}`}>
            {(filters.active
              ? windowed.rows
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
          className={`storage-selection daycare-pick-bar${other ? " has-partner" : ""}`}
          aria-label="Selected Pokémon"
        >
          <div className="daycare-pick-details"><strong>
            {chosen.nickname || speciesLabel(chosen.species)} · Lv.{" "}
            {chosen.level}
          </strong>
          <div aria-live="polite" className="daycare-partner-result landscape-partner-result">{renderPreview()}</div>
          <DayCareMoves mon={chosen} />
          <button type="button" className="daycare-item" disabled={busy} aria-label={`Held item: ${chosen.heldItem ? ITEMS[chosen.heldItem]?.name || chosen.heldItem : "none"}. Change`} onClick={() => setItemSheet(true)}>
            <HeldItemLine item={chosen.heldItem} />
            <span className="daycare-item-change">Change</span>
          </button>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={busy || stale || !!blocked(chosen) || !matched(chosen)}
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
