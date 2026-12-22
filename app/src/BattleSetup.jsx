import BattleItems, { battleChoices } from "./BattleItems";
import { FRIEND_BATTLE_LEVEL, FRIEND_TEAM_SIZE, friendPool, fillFriendTeam } from "../shared/friend-battle.js";
import React, { useState } from "react";
import TeamPicker from "./TeamPicker";
import { RoomRoster } from "./BattleRooms";
import { SourceTabs, CompetitivePicker } from "./Builds";
import { createPortal } from "react-dom";
import { roomPreviewCount } from "../shared/battle-rooms.js";
import { Icon, Sprite, ShinyMark } from "./art";

// Choose a public roster or private lineup from the player’s party and boxes.
export default function BattleSetup({ title, player, busy, onConfirm, onClose, initialStyle = "singles", lockStyle = false, friends = [], readyRoom = false, initialTeam = [], initialChoices = {}, roomPhase, allowedRoster = [], opponentRosters = [] }) {
  const first = ["doubles", "ffa", "quads"].includes(initialStyle) ? initialStyle : "singles";
  const [style, setStyle] = useState(first);
  // A three-way battle needs a third trainer: another friend, or a trainer AI.
  const [third, setThird] = useState("ai");
  // Quads (2v2): the host also picks their partner; the friend they tapped is the first opponent and "third" is the second.
  const [partner, setPartner] = useState("ai");
  const squadSize = FRIEND_TEAM_SIZE[style];
  const revealing = roomPhase === "roster";
  const liningUp = roomPhase === "lineup";
  const revealCount = roomPreviewCount(player);
  const size = revealing ? { min: revealCount, max: revealCount } : squadSize;
  // Everyone not away on an expedition can be picked from the party or the boxes. The server checks the same pool.
  const pool = friendPool(player, "collection");
  const away = new Set(player?.idleExpedition?.away || []);
  const [items, setItems] = useState(() => Object.fromEntries(Object.entries(initialChoices).filter(([, v]) => v && typeof v === "object" && Object.hasOwn(v, "item")).map(([id, v]) => [id, v.item])));
  const [builds, setBuilds] = useState(() => Object.fromEntries(Object.entries(initialChoices).map(([id, v]) => [id, typeof v === "string" ? v : v?.buildId]).filter(([, id]) => id))); // { pokemonId: buildId }: worn in this battle only, never saved on the Pokémon
  const canPick = (mon) => !away.has(mon.id) && (!liningUp || allowedRoster.includes(mon.id));
  const [picked, setPicked] = useState(() => liningUp
    ? initialTeam.filter(id => allowedRoster.includes(id) && pool.some(c => c.id === id)).slice(0, FRIEND_TEAM_SIZE[first].max)
    : initialTeam.length
      ? fillFriendTeam(pool, initialTeam, revealing ? revealCount : FRIEND_TEAM_SIZE[first].max)
      : fillFriendTeam(friendPool(player, "party"), [], revealing ? revealCount : FRIEND_TEAM_SIZE[first].max));
  const [tab, setTab] = useState("collection"); // where the team is picked from: the Collection or the Competitive teams and builds
  const toggle = (id) => {
    setItems((now) => { const { [id]: _, ...rest } = now; return rest; });
    setBuilds((now) => { const { [id]: _, ...rest } = now; return rest; }); // picking from the Collection brings it as it is
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < size.max ? [...now, id] : now));
  };
  const choose = (next) => {
    setStyle(next);
    if (!revealing) setPicked((now) => now.slice(0, FRIEND_TEAM_SIZE[next].max));
  };
  const short = pool.filter(canPick).length < squadSize.min;
  const action = revealing ? "Reveal roster" : liningUp ? "Lock lineup" : readyRoom ? "Ready" : "Battle";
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
          <h2>{revealing ? "Pick your preview roster" : liningUp ? "Pick your private lineup" : "Pick your team"}</h2>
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
            {revealing ? `Choose ${revealCount} Pokémon. Everyone sees the rosters once all trainers submit.`
              : liningUp ? `Choose ${size.max} from your revealed roster. Your choices stay hidden while everyone locks in. The first ${style === "doubles" ? "two picks lead" : "pick leads"}.`
              : `Tap ${size.max} Pokémon; they lead in tap order. All battle at Lv. ${FRIEND_BATTLE_LEVEL}, saved levels unchanged.`}
          </p>
          {liningUp && opponentRosters.map(({ name, roster }) => <section key={name} className="battle-lineup-opponent">
            <strong>{name}</strong><RoomRoster roster={roster} label={`${name}’s revealed roster`} />
          </section>)}
          {short && <p className="small battle-setup-short" role="status">You need at least {squadSize.min} Pokémon available for a friend battle.</p>}
          {!revealing && <>
            <BattleItems player={player} picked={picked} builds={builds} items={items} onChange={setItems} />
            <SourceTabs value={tab} onChange={setTab} />
          </>}
          {liningUp && tab === "collection" ? (
            <div className="battle-private-lineup" role="group" aria-label="Your revealed roster">
              {allowedRoster.map(id => {
                const c = pool.find(mon => mon.id === id);
                if (!c) return null;
                const pos = picked.indexOf(id);
                return <button key={id} type="button" className="btn secondary" aria-pressed={pos >= 0}
                    aria-label={`${c.shiny ? "Shiny " : ""}${c.nickname || c.species}${pos >= 0 ? `, lineup slot ${pos + 1}` : ""}`}
                    disabled={busy || (pos < 0 && picked.length >= size.max)} onClick={() => toggle(id)}>
                  <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={44} />
                  <span>{c.nickname || c.species}{c.shiny && <> <ShinyMark /></>}</span>
                  {pos >= 0 && <small>Slot {pos + 1}</small>}
                </button>;
              })}
            </div>
          ) : tab === "collection" ? (
            <TeamPicker
              player={player}
              selected={picked}
              max={size.max}
              busy={busy}
              onToggle={toggle}
              canPick={canPick}
              note={(c) => (away.has(c.id) ? "Away on expedition" : null)}
              levelNote={`Battle Lv. ${FRIEND_BATTLE_LEVEL}`}
            />
          ) : (
            <CompetitivePicker privateLineup={liningUp} player={player} max={size.max} picked={picked} builds={builds} busy={busy} canPick={canPick} onChange={(ids, b) => { setPicked(ids); setBuilds(b); setItems(current => Object.fromEntries(Object.entries(current).filter(([id]) => ids.includes(id)))); }} />
          )}
        </div>
        <div className="battle-setup-actions">
          <button type="button" className="btn secondary team-setup-close" onClick={onClose}>Close</button>
          <button type="button" className="btn primary" disabled={busy || short || picked.length !== size.min} onClick={() => onConfirm({ mode: "owned", team: picked, source: "collection", style, builds: battleChoices(picked, builds, items), ...(style === "ffa" ? { third } : style === "quads" ? { partner, third } : {}) })}>
            {picked.length === size.min ? `${action} · ${size.min} of ${size.max}` : `Pick ${size.min - picked.length} more · ${picked.length} of ${size.max}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
