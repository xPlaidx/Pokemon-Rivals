import { FRIEND_BATTLE_LEVEL, FRIEND_TEAM_SIZE, friendPool, fillFriendTeam } from "../shared/friend-battle.js";
import React, { useState } from "react";
import TeamPicker from "./TeamPicker";
import { BuildChooser, BuildTeamChooser } from "./Builds";
import { createPortal } from "react-dom";
import { Icon } from "./art";

// Choose the team for a friend battle (exactly 3 today) from the party and boxes, laid out like the Collection screen.
export default function BattleSetup({ title, player, busy, onConfirm, onClose, initialStyle = "singles", lockStyle = false, friends = [] }) {
  const first = ["doubles", "ffa", "quads"].includes(initialStyle) ? initialStyle : "singles";
  const [style, setStyle] = useState(first);
  // A three-way battle needs a third trainer: another friend, or a trainer AI.
  const [third, setThird] = useState("ai");
  // Quads (2v2): the host also picks their partner; the friend they tapped is the first opponent and "third" is the second.
  const [partner, setPartner] = useState("ai");
  const size = FRIEND_TEAM_SIZE[style];
  // Everyone not away on an expedition can be picked from the party or the boxes. The server checks the same pool.
  const pool = friendPool(player, "collection");
  const away = new Set(player?.idleExpedition?.away || []);
  const [builds, setBuilds] = useState({}); // { pokemonId: buildId }: worn in this battle only, never saved on the Pokémon
  const [picked, setPicked] = useState(() => fillFriendTeam(friendPool(player, "party"), [], FRIEND_TEAM_SIZE[first].max));
  const toggle = (id) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < size.max ? [...now, id] : now));
  const choose = (next) => {
    setStyle(next);
    setPicked((now) => now.slice(0, FRIEND_TEAM_SIZE[next].max));
  };
  const short = pool.length < size.min;
  return createPortal(
    <div className="catch-summary-backdrop" data-popup-standard="off" onClick={onClose}>
      <div className="panel catch-summary battle-setup team-setup" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{title}</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="team-setup-body">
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
          <p className="muted small">
            {style === "quads" ? "Quads: two teams of two trainers, one Pokémon each at a time; your partner fights beside you. If a trainer runs out, their partner fights on alone." : style === "ffa" ? "Triples: three trainers, everyone picks in secret. Last one standing wins." : style === "doubles" ? "Doubles: two fight at a time, the third waits. Your friend picks Doubles too." : "Singles: one Pokémon at a time."}{" "}
            Tap {size.max} Pokémon; they lead in tap order. All battle at Lv. {FRIEND_BATTLE_LEVEL}, saved levels unchanged.
          </p>
          {short && <p className="small battle-setup-short" role="status">You need at least {size.min} Pokémon available for a friend battle.</p>}
          <BuildTeamChooser player={player} max={size.max} canPick={(c) => !away.has(c.id)} onPick={(ids, b) => { setPicked(ids); setBuilds(b); }} />
          {picked.map((id) => <BuildChooser key={id} player={player} pokemonId={id} value={builds[id]} onChange={(b) => setBuilds((now) => ({ ...now, [id]: b }))} />)}
          <TeamPicker
            player={player}
            selected={picked}
            max={size.max}
            busy={busy}
            onToggle={toggle}
            canPick={(c) => !away.has(c.id)}
            note={(c) => (away.has(c.id) ? "Away on expedition" : null)}
            levelNote={`Battle Lv. ${FRIEND_BATTLE_LEVEL}`}
          />
        </div>
        <div className="battle-setup-actions">
          <button type="button" className="btn secondary team-setup-close" onClick={onClose}>Close</button>
          <button type="button" className="btn primary" disabled={busy || short || picked.length !== size.min} onClick={() => onConfirm({ mode: "owned", team: picked, source: "collection", style, builds: Object.fromEntries(Object.entries(builds).filter(([id, b]) => b && picked.includes(id))), ...(style === "ffa" ? { third } : style === "quads" ? { partner, third } : {}) })}>
            {picked.length === size.min ? `Battle · ${size.min} of ${size.max}` : `Pick ${size.min - picked.length} more · ${picked.length} of ${size.max}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
