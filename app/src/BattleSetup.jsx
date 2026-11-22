import { FRIEND_BATTLE_LEVEL } from "../shared/friend-battle.js";
import React, { useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { createPortal } from "react-dom";
import { Icon, Sprite } from "./art";

// Choose up to three owned Pokémon for a friend battle.
export default function BattleSetup({ title, team, busy, onConfirm, onClose }) {
  const [picked, setPicked] = useState(() => team.slice(0, 3).map((c) => c.id));
  const toggle = (id) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < 3 ? [...now, id] : now));
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{title}</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
            <h2>Pick your team</h2>
            <p className="muted small">Choose up to 3 Pokémon from your party. They'll lead in the order you tap them. Everyone battles at Lv. 50, with stats scaled to match. Their saved levels stay unchanged.</p>
            <ul className="battle-setup-list" role="group" aria-label="Your party">
              {team.map((c) => {
                const at = picked.indexOf(c.id);
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`battle-setup-pick${at >= 0 ? " picked" : ""}`}
                      aria-pressed={at >= 0}
                      disabled={at < 0 && picked.length >= 3}
                      onClick={() => toggle(c.id)}
                    >
                      <span className="battle-setup-order" aria-hidden="true">{at >= 0 ? at + 1 : ""}</span>
                      <Sprite species={c.species} shiny={c.shiny} size={44} />
                      <span className="battle-setup-name">
                        <strong>{c.nickname || speciesLabel(c.species)}</strong>
                        <small>Battle Lv. {FRIEND_BATTLE_LEVEL}</small>
                        {c.types?.length > 0 && (
                          <span className="type-list party-types">
                            {c.types.map((t) => (
                              <span className={`type ${t.toLowerCase()}`} key={t}>{t}</span>
                            ))}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="battle-setup-actions">
              <button type="button" className="btn primary" disabled={busy || picked.length < 1} onClick={() => onConfirm({ mode: "owned", team: picked })}>
                Battle · {picked.length} of 3
              </button>
            </div>
      </div>
    </div>,
    document.body,
  );
}
