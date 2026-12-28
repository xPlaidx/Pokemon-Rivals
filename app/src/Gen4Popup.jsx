import React from "react";
import { createPortal } from "react-dom";
import { ownChanges, OwnAbilities, OwnMoves } from "./gen4-changes-lists";

// Shown once to a player who had Pokémon before the Gen 4 update: what stays, and what changes for their own.
export default function Gen4Popup({ player, onClose }) {
  const changes = ownChanges(player);
  return createPortal(
    <div className="catch-summary-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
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
        <OwnAbilities changes={changes} />

        <h3>Moves</h3>
        <OwnMoves changes={changes} />
        <p className="small">New moves arrive, and what each species learns by level-up or TM now follows Platinum.</p>

        <h3>Builds</h3>
        <ul className="split-points">
          <li>Fit scores now use your Pokémon’s Gen 4 abilities and move numbers.</li>
          <li>Builds now use Smogon’s Gen 4 sets.</li>
          <li>Suggestions worked out by Rivals use Gen IV abilities and the combined Diamond/Pearl, Platinum and HeartGold/SoulSilver learnsets.</li>
        </ul>
        {(changes.renamed.length > 0 || changes.acting.length > 0) && <p className="small">Check the Builds on any Pokémon whose ability changed.</p>}

        <p className="muted small">New evolutions, baby Pokémon and items appear once you open Sinnoh, after Hoenn’s Champion.</p>
        <p className="muted small">You can read these changes again in Settings → Tips & guides.</p>
        <button type="button" className="btn primary" onClick={onClose}>Got it</button>
      </div>
    </div>,
    document.body,
  );
}
