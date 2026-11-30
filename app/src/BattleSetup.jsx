import { FRIEND_BATTLE_LEVEL, FRIEND_TEAM_SIZE } from "../shared/friend-battle.js";
import React, { useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { createPortal } from "react-dom";
import { Icon, Sprite } from "./art";

// Choose up to three owned Pokémon for a friend battle.
export default function BattleSetup({ title, team, busy, onConfirm, onClose, initialStyle = "singles", lockStyle = false, friends = [] }) {
  const first = ["doubles", "ffa"].includes(initialStyle) ? initialStyle : "singles";
  const [style, setStyle] = useState(first);
  // A three-way battle needs a third trainer: another friend, or a trainer AI.
  const [third, setThird] = useState("ai");
  const size = FRIEND_TEAM_SIZE[style];
  const [picked, setPicked] = useState(() => team.slice(0, FRIEND_TEAM_SIZE[first].max).map((c) => c.id));
  const toggle = (id) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < size.max ? [...now, id] : now));
  const choose = (next) => {
    setStyle(next);
    setPicked((now) => now.slice(0, FRIEND_TEAM_SIZE[next].max));
  };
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
            {!lockStyle && <div className="segmented battle-style" role="group" aria-label="Battle style">
              {[["singles", "Singles"], ["doubles", "Doubles"], ["ffa", "Three-way"]].map(([id, label]) => (
                <button key={id} type="button" className={style === id ? "active" : ""} aria-pressed={style === id} onClick={() => choose(id)}>{label}</button>
              ))}
            </div>}
            {style === "ffa" && !lockStyle && (
              <label className="muted small ffa-third">
                Third trainer{" "}
                <select value={third} onChange={(e) => setThird(e.target.value)} aria-label="Third trainer">
                  <option value="ai">Trainer AI</option>
                  {friends.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}
            <p className="muted small">{style === "ffa" ? "Three-way: three trainers, one Pokémon each at a time, everyone picks in secret. Bring 1 to 3. The last trainer standing wins." : style === "doubles" ? "Doubles: two Pokémon fight at a time on each side. Bring 2 to 4. Your friend has to pick Doubles too." : "Singles: one Pokémon at a time. Bring 1 to 3."}</p>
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
                      disabled={at < 0 && picked.length >= size.max}
                      onClick={() => toggle(c.id)}
                    >
                      <span className="battle-setup-order" aria-hidden="true">{at >= 0 ? at + 1 : ""}</span>
                      <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={44} />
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
              <button type="button" className="btn primary" disabled={busy || picked.length < size.min} onClick={() => onConfirm({ mode: "owned", team: picked, style, ...(style === "ffa" ? { third } : {}) })}>
                Battle · {picked.length} of {size.max}
              </button>
            </div>
      </div>
    </div>,
    document.body,
  );
}
