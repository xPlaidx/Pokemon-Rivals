import BattleVenue from "./BattleVenue";
import { competitiveUnavailable, competitiveUnavailableReason } from "../shared/friend-battle.js";
import { currentBuildTraining, applyBuildTraining, EV_KEYS } from "../shared/build-training.js";
import TrainedBuildPreview from "./TrainedBuildPreview.jsx";
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAnchoredPicker } from "./surface-motion";
import { refreshedMotion } from "./refreshed-motion";
import "./motion-controls.css";
import { Sprite, FitSprite, Icon } from "./art";
import RosterOrder,{rosterMonView} from "./RosterOrder";
import { BackButton } from "./ui";
import { ItemIcon } from "./item-art";
import MoveCategory, { MoveStats } from "./MoveCategory";
import IdlePokemonPicker from "./IdlePokemonPicker";
import BuildFilters, { useBuildFilters } from "./BuildFilters";
import { ITEMS } from "../shared/items.js";
import { itemUsable } from "../shared/region-content.js";
import { catalog, speciesLabel, speciesData } from "../shared/game-data.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { BUILD_MOVES, BUILD_TEAM_SLOTS, buildCapacity, buildMovePool, itemsOwned } from "../shared/builds.js";

import { speciesWithForm } from "../shared/forms.js";
import { MAX_BUILD_CODE, buildImportResolution, buildImportMoveSource, decodeBuildCode, encodeBuildCode, matchingBuildPokemon } from "./build-codes.js";
import "./build-codes.css";
import "./competitive-workbench.css";
import { heldItemAcquisition } from "../shared/ai-acquisition.js";

import { FRIEND_BATTLE_LEVEL } from "../shared/friend-battle.js";

const BUILD_LEVEL_LABEL = `Lv. ${FRIEND_BATTLE_LEVEL}`;
const moveName = (id) => catalog.moves[id]?.name || id;
const nameOf = (c) => c.nickname || speciesLabel(c.species);
const TYPE_HEX = { Normal: "#a8a878", Fire: "#f08030", Water: "#6890f0", Electric: "#f8d030", Grass: "#78c850", Ice: "#98d8d8", Fighting: "#c03028", Poison: "#a040a0", Ground: "#e0c068", Flying: "#a890f0", Psychic: "#f85888", Bug: "#a8b820", Rock: "#b8a038", Ghost: "#705898", Dragon: "#7038f8", Dark: "#705848", Steel: "#b8b8d0", Fairy: "#ee99ac" };
const typesOf = (c) => (speciesData(c.species, c.form)?.types || c.types || ["Normal"]).filter(Boolean);
export const buildTintOf = (c) => TYPE_HEX[typesOf(c)[0]] || "#6a8f86";
const tintOf = buildTintOf;
// Builds whose Pokémon is gone are hidden (they are cleaned up the next time the save is written).
export const buildsOf = (p, pokemonId) => (p.builds || []).filter((b) => b.pokemonId === pokemonId && p.party.some((c) => c.id === pokemonId));
const itemLabel = (id) => (id ? ITEMS[id]?.name || id : "No item");
// Held items you could put in a build: you only need to own one, and a build never uses it up.
export const buildItems = (p) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === "held" && !ITEMS[id].valuable && itemUsable(p, id) && itemsOwned(p, id) > 0).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
const liveTeams = (p) => (p.buildTeams || []).filter((t) => t.slots.some((s) => p.party.some((c) => c.id === s.pokemonId)));
const liveBuilds = (p) => (p.builds || []).filter((b) => p.party.some((c) => c.id === b.pokemonId));

function Types({ c }) {
  return <span className="ct-types">{typesOf(c).map((t) => <span key={t} className={`type ${t.toLowerCase()}`}>{t}</span>)}</span>;
}
function ItemLine({ item }) {
  return (
    <span className="ct-item" data-empty={item ? "false" : "true"}>
      {item ? <ItemIcon id={item} size={20} /> : null}
      <span>{itemLabel(item)}</span>
    </span>
  );
}
// Up to four moves at a glance, each tinted by its type.
function MovePills({ ids, showSlots = false }) {
  const slots = showSlots ? Array.from({ length: BUILD_MOVES }, (_, i) => ids[i]) : ids.slice(0, BUILD_MOVES);
  return (
    <ul className="ct-pills" aria-label="Moves">
      {slots.map((id, i) => id
        ? <li key={i} className={`type ${String(catalog.moves[id]?.type || "Normal").toLowerCase()}`}>{moveName(id)}</li>
        : <li key={i} className="ct-code-blank" aria-label={`Move slot ${i + 1}: empty`}>—</li>)}
    </ul>
  );
}

// "Base" (no build) or one of this Pokémon's builds: used by the Tower, Hall and friend battle pickers.
export function BuildChooser({ player: p, pokemonId, value, onChange, disabled }) {
  const list = buildsOf(p, pokemonId);
  if (!list.length) return null;
  const options = [{ id: "", label: "Base" }, ...list.map((b) => ({ id: b.id, label: b.name, item: b.item }))];
  return (
    <div className="ct-chooser" role="radiogroup" aria-label="Build">
      {options.map((o) => (
        <button key={o.id || "none"} type="button" role="radio" aria-checked={(value || "") === o.id} disabled={disabled} className="ct-chip" onClick={() => onChange(o.id || null)}>
          {o.item && <ItemIcon id={o.item} size={18} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
// The two places a battle team comes from: your whole Collection, or your Competitive teams and builds.
export function SourceTabs({ value, onChange }) {
  return (
    <div className="ix-tabs ct-source" role="tablist" aria-label="Pick from">
      {[["collection", "Collection"], ["competitive", "Competitive"]].map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? "on" : ""} onClick={() => onChange(id)}>{label}</button>
      ))}
    </div>
  );
}
function LineupReview({ plan, max, replacing, busy, onApply, onCancel, previewRoster = false }) {
  const dialog = useRef(null);
  const title = useId();
  const { team, slots, names, outside, unavailable, left } = plan;
  const label = previewRoster ? "roster" : "lineup";
  useLayoutEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={dialog} className="panel ct-lineup-review" aria-labelledby={title} aria-describedby={title + "-details"}
      onCancel={e => { e.preventDefault(); onCancel(); }}
      onClick={e => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onCancel();
      }}>
      <h2 id={title}>Review saved team</h2>
      <div id={title + "-details"}>
        <strong>{team.name}</strong>
        {outside.length > 0 && <p>Not on your revealed roster: {outside.join(", ")}.</p>}
        {unavailable.length > 0 && <p>Unavailable: {unavailable.join(", ")}.</p>}
        {left.length > 0 && <p>Over the {max}-Pokémon limit: {left.join(", ")}.</p>}
        {slots.length ? <p className="ct-notice">New {label} ({slots.length}/{max}): {names.join(", ")}.</p>
          : <p className="muted">No eligible Pokémon. Your {label} hasn’t changed.</p>}
      </div>
      <div className="ct-review-actions">
        <button className="btn secondary" type="button" onClick={onCancel}>{slots.length ? "Cancel" : "Got it"}</button>
        {slots.length > 0 && <button className="btn primary" type="button" disabled={busy} onClick={onApply}>{`${replacing ? "Replace" : "Use"} ${label}`}</button>}
      </div>
    </dialog>
  );
}

// Competitive source: saved teams (one tap fills the lineup) and saved builds (tap to bring that Pokémon wearing it).
// `picked` is the lineup (Pokémon ids, in order) and `builds` the { pokemonId: buildId } worn in this battle only.
// When the battle brings fewer Pokémon than a team has, the first ones are used and the player is told.
export function CompetitivePicker({ player: p, max, picked, builds, canPick = () => true, note, busy = false, privateLineup = false, previewRoster = false, compactHelp = false, entryPreview, onChange }) {
  const [reviewId, setReviewId] = useState(null);
  const [used, setUsed] = useState(null);
  const teams = liveTeams(p);
  const list = [...liveBuilds(p)].sort((a, b) => nameOf(p.party.find((c) => c.id === a.pokemonId)).localeCompare(nameOf(p.party.find((c) => c.id === b.pokemonId))) || a.name.localeCompare(b.name));
  const mon = (id) => p.party.find((c) => c.id === id);
  const eligible = (c) => !competitiveUnavailable(p, c.id) && canPick(c);
  // Review only private friend lineups. Keep the selected lineup, builds and item
  // overrides untouched until the trainer accepts the eligible subset.
  const planTeam = (team) => {
    const usable = [], outside = [], unavailable = [];
    for (const slot of team.slots) {
      const c = mon(slot.pokemonId);
      if (c && eligible(c)) usable.push(slot);
      else if (!c || competitiveUnavailable(p, c.id) || note?.(c)) unavailable.push(c ? nameOf(c) : "Missing Pokémon");
      else outside.push(nameOf(c));
    }
    const names = slots => slots.map(s => nameOf(mon(s.pokemonId)));
    const slots = usable.slice(0, max);
    return { team, slots, names: names(slots), outside, unavailable, left: names(usable.slice(max)) };
  };
  const reviewing = teams.find(t => t.id === reviewId);
  const review = reviewing && planTeam(reviewing);
  const applyTeam = ({ team, slots, left, unavailable }) => {
    if (busy || ((privateLineup || previewRoster) && !slots.length)) return;
    setReviewId(null);
    setUsed({ id: team.id, name: team.name, max, left, unavailable });
    onChange(slots.map((s) => s.pokemonId), privateLineup ? {} : Object.fromEntries(slots.filter((s) => s.buildId && p.builds?.some((b) => b.id === s.buildId)).map((s) => [s.pokemonId, s.buildId])));
  };
  const chooseTeam = (team, opener) => {
    const plan = planTeam(team);
    if ((privateLineup || previewRoster) && plan.slots.length !== team.slots.length) {
      // Touch activation doesn't always focus a button in WebKit.
      opener.focus({ preventScroll: true });
      setReviewId(team.id);
    } else applyTeam(plan);
  };
  const tapBuild = (b) => {
    const c = mon(b.pokemonId);
    setUsed(null);
    if (!c || busy || !eligible(c)) return;
    const { [c.id]: _, ...rest } = builds;
    if (picked.includes(c.id)) onChange(builds[c.id] === b.id ? picked.filter((x) => x !== c.id) : picked, builds[c.id] === b.id ? rest : { ...builds, [c.id]: b.id });
    else if (picked.length < max) onChange([...picked, c.id], { ...builds, [c.id]: b.id });
    else if (max === 1) onChange([c.id], { [c.id]: b.id });
  };
  if (!teams.length && (privateLineup || !list.length)) return <p className="muted small ct-empty">{privateLineup ? "No saved teams. Pick from your locked roster in Collection." : "No teams or builds yet. Make them under Competitive Teams on the Battles tab."}</p>;
  return (
    <div className={privateLineup ? "ct-competitive ct-private-lineup" : "ct-competitive"}>
      {teams.length > 0 && (
        <section aria-label="Saved teams">
          <h3 className="ct-label">Teams</h3>
          <div className="ct-team-row">
            {teams.map((t) => (
              <button key={t.id} type="button" className="ct-team-pick" aria-pressed={used?.id === t.id} disabled={busy} aria-label={`Team ${t.name}`} onClick={e => chooseTeam(t, e.currentTarget)}>
                <strong>{t.name}</strong>
                <span className="ct-chip-sprites">{t.slots.slice(0, BUILD_TEAM_SLOTS).map((s) => { const c = mon(s.pokemonId),shown=c&&(entryPreview?.(c)||c); return shown ? <Sprite key={s.pokemonId} species={shown.species} form={shown.form} gender={shown.gender} shiny={shown.shiny} size={36} /> : null; })}</span>
              </button>
            ))}
          </div>
          {review && <LineupReview plan={review} max={max} replacing={picked.length > 0} busy={busy} previewRoster={previewRoster}
            onApply={() => applyTeam(review)} onCancel={() => setReviewId(null)} />}
          {used?.unavailable?.length > 0 && <p className="ct-notice" role="status">Unavailable: {used.unavailable.join(", ")}.</p>}
          {used && used.left.length > 0 && (
            <p className="ct-notice" role="status">This battle brings {used.max} Pokémon, so the first {used.max} of {used.name} will be used. Not brought: {used.left.join(", ")}.</p>
          )}
        </section>
      )}
      {previewRoster && !compactHelp && <p className="muted small">Build choices stay private and lock when you reveal your roster.</p>}
      {privateLineup && !compactHelp && <p className="muted small">Saved teams select Pokémon only. Their locked builds and held items stay unchanged.</p>}
      {!privateLineup && list.length > 0 && (
        <section aria-label="Saved builds">
          <h3 className="ct-label">Builds</h3>
          <div className="ct-build-grid">
            {list.map((b) => {
              const c = mon(b.pokemonId);
              const entry=entryPreview?.(c),shown=entry||c;
              const at = picked.indexOf(c.id);
              const on = at >= 0 && builds[c.id] === b.id;
              const reason = competitiveUnavailableReason(p,c.id) || note?.(c);
              const blocked = !eligible(c) || (!picked.includes(c.id) && picked.length >= max && max > 1);
              return (
                <button key={b.id} type="button" className="ct-build-pick" aria-pressed={on} disabled={busy || blocked} style={{ "--tint": tintOf(shown) }} aria-label={`${b.name}, ${nameOf(c)}${entry?", enters as "+speciesLabel(entry.species)+" level 5":""}${reason ? ", "+reason : on ? `, team slot ${at + 1}` : ""}`} onClick={() => tapBuild(b)}>
                  <Sprite species={shown.species} form={shown.form} gender={shown.gender} shiny={shown.shiny} size={48} />
                  <strong>{b.name}</strong>
                  <small>{entry?speciesLabel(entry.species)+" · Lv.\u00a05":nameOf(c)+" · "+(reason||BUILD_LEVEL_LABEL.replace(" ", "\u00a0"))}</small>
                  {entry?<small>From {nameOf(c)}{reason?" · "+reason:""}</small>:<ItemLine item={b.item} />}
                  {on && <span className="team-picked-order" aria-hidden="true">{at + 1}</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

// Swiping back (or any page Back) closes the top layer first: a sheet, an editor, then the Teams or Builds list. Only when
// nothing is open does it leave the screen. Each layer registers itself while it is mounted; the newest is closed first.
const backLayers = [];
function useBackLayer(close, active = true) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!active) return undefined;
    const layer = { close: () => latest.current() };
    backLayers.push(layer);
    return () => { const i = backLayers.indexOf(layer); if (i >= 0) backLayers.splice(i, 1); };
  }, [active]);
}
// How the page's back swipe should behave for the depth BuildsPage reports (0 Competitive Teams, 1 a list, 2 a sheet or editor):
// List entries from the Battles card's pills return directly to Battles; a list
// opened from the Teams hub returns to the hub. Any open sheet closes in place.
export function buildsGesture(deep, fallbackBackKey = "friends", directList = false) {
  if (!deep) return { gestureKey: "builds", backKey: fallbackBackKey, confirmBack: false };
  if (deep === 3) return { gestureKey: "builds:ask-ai", backKey: "builds:stay", confirmBack: true };
  return {
    gestureKey: directList ? "builds:direct-list" : "builds:list",
    backKey: deep === 2 ? "builds:stay" : directList ? fallbackBackKey : "builds",
    confirmBack: deep === 2,
  };
}
// Returns true when a layer took the Back; false means the page itself should go back to Battles.
export function handleBuildsBack() {
  const top = backLayers.at(-1);
  if (!top) return false;
  top.close();
  return true;
}

// An editor asks before throwing away edits: closing with unsaved changes shows "Discard changes?" instead.
function useDiscardGuard(dirty, onClose) {
  const [asking, setAsking] = useState(false);
  const requestClose = () => (dirty ? setAsking(true) : onClose());
  return { asking, setAsking, requestClose };
}
function DiscardBar({ onKeep, onDiscard }) {
  return (
    <div className="ct-discard" role="group" aria-label="Discard changes?">
      <p className="small">Discard your changes?</p>
      <button type="button" className="btn secondary" onClick={onKeep}>Keep editing</button>
      <button type="button" className="btn danger" onClick={onDiscard}>Discard</button>
    </div>
  );
}

// A sheet. Every sheet has its X in the upper right (the standard pins it instead of adding a second one) and a tap outside
// closes it. An editor passes `cancel` so its X and tap-outside ask about unsaved edits first.
function Modal({ title, eyebrow, onClose, cancel, children, footer, editTrigger, searchable = false }) {
  const dismiss = useRef(null), panel = useRef(null);
  useAnchoredPicker(panel, dismiss, searchable && !editTrigger);
  useLayoutEffect(() => {
    if (!editTrigger) return;
    // The menu lives in the native top layer. Hand off immediately without
    // focusing the text field (which would also bring up the keyboard).
    dismiss.current?.focus({ preventScroll: true });
    return () => {
      // PopupScrollLock removes inert in a MutationObserver after unmount.
      // Don't steal focus if another sheet opened or the user moved on.
      requestAnimationFrame(() => {
        if (editTrigger.isConnected && document.activeElement === document.body)
          editTrigger.focus({ preventScroll: true });
      });
    };
  }, [editTrigger]);
  const close = cancel || onClose;
  useBackLayer(close);
  // Fit the sheet to what is really visible, so the keyboard never covers the search box or the list.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      root.style.setProperty("--builds-vh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
      root.style.setProperty("--builds-vtop", `${Math.round(vv ? vv.offsetTop : 0)}px`);
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      root.style.removeProperty("--builds-vh");
      root.style.removeProperty("--builds-vtop");
    };
  }, []);
  return createPortal(
    <div className="catch-summary-backdrop builds-backdrop" data-build-handoff={editTrigger ? "" : undefined} onClick={close}>
      <div ref={panel} data-refreshed-arrival={searchable ? "local" : undefined} className="panel catch-summary battle-setup tower-setup builds-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{eyebrow}</span>
          <button ref={dismiss} type="button" className="icon-button" aria-label={`Close ${title.toLowerCase()}`} onClick={close}><Icon name="close" /></button>
        </div>
        <h2>{title}</h2>
        <div className="tower-setup-scroll">{children}</div>
        {footer && <div className="tower-setup-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}


function LineupBuildPick({ player: p, taken, busy, onPick }) {
  const roster = new Map(p.party.map((c) => [c.id, c]));
  const builds = liveBuilds(p).sort((a, b) => a.name.localeCompare(b.name));
  const filters = useBuildFilters(p, builds);
  const matches = filters.matches;
  if (!builds.length) return <p className="muted small ct-empty">No saved builds yet. Make one in Movesets Builds, or add a Pokémon from Party or Collection.</p>;
  return (
    <section aria-label="Moveset Builds">
      <BuildFilters filters={filters}/>
      {matches.length ? <div className="ct-build-grid">
        {matches.map((b) => {
          const c = roster.get(b.pokemonId);
          const used = taken.includes(c.id);
          return (
            <button key={b.id} type="button" className="ct-build-pick" disabled={busy || used} style={{ "--tint": tintOf(c) }}
              aria-label={`${b.name}, ${nameOf(c)}${used ? ", already in this lineup" : ""}`} onClick={() => onPick(c.id, b.id)}>
              <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={48} />
              <strong>{b.name}</strong>
              <small>{nameOf(c)} · {BUILD_LEVEL_LABEL}</small>
              <ItemLine item={b.item} />
              <small>{used ? "Already in lineup" : b.moves.map(moveName).join(" · ")}</small>
            </button>
          );
        })}
      </div> : <p className="muted small ct-empty" role="status">No builds match your filters.</p>}
    </section>
  );
}

// Choose from the whole collection; lineup editors can also pick a saved build directly.
function PokemonPick({ player: p, busy, onClose, onPick, onPickBuild, taken = [], initialSource = "party", title = "Choose a Pokémon" }) {
  const [source, setSource] = useState(initialSource);
  return (
    <Modal title={title} eyebrow="COMPETITIVE TEAMS" onClose={onClose}>
      <div className="ix-tabs" role="tablist">
        {(onPickBuild ? [["party", "Party"], ["collection", "Collection"], ["builds", "Moveset Builds"]] : [["party", "Party"], ["collection", "Collection"]]).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
        ))}
      </div>
      {source === "builds" && onPickBuild
        ? <LineupBuildPick player={p} taken={taken} busy={busy} onPick={onPickBuild} />
        : <IdlePokemonPicker player={p} source={source} selected={taken} busy={busy} max={taken.length + 1} displayLevel={FRIEND_BATTLE_LEVEL} canPick={(c) => !taken.includes(c.id)} onToggle={(id) => onPick(id)} />}
    </Modal>
  );
}

// A searchable list sheet: used for held items and moves.
function ListSheet({ title, eyebrow, onClose, query, setQuery, placeholder, children, footer }) {
  return (
    <Modal searchable title={title} eyebrow={eyebrow} onClose={onClose} footer={footer}>
      <label className="build-name ct-sheet-search">
        <span className="small muted">Search</span>
        <input type="search" value={query} placeholder={placeholder} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="ct-sheet-list" role="listbox" aria-label={title}>{children}</div>
    </Modal>
  );
}
const matches = (text, q) => !q.trim() || String(text).toLowerCase().includes(q.trim().toLowerCase());

function ItemSheet({ player: p, current, onPick, onClose }) {
  const [query, setQuery] = useState("");
  const items = buildItems(p);
  if (current && !items.includes(current)) items.push(current);
  const shown = items.filter((id) => matches(ITEMS[id]?.name || id, query));
  return (
    <ListSheet title="Held item" eyebrow="BUILD" onClose={onClose} query={query} setQuery={setQuery} placeholder="Find an item">
      {matches("No item", query) && (
        <button type="button" role="option" aria-selected={!current} className="ct-sheet-row" onClick={() => onPick("")}>
          <span className="ct-sheet-icon" aria-hidden="true" />
          <span className="ct-sheet-main"><strong>No item</strong></span>
          {!current && <Icon name="check" size={18} />}
        </button>
      )}
      {shown.map((id) => (
        <button key={id} type="button" role="option" aria-selected={current === id} className="ct-sheet-row" onClick={() => onPick(id)}>
          <span className="ct-sheet-icon"><ItemIcon id={id} size={28} /></span>
          <span className="ct-sheet-main"><strong>{ITEMS[id]?.name || id}</strong></span>
          {current === id && <Icon name="check" size={18} />}
        </button>
      ))}
      {!shown.length && !matches("No item", query) && <p className="muted small">No held item matches “{query}”.</p>}
    </ListSheet>
  );
}

// Replacing a move picks one and closes. Adding keeps the sheet open so all the empty slots can be filled in one go.
function MoveSheet({ player, pokemon: c, chosen, replacing, adding, onPick, onClose }) {
  const [query, setQuery] = useState("");
  const known = new Set(ownedMoves(c));
  const learned = new Set(c.learnedMoveIds || []);
  const pool = buildMovePool(c, player).filter((id) => matches(moveName(id), query) || matches(catalog.moves[id]?.type, query));
  const groups = [["Known now", pool.filter((id) => known.has(id))], ["Learned before", pool.filter((id) => !known.has(id) && learned.has(id))], ["Unlocked TMs", pool.filter((id) => !known.has(id) && !learned.has(id))]].filter(([, list]) => list.length);
  return (
    <ListSheet title={replacing ? "Change move" : "Add a move"} eyebrow={nameOf(c).toUpperCase()} onClose={onClose} query={query} setQuery={setQuery} placeholder="Name or type"
      footer={adding ? <button type="button" className="btn primary" onClick={onClose}>Done · {chosen.length} of {BUILD_MOVES}</button> : null}>
      {groups.map(([group, list]) => (
        <div key={group} role="group" aria-label={group}>
          <h4 className="move-picker-group">{group}</h4>
          {list.map((id) => {
            const m = catalog.moves[id];
            const used = chosen.includes(id) && id !== replacing && !adding;
            const picked = adding && chosen.includes(id);
            return (
              <button key={id} type="button" role="option" aria-selected={id === replacing || picked} disabled={used} className="ct-sheet-row ct-move-row" onClick={() => onPick(id)}>
                <span className="ct-sheet-main">
                  <strong>{m.name} <MoveCategory category={m.category} size={16} /></strong>
                  <MoveStats move={m} />
                </span>
                {used ? <small className="muted">In build</small> : picked ? <small className="muted">Added · tap to remove</small> : <span className={`type ${m.type.toLowerCase()}`}>{m.type}</span>}
              </button>
            );
          })}
        </div>
      ))}
      {!pool.length && <p className="muted small">No move matches “{query}”.</p>}
    </ListSheet>
  );
}

function PokemonHero({ c, children }) {
  return (
    <div className="ct-editor-hero" style={{ "--tint": tintOf(c) }}>
      <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={72} />
      <span className="ct-editor-hero-copy">
        <strong>{nameOf(c)}</strong>
        <span className="ct-editor-hero-meta"><small className="ct-level">{BUILD_LEVEL_LABEL}</small><Types c={c} /></span>
      </span>
      {children}
    </div>
  );
}

function BuildEditor({ player: p, build, pokemonId, busy, onClose, onSave, editTrigger }) {
  const c = p.party.find((x) => x.id === (build?.pokemonId || pokemonId));
  const [previewTraining, setPreviewTraining] = useState(() => c ? (build?.training ? {...currentBuildTraining(c),...applyBuildTraining(c,build.training)} : null) : null);
  const [name, setName] = useState(build?.name || "");
  const [item, setItem] = useState(build?.item || "");
  const [moves, setMoves] = useState(() => [...(build?.moves || [])].slice(0, BUILD_MOVES));
  const [sheet, setSheet] = useState(null); // { kind: "item" } | { kind: "move", index }
  const guard = useDiscardGuard(c && (name !== (build?.name || "") || item !== (build?.item || "") || JSON.stringify(moves) !== JSON.stringify([...(build?.moves || [])].slice(0, BUILD_MOVES)) || JSON.stringify(previewTraining) !== JSON.stringify(build?.training ? {...currentBuildTraining(c),...applyBuildTraining(c,build.training)} : null)), onClose);
  if (!c) return null;
  const shift = (i, by) => setMoves((now) => { const next = [...now]; const [m] = next.splice(i, 1); next.splice(i + by, 0, m); return next; });
  const adding = sheet?.kind === "move" && !!sheet.add;
  const pickMove = (id) => {
    if (adding) {
      // Add mode stays open: tap to add, tap again to take it back out, and it closes once every slot is full.
      const has = moves.includes(id);
      setMoves((now) => (now.includes(id) ? now.filter((m) => m !== id) : now.length < BUILD_MOVES ? [...now, id] : now));
      if (!has && moves.length + 1 >= BUILD_MOVES) setSheet(null);
      return;
    }
    setMoves((now) => now.map((m, i) => (i === sheet.index ? id : m)));
    setSheet(null);
  };
  return (
    <Modal editTrigger={editTrigger} title={build ? "Edit build" : "New build"} eyebrow={nameOf(c).toUpperCase()} onClose={onClose} cancel={guard.requestClose}
      footer={<>
        {guard.asking && <DiscardBar onKeep={() => guard.setAsking(false)} onDiscard={onClose} />}
        {!moves.length && <p className="small muted">You can save empty move slots and fill them in later.</p>}
        <button type="button" className="btn primary" disabled={busy} onClick={() => onSave({ ...(build ? { id: build.id } : {}), pokemonId: c.id, name: name.trim() || "Build", item: item || null, moves, training: previewTraining || currentBuildTraining(c) })}>Save build</button>
      </>}>
      <PokemonHero c={c} />
      <label className="build-name">
        <span className="small muted">Build name</span>
        <input type="text" value={name} maxLength={20} placeholder="Build" onChange={(e) => setName(e.target.value)} />
      </label>
      <TrainedBuildPreview mon={c} value={previewTraining} onChange={setPreviewTraining} compact/>
      <h3 className="ct-label">Held item</h3>
      <button type="button" className="ct-tile" onClick={() => setSheet({ kind: "item" })} aria-label={`Held item: ${itemLabel(item)}. Change`}>
        <span className="ct-sheet-icon">{item ? <ItemIcon id={item} size={28} /> : null}</span>
        <span className="ct-sheet-main"><strong>{itemLabel(item)}</strong><small className="muted">{item ? ITEMS[item]?.text || "Tap to change" : "Tap to choose an item"}</small></span>
        <Icon name="chevron" size={18} />
      </button>
      <h3 className="ct-label">Moves <small className="muted">{moves.length} of {BUILD_MOVES}</small></h3>
      <ol className="ct-move-slots">
        {Array.from({ length: BUILD_MOVES }, (_, i) => {
          const id = moves[i];
          const m = id && catalog.moves[id];
          return m ? (
            <li key={`${id}-${i}`} className="ct-move-slot filled" data-type={m.type.toLowerCase()}>
              <button type="button" className="ct-move-body" onClick={() => setSheet({ kind: "move", index: i })} aria-label={`${m.name}, ${m.type}. Change move ${i + 1}`}>
                <span className="ct-move-name"><strong>{m.name}</strong><MoveCategory category={m.category} size={16} /></span>
                <span className="ct-move-meta"><span className={`type ${m.type.toLowerCase()}`}>{m.type}</span><MoveStats move={m} /></span>
              </button>
              <span className="ct-slot-tools">
                <button type="button" className="ct-icon-btn" disabled={i === 0} aria-label={`Move ${m.name} up`} onClick={() => shift(i, -1)}><Icon name="up" size={18} /></button>
                <button type="button" className="ct-icon-btn" disabled={i >= moves.length - 1} aria-label={`Move ${m.name} down`} onClick={() => shift(i, 1)}><Icon name="down" size={18} /></button>
                <button type="button" className="ct-icon-btn" aria-label={`Remove ${m.name}`} onClick={() => setMoves((now) => now.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
              </span>
            </li>
          ) : (
            <li key={`empty-${i}`} className="ct-move-slot empty">
              <button type="button" className="ct-add" onClick={() => setSheet({ kind: "move", index: moves.length, add: true })}><Icon name="plus" size={18} /> Add a move</button>
            </li>
          );
        })}
      </ol>
      {sheet?.kind === "item" && <ItemSheet player={p} current={item} onClose={() => setSheet(null)} onPick={(id) => { setItem(id); setSheet(null); }} />}
      {sheet?.kind === "move" && <MoveSheet player={p} pokemon={c} chosen={moves} replacing={adding ? undefined : moves[sheet.index]} adding={adding} onClose={() => setSheet(null)} onPick={pickMove} />}
    </Modal>
  );
}

function TeamEditor({ player: p, team, busy, onClose, onSave }) {
  const [name, setName] = useState(team?.name || "");
  const [slots, setSlots] = useState(() => (team?.slots || []).filter((s) => p.party.some((c) => c.id === s.pokemonId)));
  const [adding, setAdding] = useState(false);
  const [pickFromBuilds, setPickFromBuilds] = useState(false);
  const initial = useRef(JSON.stringify([team?.name || "", slots]));
  const guard = useDiscardGuard(JSON.stringify([name, slots]) !== initial.current, onClose);
  const problem = !slots.length ? "Add at least one Pokémon." : null;
  const addSlot = (pokemonId, buildId = null) => {
    setPickFromBuilds(Boolean(buildId));
    setAdding(false);
    setSlots((now) => (now.some((x) => x.pokemonId === pokemonId) || now.length >= BUILD_TEAM_SLOTS ? now : [...now, { pokemonId, buildId }]));
  };
  const shift = (i, by) => setSlots((now) => { const next = [...now]; const [s] = next.splice(i, 1); next.splice(i + by, 0, s); return next; });
  return (
    <Modal title={team ? "Edit team" : "New team"} eyebrow="COMPETITIVE TEAMS" onClose={onClose} cancel={guard.requestClose}
      footer={<>
        {guard.asking && <DiscardBar onKeep={() => guard.setAsking(false)} onDiscard={onClose} />}
        {problem && <p className="small frontier-problem" role="status">{problem}</p>}
        <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onSave({ ...(team ? { id: team.id } : {}), name: name.trim() || "Team", slots })}>Save team</button>
      </>}>
      <label className="build-name">
        <span className="small muted">Name</span>
        <input type="text" value={name} maxLength={20} placeholder="Team name" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="roster-order-label-row"><h3 className="ct-label">Lineup <small className="muted">{slots.length} of {BUILD_TEAM_SLOTS}</small></h3><RosterOrder ids={slots.map(s=>s.pokemonId)} getMon={id=>rosterMonView(p,id,{builds:Object.fromEntries(slots.map(s=>[s.pokemonId,s.buildId]))})} onOrder={ids=>setSlots(now=>ids.map(id=>now.find(s=>s.pokemonId===id)).filter(Boolean))} busy={busy} leadCount={0}/></div>
      <p className="muted small ct-note">Save up to {BUILD_TEAM_SLOTS} Pokémon in order. Each battle format keeps its own lineup limit.</p>
      <ol className="ct-lineup">
        {Array.from({ length: BUILD_TEAM_SLOTS }, (_, i) => {
          const s = slots[i];
          const c = s && p.party.find((x) => x.id === s.pokemonId);
          if (!c) return <li key={`empty-${i}`} className="ct-lineup-slot empty"><button type="button" className="ct-add" disabled={busy} onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add Pokémon <small>slot {i + 1}</small></button></li>;
          const b = s.buildId ? p.builds?.find((x) => x.id === s.buildId) : null;
          return (
            <li key={s.pokemonId} className="ct-lineup-slot" style={{ "--tint": tintOf(c) }}>
              <div className="ct-lineup-main">
                <span className="ct-slot-no">{i + 1}</span>
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                <span className="ct-lineup-copy">
                  <strong>{nameOf(c)}</strong>
                  <small className="ct-level">{BUILD_LEVEL_LABEL}</small>
                  <Types c={c} />
                  <ItemLine item={b ? b.item : c.heldItem} />
                </span>
                <span className="ct-slot-tools">
                  <button type="button" className="ct-icon-btn" disabled={i === 0} aria-label={`Move ${nameOf(c)} up`} onClick={() => shift(i, -1)}><Icon name="up" size={18} /></button>
                  <button type="button" className="ct-icon-btn" disabled={i >= slots.length - 1} aria-label={`Move ${nameOf(c)} down`} onClick={() => shift(i, 1)}><Icon name="down" size={18} /></button>
                  <button type="button" className="ct-icon-btn" aria-label={`Remove ${nameOf(c)}`} onClick={() => setSlots((now) => now.filter((x) => x.pokemonId !== c.id))}><Icon name="close" size={18} /></button>
                </span>
              </div>
              <MovePills ids={b ? b.moves : ownedMoves(c)} />
              <BuildChooser player={p} pokemonId={c.id} value={s.buildId} onChange={(buildId) => setSlots((now) => now.map((x) => (x.pokemonId === c.id ? { ...x, buildId } : x)))} />
            </li>
          );
        })}
      </ol>
      {adding && <PokemonPick player={p} busy={busy} taken={slots.map((s) => s.pokemonId)} initialSource={pickFromBuilds ? "builds" : "party"} onClose={() => setAdding(false)} onPick={(id) => addSlot(id)} onPickBuild={addSlot} />}
    </Modal>
  );
}

// The scene behind the hero cards: a night sky with a big Poké Ball outline, in the same spirit as the Battle Frontier.
function HeroArt({ tone }) {
  return (
    <svg className="ct-art" viewBox="0 0 360 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`ct-sky-${tone}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone === "builds" ? "#0d2a2a" : "#0a1030"} />
          <stop offset=".6" stopColor={tone === "builds" ? "#1b4a46" : "#1d2a5a"} />
          <stop offset="1" stopColor={tone === "builds" ? "#3a3a7a" : "#5a3a7a"} />
        </linearGradient>
        <radialGradient id={`ct-glow-${tone}`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd86b" stopOpacity=".6" /><stop offset="1" stopColor="#ffd86b" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#ct-sky-${tone})`} />
      <circle cx="292" cy="80" r="86" fill={`url(#ct-glow-${tone})`} />
      <g fill="none" stroke="#ffd86b" strokeOpacity=".28" strokeWidth="3">
        <circle cx="292" cy="80" r="58" />
        <path d="M234 80h116" />
        <circle cx="292" cy="80" r="14" />
      </g>
      <g fill="#fff" opacity=".7">{[[24, 22, 1.4], [70, 48, 1], [120, 16, 1.2], [168, 38, 1], [214, 14, 1.4], [20, 110, 1], [96, 132, 1.1]].map(([x, y, r], i) => <circle key={i} className="ct-star" cx={x} cy={y} r={r} style={{ animationDelay: `${(i % 5) * 0.5}s` }} />)}</g>
    </svg>
  );
}
function HeroCard({ tone, eyebrow, title, chips, previews, onClick, label, shortcuts }) {
  const heading = <>
    <span className="ct-hero-copy">
      <span className="eyebrow">{eyebrow}</span>
      <span className="ct-hero-title">{title}</span>
    </span>
    <Icon name="chevron" size={22} className="ct-hero-chevron" />
  </>;
  const artwork = previews.length > 0 && <span className="ct-hero-sprites" aria-hidden="true">{previews}</span>;
  const classes = `panel ct-hero ct-${tone}`;
  if (shortcuts) return (
    <section className={classes + " ct-hero-with-shortcuts"} aria-label={`${title} card`}>
      <HeroArt tone={tone} />
      <div className="ct-hero-body">
        <button type="button" className="ct-hero-top ct-hero-route" aria-label={label || title} onClick={onClick}>{heading}</button>
        <div className="ct-hero-foot">
          <div className="ct-hero-chips">
            {shortcuts.map(({ name, count, go }) => <button key={name} type="button" className="ct-hero-chip"
              onClick={go} aria-label={`${name}, ${count}`}>{name} <span>{count}</span></button>)}
          </div>
          {artwork}
        </div>
      </div>
    </section>
  );
  return (
    <button type="button" className={classes} aria-label={label || title} onClick={onClick}>
      <HeroArt tone={tone} />
      <span className="ct-hero-body">
        <span className="ct-hero-top">{heading}</span>
        <span className="ct-hero-foot">
          <span className="ct-hero-chips">{chips.map(t => <span key={t} className="ct-hero-chip">{t}</span>)}</span>
          {artwork}
        </span>
      </span>
    </button>
  );
}
const sprite = (c, size = 40) => <Sprite key={c.id} species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={size} />;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The Competitive Teams card on the Battles tab: tap it to open the full screen.
export function BuildsCard({ player: p, onOpen }) {
  return <BattleVenue kind="teams" title="Competitive Teams" glyph="collection" artwork={<HeroArt tone="teams"/>} onOpen={()=>onOpen(null)}/>;
}

function Confirm({ label, name, onYes, disabled }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <span className="ct-confirm" role="group" aria-label={`Delete ${name}?`}>
      <button type="button" className="btn ghost" onClick={() => setAsk(false)}>Keep</button>
      <button type="button" className="btn danger" disabled={disabled} onClick={onYes}>Delete</button>
    </span>
  ) : (
    <button type="button" className="ct-icon-btn" disabled={disabled} aria-label={label} onClick={() => setAsk(true)}><Icon name="trash" size={18} /></button>
  );
}
function CardActions({ name, busy, onEdit, onCopy, onDelete }) {
  return (
    <div className="ct-actions">
      <button type="button" className="ct-icon-btn" disabled={busy} aria-label={`Edit ${name}`} onClick={onEdit}><Icon name="pencil" size={18} /></button>
      <button type="button" className="ct-icon-btn" disabled={busy} aria-label={`Duplicate ${name}`} onClick={onCopy}><Icon name="copy" size={18} /></button>
      <Confirm label={`Delete ${name}`} name={name} disabled={busy} onYes={onDelete} />
    </div>
  );
}

function TeamCard({ player: p, team: t, busy, onEdit, onCopy, onDelete }) {
  const mons = t.slots.map((s) => ({ s, c: p.party.find((x) => x.id === s.pokemonId) })).filter((x) => x.c);
  return (
    <article className="ct-card ct-team-card" style={{ "--tint": tintOf(mons[0].c) }} aria-label={`Team ${t.name}`}>
      <header className="ct-card-head"><span className="ct-card-title"><h3>{t.name}</h3><span className="ct-count">{mons.length}/{BUILD_TEAM_SLOTS}</span></span><CardActions name={t.name} busy={busy} onEdit={onEdit} onCopy={onCopy} onDelete={onDelete} /></header>
      <ol className="ct-slots">
        {mons.map(({ s, c }, i) => {
          const b = s.buildId ? p.builds?.find((x) => x.id === s.buildId) : null;
          return (
            <li key={c.id} className="ct-slot" style={{ "--tint": tintOf(c) }}>
              <span className="ct-slot-top">
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={44} />
                <span className="ct-slot-copy"><strong><em>{i + 1}</em> {nameOf(c)}</strong><small className="ct-level">{BUILD_LEVEL_LABEL}</small><Types c={c} /></span>
              </span>
              <ItemLine item={b ? b.item : c.heldItem} />
              {b && <small className="ct-build-tag">{b.name}</small>}
              <MovePills ids={b ? b.moves : ownedMoves(c)} />
            </li>
          );
        })}
      </ol>
    </article>
  );
}
function BuildCard({ build: b, pokemon: c, busy, onEdit, onCopy, onDelete, onShare }) {
  const menuId = useId();
  const trigger = useRef(null);
  const panel = useRef(null);
  const [menu, setMenu] = useState(null); // "actions" | "confirm"
  const open = !!menu;
  const close = (focus = true) => {
    panel.current?.close();
    setMenu(null);
    if (focus) trigger.current?.focus({ preventScroll: true });
  };
  useBackLayer(close, open);
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = panel.current;
    const button = trigger.current;
    // The native top layer escapes both the card's stacking context and sticky
    // navigation. Stay by the trigger when possible, otherwise center the panel.
    dialog.showModal();
    const place = () => {
      const rect = button.getBoundingClientRect();
      const header = button.closest(".builds-page")?.querySelector(".subpage-heading");
      const nav = document.querySelector(".bottom-nav");
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      const bottom = Math.min(innerHeight, nav?.getBoundingClientRect().top ?? innerHeight);
      const height = dialog.offsetHeight;
      const below = rect.bottom + 5;
      const above = rect.top - 5 - height;
      const visible = rect.top >= top && rect.bottom <= bottom;
      const y = below + height <= bottom - 8 ? below : above >= top + 8 ? above : null;
      const anchored = visible && y !== null;
      dialog.style.setProperty("--ct-build-origin", anchored
        ? `calc(100% - ${rect.width / 2}px) ${y === below ? "top" : "bottom"}`
        : "center");
      dialog.style.setProperty("--ct-build-anchor", anchored
        ? `${y}px ${innerWidth - rect.right}px auto auto`
        : "");
    };
    place();
    window.addEventListener("resize", place);
    const resize = new ResizeObserver(place);
    resize.observe(dialog);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", place);
      dialog.close();
    };
  }, [open]);
  useLayoutEffect(() => {
    if (menu) panel.current.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  }, [menu]);
  const action = (fn, focus = false) => { close(focus); fn(); };
  const editFromMenu = () => onEdit(refreshedMotion() ? trigger.current : null);
  return (
    <article className="ct-card ct-build-card" style={{ "--tint": tintOf(c) }} aria-label={`Build ${b.name}`}>
      <header className="ct-build-head">
        <button type="button" className="ct-build-identity" aria-label={`Edit ${b.name}`} disabled={busy} onClick={() => onEdit()}>
          <FitSprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={50} pad={3} />
          <span className="ct-build-copy">
            <span className="ct-build-name" role="heading" aria-level={3}>{b.name}</span>
            <span>{nameOf(c)} · <span className="ct-build-level">{BUILD_LEVEL_LABEL}</span></span>
          </span>
        </button>
        <div className="ct-build-overflow">
          <button ref={trigger} type="button" className="ct-icon-btn ct-build-more" aria-label={`More actions for ${b.name}`} aria-expanded={open} aria-haspopup="dialog"
            aria-controls={menu ? menuId : undefined} disabled={busy} onClick={() => setMenu("actions")}><span aria-hidden="true">•••</span></button>
          {/* Keep the open dialog out of SwipePage’s saved screen. */}
          {menu && createPortal(<dialog id={menuId} ref={panel} className="ct-build-action-panel" aria-modal="true"
            aria-label={menu === "confirm" ? `Delete ${b.name}?` : `Actions for ${b.name}`}
            onCancel={e => { e.preventDefault(); close(); }}
            onClick={e => {
              if (e.target !== e.currentTarget) return;
              const box = e.currentTarget.getBoundingClientRect();
              if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
            }}>
            {menu === "confirm" ? <>
              <strong>Delete this build?</strong>
              <button type="button" onClick={() => close()}>Keep build</button>
              <button type="button" className="ct-build-danger" disabled={busy} onClick={() => action(onDelete)}>Delete build</button>
            </> : <>
              <button type="button" disabled={busy} onClick={() => action(editFromMenu)}><Icon name="pencil" size={17} />Edit</button>
              <button type="button" disabled={busy} onClick={() => action(onCopy, true)}><Icon name="copy" size={17} />Duplicate</button>
              <button type="button" disabled={busy} onClick={() => action(() => onShare(trigger.current))}><Icon name="copy" size={17} />Share code</button>
              <button type="button" className="ct-build-danger" disabled={busy} onClick={() => setMenu("confirm")}><Icon name="trash" size={17} />Delete</button>
            </>}
          </dialog>, document.body)}
        </div>
      </header>
      <div className="ct-build-meta"><Types c={c} /><ItemLine item={b.item} /></div>
      <ul className="ct-build-moves" aria-label="Moves">
        {Array.from({ length: BUILD_MOVES }, (_, i) => {
          const id = b.moves[i];
          const m = id && catalog.moves[id];
          return m ? (
            <li key={id} className={`type ${m.type.toLowerCase()}`}>
              <strong>{m.name}</strong>
              <small>{m.power ? `${m.power} pwr` : "Status"} · {m.pp} PP</small>
            </li>
          ) : <li key={`empty-${i}`} className="ct-code-blank" aria-label={`Move slot ${i + 1}: empty`}>—</li>;
        })}
      </ul>
    </article>
  );
}

function BuildCodeShare({ build, pokemon, trigger, onClose }) {
  const [message, setMessage] = useState("");
  const input = useRef(null);
  let code = "";
  try { code = encodeBuildCode(pokemon, build); } catch { /* Invalid legacy presets cannot be exported. */ }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Code copied.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setMessage("Touch and hold the code, then tap Copy.");
    }
  };
  return <Modal title="Share build code" eyebrow="COMPETITIVE BUILDS" editTrigger={trigger} onClose={onClose}
    footer={code && <button type="button" className="btn primary" onClick={copy}>Copy code</button>}>
    <div className="ct-code-panel">
      <div className="ct-code-summary">
        <FitSprite species={pokemon.species} form={pokemon.form} size={48} pad={3} />
        <div><strong>{build.name}</strong><small>{speciesWithForm(speciesLabel(pokemon.species), pokemon.form)}</small></div>
      </div>
      <p className="muted small">Shares this preset’s species, form, moves, held item and any saved EV spread. It doesn’t share your Pokémon or account.</p>
      {code ? <label className="ct-code-field"><span>Build code</span><textarea ref={input} rows={2} readOnly value={code} spellCheck={false} /></label>
        : <p role="alert">This build can’t be shared. Review its moves and held item, then try again.</p>}
      {message && <p className="small" role="status">{message}</p>}
    </div>
  </Modal>;
}

const IMPORT_EV_LABELS = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed" };

function BuildCodeImport({ player, subjectId, busy, trigger, onClose, onSave, onBuyMart, onBuyBP, onLearnBuildMove, shopBlocked }) {
  const [code, setCode] = useState("");
  const [preset, setPreset] = useState(null);
  const [name, setName] = useState("");
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState(false);
  const [confirmPurchase, setConfirmPurchase] = useState(null);
  const [useCurrentEVs, setUseCurrentEVs] = useState(false);
  const inFlight = useRef(false);
  const matches = preset ? matchingBuildPokemon(player, preset, subjectId) : [];
  const pokemon = matches.find(c => c.id === choice);
  const resolution = pokemon && buildImportResolution(player, pokemon, preset, { useCurrentEVs });
  const missing = resolution ? [
    ...resolution.missingMoves.map(id => ({ key: `move:${id}`, id, label: moveName(id), source: buildImportMoveSource(player, pokemon, id) })),
    ...(resolution.missingItem ? [{ key: "item", label: itemLabel(preset.item), source: heldItemAcquisition(player, preset.item) }] : [])
  ] : [];
  const blocked = busy || acting || saving;
  const resetChoices = () => {
    setError("");
    setUseCurrentEVs(false);
    setConfirmPurchase(null);
  };
  const canSave = !!resolution && !confirmPurchase && !!name.trim();
  const acquire = async (entry) => {
    if (blocked || shopBlocked || inFlight.current || !entry.source) return;
    inFlight.current = true;
    setActing(true);
    setError("");
    try {
      const { learn, shop, id } = entry.source;
      const result = learn ? await onLearnBuildMove(pokemon.id, entry.id) :
        shop === "mart" ? await onBuyMart(id, 1, { reportError: false }) : await onBuyBP(id);
      if (result?.ok) setConfirmPurchase(null);
      else setError(result?.error || `Couldn’t add ${entry.label}. You can still save without it.`);
    } catch {
      setError(`Couldn’t add ${entry.label}. You can still save without it.`);
    } finally {
      inFlight.current = false;
      setActing(false);
    }
  };
  const review = () => {
    setError("");
    try {
      const next = decodeBuildCode(code);
      const eligible = matchingBuildPokemon(player, next, subjectId);
      resetChoices();
      setChoice(eligible.length === 1 ? eligible[0].id : "");
      setPreset(next);
      setName(next.name);
    } catch (e) { setError(e.message); }
  };
  const save = async () => {
    if (!canSave || blocked || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await onSave({ pokemonId: pokemon.id, name: name.trim(), moves: resolution.moves, item: resolution.item, ...(resolution.training ? { training: resolution.training } : {}) }, { reportError: false });
      if (result?.ok) onClose();
      else setError(result?.error || "Couldn’t save the build. Try again.");
    } catch {
      setError("Couldn’t save the build. Try again.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  const dismiss = () => { if (!inFlight.current) onClose(); };
  return <Modal title="Import build code" eyebrow="COMPETITIVE BUILDS" editTrigger={trigger} onClose={dismiss}
    footer={preset ? <div className="ct-code-buttons">
      <button type="button" className="btn" disabled={blocked} onClick={() => { setPreset(null); setName(""); resetChoices(); }}>Change code</button>
      <button type="button" className="btn primary" disabled={blocked || !canSave} onClick={save}>{saving ? "Saving…" : "Save build"}</button>
    </div> : <button type="button" className="btn primary" disabled={!code.trim() || busy} onClick={review}>Preview build</button>}>
    <div className="ct-code-panel">
      {!preset ? <>
        <p className="muted small">Paste a code from a friend to preview their preset.</p>
        <label className="ct-code-field"><span>Build code</span>
          <textarea rows={3} maxLength={MAX_BUILD_CODE} value={code} onChange={e => { setCode(e.target.value); setError(""); }}
            placeholder="RIVALS2.…" autoCapitalize="none" spellCheck={false} />
        </label>
      </> : <>
        <div className="ct-code-summary">
          <FitSprite species={preset.species} form={preset.form} size={48} pad={3} />
          <div><strong>{speciesWithForm(speciesLabel(preset.species), preset.form)}</strong><small>Imported preset</small></div>
        </div>
        <label className="ct-code-field">
          <span>Build name</span>
          <input type="text" value={name} maxLength={20} disabled={blocked}
            placeholder="Build name" autoCapitalize="sentences" onChange={e => setName(e.target.value.replace(/[\u0000-\u001f<>]/g, "").slice(0, 20))} />
        </label>
        {!pokemon && <><ItemLine item={preset.item} /><MovePills ids={preset.moves} /></>}
        {matches.length ? <label className="ct-code-field">
          <span>Use with your Pokémon</span>
          <select value={choice} disabled={blocked} onChange={e => { setChoice(e.target.value); resetChoices(); }}>
            <option value="" disabled>Choose a Pokémon</option>
            {matches.map((c, i) => <option key={c.id} value={c.id}>{nameOf(c)} · Lv. {c.level}{c.shiny ? " · Shiny" : ""}{matches.length > 1 ? ` · #${i + 1}` : ""}</option>)}
          </select>
        </label> : <p className="small frontier-problem">No matching Pokémon in {subjectId ? "this build list" : "your collection"}. You need this species and form.</p>}
        {resolution && <section className="ct-code-card" aria-label="Included in build">
          <strong>Included in build</strong>
          <ItemLine item={resolution.item} />
          <MovePills ids={resolution.moveSlots || resolution.moves} showSlots />
          {resolution.evsRequested && <p className="muted small">{useCurrentEVs ? "Using this Pokémon’s current EV spread." :
            resolution.evShortfall ? `Applying the earned EVs only. ${resolution.evShortfall} requested EVs aren’t trained yet.` :
            "Applying the EV spread in the code."}</p>}
        </section>}
        {missing.length > 0 && <section className="ct-code-card" aria-label="Not available">
          <strong>Not available</strong>
          <p className="muted small">Anything still missing will stay blank when you save.</p>
          {missing.map(entry => {
            const { source } = entry;
            const purchasable = source?.shop === "mart" ? onBuyMart : source?.shop === "bp" && onBuyBP;
            const confirming = confirmPurchase === entry.key;
            return <div key={entry.key} className="ct-code-missing">
              <div><strong>{entry.label}</strong><small>{source?.learn ? onLearnBuildMove ? "Can learn now" : "Can learn in Move Learner" : source?.text?.replace(/\. Unlock it to use this move immediately\.$/, "").replace(/\.\.$/, ".") || "Not available for this Pokémon."}</small></div>
              {source?.learn && onLearnBuildMove && <button type="button" className="btn" disabled={blocked || shopBlocked || !!confirmPurchase} aria-label={`Add move: ${entry.label}`} onClick={() => acquire(entry)}>Add move</button>}
              {!confirming && purchasable && <button type="button" className="btn" disabled={blocked || shopBlocked || !!confirmPurchase} aria-label={`Buy ${ITEMS[source.id]?.name || entry.label}`} onClick={() => setConfirmPurchase(entry.key)}>Buy</button>}
              {confirming && <div className="ct-code-confirm">
                <p className="small">Buy {ITEMS[source.id]?.name || entry.label} now? The purchase stays even if you close this preview.</p>
                <div className="ct-code-buttons">
                  <button type="button" className="btn" disabled={blocked} onClick={() => { setConfirmPurchase(null); setError(""); }}>Cancel purchase</button>
                  <button type="button" className="btn primary" disabled={blocked || shopBlocked} onClick={() => acquire(entry)}>{acting ? "Buying…" : "Confirm purchase"}</button>
                </div>
              </div>}
            </div>;
          })}
        </section>}
        {resolution?.evsRequested && <section className="ct-code-card" aria-label="Build EV spread">
          <strong>Build EV spread</strong>
          <dl className="ct-code-evs">{EV_KEYS.map(key => <div key={key}><dt>{IMPORT_EV_LABELS[key]}</dt><dd>{(useCurrentEVs ? currentBuildTraining(pokemon).evs : resolution.evsAvailable)[key]}{!useCurrentEVs && resolution.evsAvailable[key] < resolution.evsRequested[key] ? ` / ${resolution.evsRequested[key]}` : ""}</dd></div>)}</dl>
          {!useCurrentEVs && EV_KEYS.some(key => resolution.evsAvailable[key] < resolution.evsRequested[key]) && <p className="muted small">This Pokémon hasn’t trained the full spread. The build will use only the points it has earned.</p>}
          <label className="ct-code-toggle"><input type="checkbox" checked={useCurrentEVs} disabled={blocked} onChange={e => setUseCurrentEVs(e.target.checked)} />Use this Pokémon’s current EV spread instead</label>
        </section>}
        <p className="muted small">Saves a new preset. It won’t change your Pokémon’s equipped moves, held item, nature, ability or active EVs.</p>
      </>}
      {error && <p className="small frontier-problem" role="alert">{error}</p>}
    </div>
  </Modal>;
}

// The hub doubles as a small workbench: keep the destination cards, then
// surface the existing editors without a redundant list visit. The persisted
// arrays are append-ordered, not timestamped; "recently added" is literal.
function CompetitiveWorkbench({player:p, busy, onNewTeam, onNewBuild, onImport, onEditBuild, onEditTeam}){
 const latestBuilds=liveBuilds(p).slice(-3).reverse();
 const latestTeam=liveTeams(p).at(-1);
 const roster=latestTeam?.slots.map(slot=>p.party.find(c=>c.id===slot.pokemonId)).filter(Boolean)||[];
 const teamTypes=[...new Set(roster.flatMap(typesOf))];
 return <div className="ct-workbench">
   <div className="ct-workbench-actions" role="group" aria-label="Quick actions">
     <button type="button" className="btn secondary" disabled={busy||!p.party.length} onClick={onNewTeam}><Icon name="friends" size={21}/><span>New team</span></button>
     <button type="button" className="btn secondary" disabled={busy||!p.party.length} onClick={onNewBuild}><Icon name="plus" size={21}/><span>New build</span></button>
     <button type="button" className="btn secondary" disabled={busy} onClick={onImport}><Icon name="backup" size={21}/><span>Import code</span></button>
   </div>
   {latestBuilds.length>0&&<section className="panel ct-workbench-panel" aria-label="Recently added builds">
     <h2>Recently added builds</h2>
     <div className="ct-workbench-builds">
       {latestBuilds.map(b=>{
         const c=p.party.find(m=>m.id===b.pokemonId);
         return <button key={b.id} type="button" className="ct-workbench-build" aria-label={`Edit recent build ${b.name}`} disabled={busy}
           onClick={e=>onEditBuild(b,e.currentTarget)} style={{"--tint":tintOf(c)}}>
           <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40}/>
           <span><strong>{b.name}</strong><small>{nameOf(c)}{b.item?` · ${itemLabel(b.item)}`:""}{(b.moves?.length||0)<BUILD_MOVES?` · ${b.moves?.length||0}/${BUILD_MOVES} moves`:""}</small></span>
           <Icon name="chevron" size={17}/>
         </button>;
       })}
     </div>
   </section>}
   {latestTeam&&roster.length>0&&<section className="panel ct-workbench-panel" aria-label="Latest team">
     <h2>Latest team</h2>
     <button type="button" className="ct-workbench-team" disabled={busy} onClick={()=>onEditTeam(latestTeam)} aria-label={`Edit latest team ${latestTeam.name}`}>
       <div className="ct-workbench-team-line"><strong>{latestTeam.name}</strong><Icon name="chevron" size={17}/></div>
       <small>Team types</small>
       <span className="ct-types">{teamTypes.map(type=><span key={type} className={`type ${type.toLowerCase()}`}>{type}</span>)}</span>
     </button>
   </section>}
 </div>;
}

// The full Competitive Teams screen: destination cards plus direct workbench shortcuts.
export default function BuildsPage({ player: p, busy, onBack, onDeep, onSaveBuild, onDeleteBuild, onSaveTeam, onDeleteTeam, initialView, onBuyMart, onBuyBP, shopBlocked, onLearnBuildMove, subjectId }) {
  const directList = initialView === "teams" || initialView === "builds";
  const [view, setView] = useState(() => directList ? initialView : null);
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(null); // { build?, pokemonId? }
  const [team, setTeam] = useState(null); // { team? }
  const [codeSheet, setCodeSheet] = useState(null);
  // Nested lists take Back; direct lists fall through to the Battles page handler.
  const backToHub = !!view && !directList;
  useBackLayer(() => setView(null), backToHub);
  const deep = choosing || editing || team || codeSheet ? 2 : view ? 1 : 0;
  useEffect(() => { onDeep?.(deep); return () => onDeep?.(0); }, [deep]);
  const builds = liveBuilds(p).filter((b) => !subjectId || b.pokemonId === subjectId).sort((a, b) => nameOf(p.party.find((c) => c.id === a.pokemonId)).localeCompare(nameOf(p.party.find((c) => c.id === b.pokemonId))) || a.name.localeCompare(b.name));
  const filters = useBuildFilters(p, builds);
  const teams = liveTeams(p);
  const mon = (id) => p.party.find((c) => c.id === id);
  const title = view === "teams" ? "Teams" : view === "builds" ? "Builds" : "Competitive Teams";
  return (
    <section className={`builds-page${!view?" ct-hub":""}`}>
      <header className="subpage-heading">
        <BackButton label={backToHub ? "Back to Competitive Teams" : subjectId ? "Back to My Pokémon" : "Back to Battles"} onClick={() => (backToHub ? setView(null) : onBack())} />
        <h1 className="page-title"><Icon name="battle" size={26} /> {title}</h1>
        {view === "builds" && <span className="ct-count ct-build-capacity" aria-label="Build storage" title="Build storage expands automatically">{(p.builds?.length || 0).toLocaleString()}/{buildCapacity(p).toLocaleString()}</span>}
      </header>
      {!view && (
        <>
          <HeroCard tone="teams" eyebrow="LINEUPS" title="Teams" chips={[plural(teams.length, "team")]} previews={teams.slice(0, 1).flatMap((t) => t.slots.map((s) => mon(s.pokemonId)).filter(Boolean).slice(0, BUILD_TEAM_SLOTS).map((c) => sprite(c)))} onClick={() => setView("teams")} />
          <HeroCard tone="builds" eyebrow="MOVESETS" title="Builds" chips={[`${builds.length}/${buildCapacity(p)} builds`]} previews={builds.slice(0, 3).map((b) => mon(b.pokemonId)).filter(Boolean).map((c) => sprite(c))} onClick={() => setView("builds")} />
          <CompetitiveWorkbench player={p} busy={busy}
            onNewTeam={()=>setTeam({})}
            onNewBuild={()=>setChoosing(true)}
            onImport={e=>setCodeSheet({trigger:e.currentTarget})}
            onEditBuild={(build,editTrigger)=>setEditing({build,editTrigger})}
            onEditTeam={team=>setTeam({team})}/>
        </>
      )}
      {view === "teams" && (
        <>
          <button type="button" className="ct-add ct-add-wide" disabled={busy || !p.party.length} onClick={() => setTeam({})}><Icon name="plus" size={20} /> New team</button>
          {teams.length ? teams.map((t) => (
            <TeamCard key={t.id} player={p} team={t} busy={busy} onEdit={() => setTeam({ team: t })} onDelete={() => onDeleteTeam(t.id)}
              onCopy={() => onSaveTeam({ name: `${t.name.slice(0, 14)} copy`, slots: t.slots.filter((s) => mon(s.pokemonId)) })} />
          )) : <p className="muted small ct-empty">No teams yet. Save up to six Pokémon, then load the team when picking a battle roster or lineup.</p>}
        </>
      )}
      {view === "builds" && (
        <>
          {subjectId && mon(subjectId) && <p className="muted small">Builds for {nameOf(mon(subjectId))}</p>}
          <div className="ct-code-launch">
            <button type="button" className="ct-add ct-add-wide" disabled={busy || !p.party.length} onClick={() => subjectId ? setEditing({ pokemonId: subjectId }) : setChoosing(true)}><Icon name="plus" size={20} /> New build</button>
            <button type="button" className="btn" disabled={busy} onClick={e => setCodeSheet({ trigger: e.currentTarget })}>Import code</button>
          </div>
          <BuildFilters filters={filters}/>
          {filters.matches.length ? filters.matches.map((b) => (
            <BuildCard key={b.id} build={b} pokemon={mon(b.pokemonId)} busy={busy} onEdit={(editTrigger) => setEditing({ build: b, editTrigger })} onDelete={() => onDeleteBuild(b.id)}
              onShare={trigger => setCodeSheet({ build: b, pokemon: mon(b.pokemonId), trigger })}
              onCopy={() => onSaveBuild({ pokemonId: b.pokemonId, name: `${b.name.slice(0, 14)} copy`, item: b.item, moves: [...b.moves], ...(b.training ? {training:b.training} : {}) })} />
          )) : <p className="muted small ct-empty" role="status">{builds.length ? "No builds match your filters." : "No builds yet. Pick a Pokémon, choose its held item and up to four moves."}</p>}
        </>
      )}
      {codeSheet && (codeSheet.build
        ? <BuildCodeShare {...codeSheet} onClose={() => setCodeSheet(null)} />
        : <BuildCodeImport player={p} subjectId={subjectId} busy={busy} trigger={codeSheet.trigger} onClose={() => setCodeSheet(null)} onSave={onSaveBuild} onBuyMart={onBuyMart} onBuyBP={onBuyBP} onLearnBuildMove={onLearnBuildMove} shopBlocked={shopBlocked} />)}
      {choosing && <PokemonPick player={p} busy={busy} onClose={() => setChoosing(false)} onPick={(id) => { setChoosing(false); setEditing({ pokemonId: id }); }} />}
      {editing && <BuildEditor player={p} editTrigger={editing.editTrigger} build={editing.build} pokemonId={editing.pokemonId} busy={busy} onClose={() => setEditing(null)} onSave={async (b) => { setEditing(null); await onSaveBuild(b); }} />}
      {team && <TeamEditor player={p} team={team.team} busy={busy} onClose={() => setTeam(null)} onSave={async (t) => { setTeam(null); await onSaveTeam(t); }} />}
    </section>
  );
}
