import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Sprite, Icon } from "./art";
import { BackButton, AppSelect } from "./ui";
import IdlePokemonPicker from "./IdlePokemonPicker";
import { ITEMS } from "../shared/items.js";
import { itemUsable } from "../shared/region-content.js";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { BUILD_MOVES, BUILD_TEAM_SLOTS, buildMovePool, itemsOwned } from "../shared/builds.js";

const moveName = (id) => catalog.moves[id]?.name || id;
const nameOf = (c) => c.nickname || speciesLabel(c.species);
// Builds whose Pokémon is gone are hidden (they are cleaned up the next time the save is written).
export const buildsOf = (p, pokemonId) => (p.builds || []).filter((b) => b.pokemonId === pokemonId && p.party.some((c) => c.id === pokemonId));
const itemLabel = (id) => (id ? ITEMS[id]?.name || id : "No item");
// Held items you could put in a build: you only need to own one, and a build never uses it up.
export const buildItems = (p) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === "held" && !ITEMS[id].valuable && itemUsable(p, id) && itemsOwned(p, id) > 0).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));

// "As it is" or one of this Pokémon's builds: used by the Tower, Hall and friend battle pickers.
export function BuildChooser({ player: p, pokemonId, value, onChange, disabled }) {
  const list = buildsOf(p, pokemonId);
  if (!list.length) return null;
  return (
    <AppSelect label="Build" value={value || ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">As it is</option>
      {list.map((b) => <option key={b.id} value={b.id}>{b.name} · {itemLabel(b.item)}</option>)}
    </AppSelect>
  );
}
// A saved Team fills the picker: its Pokémon (still in your collection and allowed) and the build chosen for each.
export function BuildTeamChooser({ player: p, max, canPick = () => true, onPick }) {
  const teams = (p.buildTeams || []).filter((t) => t.slots.some((s) => p.party.some((c) => c.id === s.pokemonId)));
  if (!teams.length) return null;
  return (
    <AppSelect label="Saved team" value="" onChange={(e) => {
      const t = teams.find((x) => x.id === e.target.value);
      if (!t) return;
      const slots = t.slots.filter((s) => p.party.some((c) => c.id === s.pokemonId && canPick(c))).slice(0, max);
      onPick(slots.map((s) => s.pokemonId), Object.fromEntries(slots.filter((s) => s.buildId && p.builds?.some((b) => b.id === s.buildId)).map((s) => [s.pokemonId, s.buildId])));
    }}>
      <option value="">Use a saved team…</option>
      {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.slots.length})</option>)}
    </AppSelect>
  );
}

function Modal({ title, eyebrow, onClose, children, footer }) {
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup builds-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{eyebrow}</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>{title}</h2>
        <div className="tower-setup-scroll">{children}</div>
        {footer && <div className="tower-setup-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// Choose one Pokémon from the whole collection.
function PokemonPick({ player: p, busy, onClose, onPick, title = "Choose a Pokémon" }) {
  const [source, setSource] = useState("party");
  return (
    <Modal title={title} eyebrow="BUILDS" onClose={onClose}>
      <div className="ix-tabs" role="tablist">
        {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
        ))}
      </div>
      <IdlePokemonPicker player={p} source={source} selected={[]} busy={busy} max={1} onToggle={(id) => onPick(id)} />
    </Modal>
  );
}

function BuildEditor({ player: p, build, pokemonId, busy, onClose, onSave }) {
  const c = p.party.find((x) => x.id === (build?.pokemonId || pokemonId));
  const [name, setName] = useState(build?.name || "");
  const [item, setItem] = useState(build?.item || "");
  const [moves, setMoves] = useState(() => Array.from({ length: BUILD_MOVES }, (_, i) => build?.moves?.[i] || ""));
  if (!c) return null;
  const pool = buildMovePool(c);
  const chosen = moves.filter(Boolean);
  const items = buildItems(p);
  if (item && !items.includes(item)) items.push(item);
  const problem = !chosen.length ? "Choose at least one move." : new Set(chosen).size !== chosen.length ? "Each move can be used once." : null;
  return (
    <Modal title={build ? "Edit build" : "New build"} eyebrow={nameOf(c).toUpperCase()} onClose={onClose}
      footer={<>
        {problem && <p className="small frontier-problem" role="status">{problem}</p>}
        <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onSave({ ...(build ? { id: build.id } : {}), pokemonId: c.id, name: name.trim() || "Build", item: item || null, moves: chosen })}>Save build</button>
      </>}>
      <p className="muted small">Used only in the Battle Tower, Battle Hall and friend battles. {nameOf(c)} keeps its own item and moves everywhere else, and a build never uses up its item.</p>
      <label className="build-name">
        <span className="small muted">Name</span>
        <input type="text" value={name} maxLength={20} placeholder="Build name" onChange={(e) => setName(e.target.value)} />
      </label>
      <AppSelect label="Held item" value={item} onChange={(e) => setItem(e.target.value)}>
        <option value="">No item</option>
        {items.map((id) => <option key={id} value={id}>{ITEMS[id]?.name || id}</option>)}
      </AppSelect>
      {moves.map((m, i) => (
        <AppSelect key={i} label={`Move ${i + 1}`} value={m} onChange={(e) => setMoves((now) => now.map((x, j) => (j === i ? e.target.value : x)))}>
          <option value="">{i === 0 ? "Choose a move" : "No move"}</option>
          {pool.map((id) => <option key={id} value={id}>{moveName(id)}</option>)}
        </AppSelect>
      ))}
    </Modal>
  );
}

function TeamEditor({ player: p, team, busy, onClose, onSave }) {
  const [name, setName] = useState(team?.name || "");
  const [slots, setSlots] = useState(() => (team?.slots || []).filter((s) => p.party.some((c) => c.id === s.pokemonId)));
  const [adding, setAdding] = useState(false);
  const problem = !slots.length ? "Add at least one Pokémon." : null;
  return (
    <Modal title={team ? "Edit team" : "New team"} eyebrow="BUILDS" onClose={onClose}
      footer={<>
        {problem && <p className="small frontier-problem" role="status">{problem}</p>}
        <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onSave({ ...(team ? { id: team.id } : {}), name: name.trim() || "Team", slots })}>Save team</button>
      </>}>
      <p className="muted small">Up to {BUILD_TEAM_SLOTS} Pokémon, each with one of its builds or as it is. Pickers use as many as the battle allows, in this order.</p>
      <label className="build-name">
        <span className="small muted">Name</span>
        <input type="text" value={name} maxLength={20} placeholder="Team name" onChange={(e) => setName(e.target.value)} />
      </label>
      <ul className="build-list">
        {slots.map((s, i) => {
          const c = p.party.find((x) => x.id === s.pokemonId);
          return (
            <li key={s.pokemonId} className="build-row">
              <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
              <span className="build-row-main">
                <strong>{i + 1}. {nameOf(c)}</strong>
                <BuildChooser player={p} pokemonId={c.id} value={s.buildId} onChange={(buildId) => setSlots((now) => now.map((x) => (x.pokemonId === c.id ? { ...x, buildId } : x)))} />
              </span>
              <button type="button" className="btn ghost" aria-label={`Remove ${nameOf(c)}`} onClick={() => setSlots((now) => now.filter((x) => x.pokemonId !== c.id))}>Remove</button>
            </li>
          );
        })}
      </ul>
      {slots.length < BUILD_TEAM_SLOTS && <button type="button" className="btn secondary" disabled={busy} onClick={() => setAdding(true)}>Add Pokémon</button>}
      {adding && <PokemonPick player={p} busy={busy} onClose={() => setAdding(false)} onPick={(id) => { setAdding(false); setSlots((now) => (now.some((x) => x.pokemonId === id) ? now : [...now, { pokemonId: id, buildId: null }])); }} />}
    </Modal>
  );
}

// The Builds section of the Battles tab: a short card that opens the full screen.
export function BuildsCard({ player: p, onOpen }) {
  const builds = (p.builds || []).filter((b) => p.party.some((c) => c.id === b.pokemonId));
  return (
    <section className="panel builds-card" aria-label="Builds">
      <header className="builds-card-head">
        <span className="eyebrow">COMPETITIVE</span>
        <h2>Builds</h2>
      </header>
      <p className="muted small">Save an item and moves for a Pokémon, and group builds into teams for the Battle Frontier and friend battles. Your real Pokémon and Bag are never changed.</p>
      <div className="frontier-actions">
        <button type="button" className="btn primary" onClick={onOpen}>{builds.length ? `Manage builds (${builds.length})` : "Create a build"}</button>
      </div>
    </section>
  );
}

// The full Builds screen: your builds by Pokémon, and your saved teams.
export default function BuildsPage({ player: p, busy, onBack, onSaveBuild, onDeleteBuild, onSaveTeam, onDeleteTeam }) {
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(null); // { build?, pokemonId? }
  const [team, setTeam] = useState(null); // { team? }
  const builds = (p.builds || []).filter((b) => p.party.some((c) => c.id === b.pokemonId));
  const groups = [...new Set(builds.map((b) => b.pokemonId))].map((id) => p.party.find((c) => c.id === id));
  const teams = (p.buildTeams || []).filter((t) => t.slots.some((s) => p.party.some((c) => c.id === s.pokemonId)));
  return (
    <section className="builds-page">
      <header className="subpage-heading">
        <BackButton label="Back to Battles" onClick={onBack} />
        <h1 className="page-title"><Icon name="battle" size={26} /> Builds</h1>
      </header>
      <section className="panel">
        <h2>Teams</h2>
        {teams.length ? (
          <ul className="build-list">
            {teams.map((t) => (
              <li key={t.id} className="build-row">
                <span className="build-row-main">
                  <strong>{t.name}</strong>
                  <span className="build-team-sprites">
                    {t.slots.map((s) => { const c = p.party.find((x) => x.id === s.pokemonId); return c ? <Sprite key={s.pokemonId} species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={36} /> : null; })}
                  </span>
                </span>
                <button type="button" className="btn secondary" disabled={busy} onClick={() => setTeam({ team: t })}>Edit</button>
                <button type="button" className="btn ghost" disabled={busy} aria-label={`Delete ${t.name}`} onClick={() => onDeleteTeam(t.id)}>Delete</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted small">No saved teams yet. A team picks several builds in one tap when you enter the Tower or start a friend battle.</p>}
        <button type="button" className="btn secondary" disabled={busy || !p.party.length} onClick={() => setTeam({})}>New team</button>
      </section>
      <section className="panel">
        <h2>Builds</h2>
        {groups.length ? groups.map((c) => (
          <div key={c.id} className="build-group">
            <div className="build-group-head"><Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} /><strong>{nameOf(c)}</strong></div>
            <ul className="build-list">
              {builds.filter((b) => b.pokemonId === c.id).map((b) => (
                <li key={b.id} className="build-row">
                  <span className="build-row-main">
                    <strong>{b.name}</strong>
                    <small>{itemLabel(b.item)}</small>
                    <small>{b.moves.map(moveName).join(", ")}</small>
                  </span>
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => setEditing({ build: b })}>Edit</button>
                  <button type="button" className="btn ghost" disabled={busy} aria-label={`Delete ${b.name}`} onClick={() => onDeleteBuild(b.id)}>Delete</button>
                </li>
              ))}
            </ul>
          </div>
        )) : <p className="muted small">No builds yet. Pick a Pokémon, choose its held item and up to four moves, and save it.</p>}
        <button type="button" className="btn primary" disabled={busy || !p.party.length} onClick={() => setChoosing(true)}>New build</button>
      </section>
      {choosing && <PokemonPick player={p} busy={busy} onClose={() => setChoosing(false)} onPick={(id) => { setChoosing(false); setEditing({ pokemonId: id }); }} />}
      {editing && <BuildEditor player={p} build={editing.build} pokemonId={editing.pokemonId} busy={busy} onClose={() => setEditing(null)} onSave={async (b) => { setEditing(null); await onSaveBuild(b); }} />}
      {team && <TeamEditor player={p} team={team.team} busy={busy} onClose={() => setTeam(null)} onSave={async (t) => { setTeam(null); await onSaveTeam(t); }} />}
    </section>
  );
}
