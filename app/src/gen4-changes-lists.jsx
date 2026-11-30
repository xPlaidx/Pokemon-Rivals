// The lists of what Gen 4 changes, shared by the one-time popup (Gen4Popup.jsx) and Settings → Mechanics.
import React from "react";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { moveChanges } from "../shared/gen4-notice.js";
import behaviour from "../shared/data/gen4-ability-behaviour.json";
import { Sprite } from "./art";

export const CHANGED_ABILITIES = behaviour.changed;
const named = (c) => c?.nickname || speciesLabel(c?.species || "", true);
const cap = (text) => text[0].toUpperCase() + text.slice(1);
export const moveNumbers = (id) => moveChanges(id).map((c) => `${cap(c.label)} ${c.from} → ${c.to}`).join(" · ");

// A player's own changes. Abilities with a new name and moves with new numbers come from the notice made as the save
// was converted; abilities that act differently are read from the Pokémon they own.
export function ownChanges(player) {
  const notice = player?.gen4Notice;
  if (!notice) return null;
  const owned = new Map((player.party || []).map((c) => [c.id, c]));
  const renamed = (notice.abilities || []).filter((a) => owned.has(a.id));
  const switched = new Set(renamed.map((a) => a.id));
  const acting = (player.party || []).filter((c) => !switched.has(c.id) && CHANGED_ABILITIES[c.ability]);
  const moves = (notice.moves || [])
    .map((m) => ({ ...m, owners: m.owners.filter((id) => owned.has(id)) }))
    .filter((m) => m.owners.length && moveChanges(m.id).length);
  return { owned, renamed, acting, moves };
}

function Row({ mon, title, children }) {
  return (
    <li>
      {mon && <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={36} />}
      <span>
        <strong>{title}</strong>
        {children}
      </span>
    </li>
  );
}

export function OwnAbilities({ changes }) {
  const { owned, renamed, acting } = changes;
  return (
    <>
      {renamed.length ? (
        <>
          <p className="small">{renamed.length === 1 ? "One of your Pokémon has" : `${renamed.length} of your Pokémon have`} a different ability:</p>
          <ul className="gen4-list">
            {renamed.map((a) => (
              <Row key={a.id} mon={owned.get(a.id)} title={named(owned.get(a.id))}>
                <small>{a.from} → {a.to}</small>
                {CHANGED_ABILITIES[a.to] && <small className="muted">{CHANGED_ABILITIES[a.to]}</small>}
              </Row>
            ))}
          </ul>
        </>
      ) : (
        <p className="small">None of your Pokémon change ability.</p>
      )}
      {acting.length > 0 && (
        <>
          <p className="small">{acting.length === 1 ? "One keeps its ability, but it" : `${acting.length} keep their ability, but it`} now acts differently:</p>
          <ul className="gen4-list">
            {acting.map((c) => (
              <Row key={c.id} mon={c} title={`${named(c)} · ${c.ability}`}>
                <small>{CHANGED_ABILITIES[c.ability]}</small>
              </Row>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function OwnMoves({ changes }) {
  const { owned, moves } = changes;
  if (!moves.length) return <p className="small">None of the moves your Pokémon know changed their numbers.</p>;
  return (
    <>
      <p className="small">Platinum changed the numbers of {moves.length === 1 ? "a move" : `${moves.length} moves`} your Pokémon know:</p>
      <ul className="gen4-list">
        {moves.map((m) => (
          <Row key={m.id} title={catalog.moves[m.id].name}>
            <small>{moveNumbers(m.id)}</small>
            <small className="muted">{m.owners.slice(0, 4).map((id) => named(owned.get(id))).join(", ")}{m.owners.length > 4 ? ` and ${m.owners.length - 4} more` : ""}</small>
          </Row>
        ))}
      </ul>
    </>
  );
}
