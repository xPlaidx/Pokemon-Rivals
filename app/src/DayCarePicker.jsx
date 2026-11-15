import React, { useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon, ShinyMark } from "./art";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
import { breedSpecies } from "../shared/eggs.js";
import { daycareIds } from "../shared/daycare.js";

// Choose a Pokémon for the Day Care from your party and boxes. It looks like the
// Collection, but a tap picks a Pokémon instead of moving it.
export default function DayCarePicker({ player: p, pair, busy, back, onChoose }) {
  const [box, setBox] = useState(0),
    [selected, setSelected] = useState(null);
  const slots = storageSlots(p),
    boxCount = Math.ceil(slots.length / BOX_SIZE),
    currentBox = Math.min(box, boxCount - 1);
  const mon = (id) => p.party.find((c) => c.id === id);
  const there = daycareIds(p);
  const state = p.daycare?.pairs?.[pair];
  const other = mon(state?.a || state?.b);
  // Why a Pokémon cannot go in (null when it can).
  const blocked = (c) =>
    p.idleExpedition?.team.some((x) => x.id === c.id)
      ? "On an expedition"
      : p.teamIds.includes(c.id) && p.teamIds.length <= 1
        ? "Your only party Pokémon"
        : there.includes(c.id)
          ? "Already at the Day Care"
          : null;
  const matches = (c) => !!other && !!breedSpecies(other, c);
  const chosen = mon(selected);
  const tile = (c, key, className) => (
    <button
      key={key}
      type="button"
      disabled={busy || !!blocked(c)}
      className={`${className}${selected === c.id ? " selected" : ""}${matches(c) ? " daycare-match" : ""}`}
      aria-label={`${c.species}, level ${c.level}${matches(c) ? ", can make an egg" : ""}${blocked(c) ? `, ${blocked(c)}` : ""}`}
      aria-pressed={selected === c.id}
      onClick={() => setSelected(selected === c.id ? null : c.id)}
    >
      <Sprite species={c.species} shiny={c.shiny} size={52} />
      <small>
        Lv. {c.level}
        {c.shiny && <> <ShinyMark /></>}
      </small>
    </button>
  );
  return (
    <SwipePage back={back} className="eggs-page daycare-pick-page">
      <header className="subpage-heading">
        <BackButton label="Back to Day Care" onClick={back} />
        <h1 className="page-title">Choose a Pokémon</h1>
      </header>
      <p className="muted daycare-pick-hint">
        {other
          ? `Pick a partner for ${other.nickname || speciesLabel(other.species)}. Pokémon marked with an egg can make an egg together.`
          : "Pick a Pokémon to train at the Day Care. A male and a female of one species, or a Ditto with anything else, can make eggs."}
      </p>
      <div className="storage-board">
        <section className="box-party" aria-label="Party">
          <div className="party-slots">
            {Array.from({ length: 6 }, (_, i) => {
              const c = mon(p.teamIds[i]);
              return c ? (
                tile(c, i, "")
              ) : (
                <div key={i} className="empty-party-slot" aria-label={`Empty party slot ${i + 1}`}>
                  +
                </div>
              );
            })}
          </div>
        </section>
        <div className="storage-box" aria-label="Boxes">
          <div className="box-toolbar">
            <button aria-label="Previous box" disabled={currentBox === 0} onClick={() => setBox(currentBox - 1)}>
              ‹
            </button>
            <div className="box-name-button" role="presentation">
              <strong>{p.boxNames?.[currentBox] || `Box ${currentBox + 1}`}</strong>
              <small>{slots.slice(currentBox * BOX_SIZE, currentBox * BOX_SIZE + BOX_SIZE).filter(Boolean).length} stored</small>
            </div>
            <button aria-label="Next box" disabled={currentBox >= boxCount - 1} onClick={() => setBox(currentBox + 1)}>
              ›
            </button>
          </div>
          <div className="box-grid" aria-label={`Box ${currentBox + 1}`}>
            {slots.slice(currentBox * BOX_SIZE, currentBox * BOX_SIZE + BOX_SIZE).map((id, i) => {
              const c = mon(id),
                index = currentBox * BOX_SIZE + i;
              return c ? tile(c, index, "box-slot") : <div key={index} className="box-slot empty" aria-label={`Empty box slot ${index + 1}`} />;
            })}
          </div>
        </div>
      </div>
      {chosen && (
        <section className="storage-selection daycare-pick-bar" aria-label="Selected Pokémon" role="status">
          <strong>
            {chosen.nickname || speciesLabel(chosen.species)} · Lv. {chosen.level}
          </strong>
          <button type="button" className="btn primary" disabled={busy} onClick={() => onChoose(chosen.id)}>
            Leave at Day Care
          </button>
        </section>
      )}
    </SwipePage>
  );
}
