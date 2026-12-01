import { FRIEND_BATTLE_LEVEL, FRIEND_TEAM_SIZE, friendPool, fillFriendTeam } from "../shared/friend-battle.js";
import React, { useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { createPortal } from "react-dom";
import { Icon, Sprite } from "./art";

// Choose exactly three owned Pokémon for a friend battle, from the party or the whole collection.
export default function BattleSetup({ title, player, busy, onConfirm, onClose, initialStyle = "singles", lockStyle = false, friends = [] }) {
  const first = ["doubles", "ffa", "quads"].includes(initialStyle) ? initialStyle : "singles";
  const [style, setStyle] = useState(first);
  // A three-way battle needs a third trainer: another friend, or a trainer AI.
  const [third, setThird] = useState("ai");
  // Quads (2v2): the host also picks their partner; the friend they tapped is the first opponent and "third" is the second.
  const [partner, setPartner] = useState("ai");
  const [source, setSource] = useState("party");
  const size = FRIEND_TEAM_SIZE[style];
  const team = friendPool(player, source);
  const [picked, setPicked] = useState(() => fillFriendTeam(friendPool(player, "party"), [], FRIEND_TEAM_SIZE[first].max));
  const toggle = (id) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < size.max ? [...now, id] : now));
  const choose = (next) => {
    setStyle(next);
    setPicked((now) => now.slice(0, FRIEND_TEAM_SIZE[next].max));
  };
  // Switching the list keeps whoever is also in the other list, then fills up to three from the top.
  const chooseSource = (next) => {
    setSource(next);
    setPicked((now) => fillFriendTeam(friendPool(player, next), now, size.max));
  };
  const short = team.length < size.min;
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
              {[["singles", "Singles"], ["doubles", "Doubles"], ["ffa", "Triples"], ["quads", "Quads"]].map(([id, label]) => (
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
            {style === "quads" && !lockStyle && (
              <div className="quads-seats">
                {[["Your partner", partner, setPartner, third], ["Second opponent", third, setThird, partner]].map(([label, value, set, other]) => (
                  <label key={label} className="muted small ffa-third">
                    {label}{" "}
                    <select value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
                      <option value="ai">Trainer AI</option>
                      {friends.filter((n) => n !== other || n === value).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            )}
            <p className="muted small">{style === "quads" ? "Quads: two teams of two trainers. Each trainer plays one Pokémon at a time and picks its moves; your partner's Pokémon fights beside yours. Bring exactly 3. If all of a trainer's Pokémon faint, their partner fights on alone; the team with no Pokémon left loses." : style === "ffa" ? "Triples: three trainers, one Pokémon each at a time, everyone picks in secret. Bring exactly 3. The last trainer standing wins." : style === "doubles" ? "Doubles: two Pokémon fight at a time on each side. Bring exactly 3: two fight at a time and the third waits. Your friend has to pick Doubles too." : "Singles: one Pokémon at a time. Bring exactly 3."}</p>
            <div className="segmented battle-source" role="group" aria-label="Pick from">
              {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
                <button key={id} type="button" className={source === id ? "active" : ""} aria-pressed={source === id} onClick={() => chooseSource(id)}>{label}</button>
              ))}
            </div>
            <p className="muted small">Choose exactly 3 Pokémon from your {source === "party" ? "party" : "collection"}. They'll lead in the order you tap them. Everyone battles at Lv. 50, with stats scaled to match. Their saved levels stay unchanged.</p>
            {short && <p className="small battle-setup-short" role="status">You need at least {size.min} Pokémon in your {source === "party" ? "party" : "collection"} for a friend battle{source === "party" ? ". Try your collection." : "."}</p>}
            <ul className="battle-setup-list" role="group" aria-label={source === "party" ? "Your party" : "Your collection"}>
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
              <button type="button" className="btn primary" disabled={busy || short || picked.length !== size.min} onClick={() => onConfirm({ mode: "owned", team: picked, source, style, ...(style === "ffa" ? { third } : style === "quads" ? { partner, third } : {}) })}>
                {picked.length === size.min ? `Battle · ${size.min} of ${size.max}` : `Pick ${size.min - picked.length} more · ${picked.length} of ${size.max}`}
              </button>
            </div>
      </div>
    </div>,
    document.body,
  );
}
