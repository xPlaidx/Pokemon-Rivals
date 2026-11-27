import React from "react";
import { createPortal } from "react-dom";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { moveChanges } from "../shared/gen4-notice.js";
import { Sprite } from "./art";

const named = (c) => c?.nickname || speciesLabel(c?.species || "", true);

// Shown once to a player who had Pokémon before the Gen 4 update: what stays, and what changes for their own.
export default function Gen4Popup({ player, onClose }) {
  const notice = player.gen4Notice;
  const owned = new Map((player.party || []).map((c) => [c.id, c]));
  const abilities = (notice.abilities || []).filter((a) => owned.has(a.id));
  const moves = (notice.moves || [])
    .map((m) => ({ ...m, owners: m.owners.filter((id) => owned.has(id)), changes: moveChanges(m.id) }))
    .filter((m) => m.owners.length && m.changes.length);
  return createPortal(
    <div className="catch-summary-backdrop">
      <div className="panel catch-summary split-popup gen4-popup" role="dialog" aria-modal="true" aria-labelledby="gen4-title">
        <span className="eyebrow">GEN 4 UPDATE</span>
        <h2 id="gen4-title">What changes for your Pokémon</h2>
        <p>Battles now follow Gen 4 (Platinum) rules, for you, trainers and friends alike.</p>

        <h3>What stays the same</h3>
        <ul className="split-points">
          <li>Levels, Natures, IVs, EVs and held items.</li>
          <li>Every move your Pokémon know now. Moves they have learned can still be relearned.</li>
        </ul>

        <h3>Abilities</h3>
        {abilities.length ? (
          <>
            <p className="small">{abilities.length === 1 ? "One of your Pokémon has" : `${abilities.length} of your Pokémon have`} a different ability:</p>
            <ul className="gen4-list">
              {abilities.map((a) => (
                <li key={a.id}>
                  <Sprite species={owned.get(a.id).species} shiny={owned.get(a.id).shiny} size={36} />
                  <span>
                    <strong>{named(owned.get(a.id))}</strong>
                    <small>{a.from} → {a.to}</small>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="small">None of your Pokémon change ability.</p>
        )}

        <h3>Moves</h3>
        {moves.length ? (
          <>
            <p className="small">Platinum changed the numbers of {moves.length === 1 ? "a move" : `${moves.length} moves`} your Pokémon know:</p>
            <ul className="gen4-list">
              {moves.map((m) => (
                <li key={m.id}>
                  <span>
                    <strong>{catalog.moves[m.id].name}</strong>
                    <small>{m.changes.map((c) => `${c.label[0].toUpperCase()}${c.label.slice(1)} ${c.from} → ${c.to}`).join(" · ")}</small>
                    <small className="muted">{m.owners.slice(0, 4).map((id) => named(owned.get(id))).join(", ")}{m.owners.length > 4 ? ` and ${m.owners.length - 4} more` : ""}</small>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="small">None of the moves your Pokémon know changed their numbers.</p>
        )}
        <p className="small">New moves arrive, and what each species learns by level-up or TM now follows Platinum.</p>

        <h3>Builds</h3>
        <ul className="split-points">
          <li>Fit scores now use your Pokémon’s Gen 4 abilities and move numbers.</li>
          <li>The Smogon competitive sets are still their Gen 3 sets, so a set may not match a changed ability or move.</li>
          <li>Suggestions worked out by Rivals use Platinum’s abilities and learnsets.</li>
        </ul>
        {abilities.length > 0 && <p className="small">Check the Builds on any Pokémon whose ability changed.</p>}

        <p className="muted small">New evolutions, baby Pokémon and items appear once you open Sinnoh, after Hoenn’s Champion.</p>
        <button type="button" className="btn primary" onClick={onClose}>Got it</button>
      </div>
    </div>,
    document.body,
  );
}
