import React from "react";
import { createPortal } from "react-dom";
import { RETRAIN_MS } from "../shared/split-update.js";
import { ItemIcon } from "./item-art";

// Shown once after the Gen 4 move split update.
export default function SplitPopup({ player, onClose }) {
  const until = new Date(player.splitUpdate?.until || Date.now() + RETRAIN_MS);
  return createPortal(
    <div className="catch-summary-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel catch-summary split-popup" role="dialog" aria-modal="true" aria-labelledby="split-title">
        <span className="eyebrow">BIG UPDATE</span>
        <h2 id="split-title">Moves now pick their own stat</h2>
        <p>
          Until now a move was physical or special by its <strong>type</strong>. Each move now has its <strong>own</strong> category, so Fire Punch, Bite and Waterfall
          use Attack, while Gust and Hyper Beam use Sp. Atk. About 50 moves changed.
        </p>
        <p>
          That can change how a Pokémon you trained plays, so everything you already own gets a <strong>free retrain</strong> to fix it:
        </p>
        <ul className="split-points">
          <li><strong>Move EVs:</strong> re-spread a Pokémon’s EV points between stats (the total stays the same).</li>
          <li><strong>Change Nature:</strong> pick a new Nature, once.</li>
        </ul>
        <p className="small">
          Open a Pokémon’s details to find <strong>Free retrain</strong>. It lasts until <strong>{until.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</strong> (two days). Pokémon you get later, and eggs that hatch after
          this update, already use the new rules.
        </p>
        <p className="split-gift">
          <span><ItemIcon id="naturemint" size={26} /> 1 Nature Mint</span>
          <span><ItemIcon id="punchingbag" size={26} /> 1 Punching Bag</span>
        </p>
        <p className="muted small">Added to your Bag as a thank-you.</p>
        <button type="button" className="btn primary" onClick={onClose}>Got it</button>
      </div>
    </div>,
    document.body,
  );
}
