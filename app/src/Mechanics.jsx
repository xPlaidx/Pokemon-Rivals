// Settings → Tips & guides, "Mechanics": a reference for what Gen 4 changed, there whenever a player wants to look.
import React from "react";
import { catalog, speciesData, speciesLabel } from "../shared/game-data.js";
import changes from "../shared/data/gen4-changes.json";
import { CHANGED_ABILITIES, moveNumbers, ownChanges, OwnAbilities, OwnMoves } from "./gen4-changes-lists";

function Fold({ title, count, children }) {
  return (
    <details className="mechanics-fold">
      <summary>
        <span>{title}</span>
        {count != null && <small>{count}</small>}
      </summary>
      {children}
    </details>
  );
}

export default function Mechanics({ player }) {
  const own = ownChanges(player);
  const species = Object.entries(changes.abilities)
    .map(([id, [before, after]]) => ({ s: speciesData(id), before, after }))
    .sort((a, b) => a.s.number - b.s.number);
  const moves = Object.keys(changes.moves).sort((a, b) => catalog.moves[a].name.localeCompare(catalog.moves[b].name));
  return (
    <section className="panel mechanics-card" aria-label="Mechanics">
      <h3>Mechanics</h3>
      <p className="small muted">Battles follow Gen 4 (Platinum) rules. These are the changes from Gen 3.</p>
      {own && (
        <Fold title="Your Pokémon">
          <OwnAbilities changes={own} />
          <OwnMoves changes={own} />
        </Fold>
      )}
      <Fold title="Abilities that act differently" count={Object.keys(CHANGED_ABILITIES).length}>
        <ul className="mechanics-list">
          {Object.entries(CHANGED_ABILITIES).map(([name, text]) => (
            <li key={name}><strong>{name}</strong><span>{text}</span></li>
          ))}
        </ul>
      </Fold>
      <Fold title="Species with different abilities" count={species.length}>
        <ul className="mechanics-list">
          {species.map(({ s, before, after }) => (
            <li key={s.id}><strong>{speciesLabel(s.name)}</strong><span>{before.join(" or ")} → {after.join(" or ")}</span></li>
          ))}
        </ul>
      </Fold>
      <Fold title="Moves with new numbers" count={moves.length}>
        <ul className="mechanics-list">
          {moves.map((id) => (
            <li key={id}><strong>{catalog.moves[id].name}</strong><span>{moveNumbers(id)}</span></li>
          ))}
        </ul>
      </Fold>
      <Fold title="Moves, learning and builds">
        <ul className="split-points">
          <li>Pokémon you owned before keep the moves they knew, and can relearn them.</li>
          <li>What each species learns by level-up or TM follows Platinum.</li>
          <li>Builds use Smogon’s Gen 4 sets.</li>
          <li>New evolutions, baby Pokémon and items appear once you open Sinnoh.</li>
        </ul>
      </Fold>
    </section>
  );
}
