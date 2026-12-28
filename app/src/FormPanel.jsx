import React, { useEffect, useState } from "react";
import { catalog } from "../shared/game-data.js";
import { formLabel, ROTOM_MOVES } from "../shared/forms.js";
import { formActions } from "../shared/form-change.js";
import { ownedMoves } from "../shared/pokemon-growth.js";

const moveName = (id) => catalog.moves[id]?.name || id;
const NOTES = {
  Giratina: "Giratina takes its Origin Forme while it holds the Griseous Orb, and its Altered Forme without it.",
  Arceus: "Arceus takes the type of the Plate it holds (Multitype). Without a Plate it is Normal.",
  Burmy: "After a battle, Burmy changes cloak to suit where it fought: Plant Cloak on grass, Sandy Cloak in caves, Trash Cloak in buildings and cities. Wormadam keeps the cloak it evolved with.",
  Wormadam: "Wormadam keeps the cloak Burmy had when it evolved, which sets its type and stats.",
};

// A Pokémon's form, and the ways to change it: Rotom's appliances, Shaymin's Gracidea, and what decides the others.
export default function FormPanel({ player, pokemon, busy, onChange }) {
  const [pending, setPending] = useState(null); // an appliance waiting for the move it replaces
  useEffect(() => setPending(null), [pokemon?.id, pokemon?.form]);
  const species = pokemon?.species;
  const label = formLabel(species, pokemon?.form);
  const actions = formActions(player, pokemon);
  const note = NOTES[species];
  if (!actions && !note) return null;
  const moves = ownedMoves(pokemon);
  const formMoves = ROTOM_MOVES.filter(Boolean);
  const pick = (form) => {
    const full = moves.length >= 4 && !moves.some((m) => formMoves.includes(m));
    if (form > 0 && full) setPending(form);
    else onChange({ action: "rotom", id: pokemon.id, form });
  };
  return (
    <section className="panel form-panel" aria-label="Form">
      <header>
        <h3>Form</h3>
        {label && <small>{label}</small>}
      </header>
      {note && <p className="muted small">{note}</p>}
      {actions?.kind === "appliance" && (
        <>
          <p className="muted small">
            {actions.available
              ? "Rotom can take over an appliance in the Old Chateau. Its form’s move replaces Thunder Shock."
              : "Rotom’s appliances are in the Old Chateau, which opens in Sinnoh after your second badge."}
          </p>
          <div className="button-row form-choices" role="group" aria-label="Rotom’s appliance">
            {["Normal", "Heat", "Wash", "Frost", "Fan", "Mow"].map((name, form) => (
              <button
                key={name}
                type="button"
                className={`btn ${actions.current === form ? "primary" : "secondary"}`}
                aria-pressed={actions.current === form}
                disabled={busy || !actions.available || actions.current === form}
                onClick={() => pick(form)}
              >
                {name}
              </button>
            ))}
          </div>
          {pending !== null && (
            <div className="form-replace" role="group" aria-label="Choose a move to forget">
              <p className="muted small">Rotom knows four moves. Which one should {moveName(ROTOM_MOVES[pending])} replace?</p>
              <div className="button-row">
                {moves.map((id) => (
                  <button key={id} type="button" className="btn secondary" disabled={busy} onClick={() => onChange({ action: "rotom", id: pokemon.id, form: pending, replace: id })}>
                    {moveName(id)}
                  </button>
                ))}
                <button type="button" className="btn ghost" onClick={() => setPending(null)}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}
      {actions?.kind === "gracidea" && (
        <>
          <p className="muted small">
            {actions.current
              ? "Shaymin keeps its Sky Forme until it freezes, night falls, or it is stored in a box."
              : "The Gracidea turns Shaymin into its Sky Forme by day, while it is in your party and neither fainted nor frozen."}
          </p>
          {!actions.current && (
            <button type="button" className="btn secondary" disabled={busy || !actions.available} onClick={() => onChange({ action: "gracidea", id: pokemon.id })}>
              Use Gracidea
            </button>
          )}
        </>
      )}
    </section>
  );
}
