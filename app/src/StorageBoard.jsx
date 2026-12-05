import { natureClass, NatureArrow } from "./NatureMark";
import HeldItemMark from "./HeldItemMark";
import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
  sortedList,
  isListSort,
} from "./CollectionFilters";
import FavoriteMark from "./FavoriteMark";
import { ITEMS } from "../shared/items.js";
import { ItemIcon } from "./item-art";
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sprite, Icon, ShinyMark } from "./art";
import { awayIds } from "../shared/condition.js";
import { haptic } from "./haptics";
import { storageSlots, planStorageDrop, BOX_SIZE } from "../shared/storage.js";
import { sameParty } from "../shared/battle-safe.js";
import { ivTotal, MAX_IV_TOTAL } from "../shared/collection-sort.js";
import { AppSelect, SwipePage } from "./ui";
export default function StorageBoard({
  player: p,
  selected,
  onSelect,
  onOpen,
  onTransfer,
  onRename,
  onError,
  onRelease,
  onGather,
  onMove,
  onFavorite,
  busy,
  partyLocked = false,
  lockNote,
}) {
  const [box, setBox] = useCollectionBox(p),
    [dragged, setDragged] = useState(null),
    [over, setOver] = useState(null),
    [editing, setEditing] = useState(false),
    [name, setName] = useState(""),
    [selecting, setSelecting] = useState(false),
    [actionsOpen, setActionsOpen] = useState(false),
    [moveBox, setMoveBox] = useState(null),
    [moveError, setMoveError] = useState(""),
    [picked, setPicked] = useState(() => new Set());
  const actionsId = useId(), actionsWrap = useRef(null), actionsTrigger = useRef(null);
  useEffect(() => {
    if (!actionsOpen) return;
    const outside = (event) => {
      if (!actionsWrap.current?.contains(event.target)) setActionsOpen(false);
    };
    const escape = (event) => {
      if (event.key !== "Escape") return;
      setActionsOpen(false);
      actionsTrigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [actionsOpen]);
  const filters = useCollectionFilters(true);
  const scrollFrame = useRef(0);
  const pointer = useRef(null),
    ghost = useRef(null),
    position = useRef({ x: 0, y: 0 }),
    suppressClick = useRef(0);
  const slots = storageSlots(p);
  const pokemon = (id) => p.party.find((c) => c.id === id);
  // Species sorting is a view only: boxed Pokémon A to Z in pages of BOX_SIZE. The saved layout (slots) is untouched, so Default
  // brings back your own arrangement. Releasing from a sorted view closes the gaps there (see releasePokemon).
  const listMode = isListSort(filters.sort);
  const showIvs = filters.sort === "species" || filters.sort === "ivs";
  const pagedFavorites = filters.favorites;
  const bySpecies = listMode || pagedFavorites;
  const boxed = slots.map(pokemon).filter(Boolean);
  const sortedBoxed = pagedFavorites ? (listMode ? sortedList(boxed, filters.sort) : boxed).filter(filters.matches) : listMode ? sortedList(boxed, filters.sort) : [];
  const listLabel = pagedFavorites ? "Favorites" : { shiny: "Shiny", eggs: "From eggs", ivs: "Best IVs", species: "Species · Best IVs first" }[filters.sort] || "A-Z";
  const boxCount = bySpecies
      ? Math.max(1, Math.ceil(sortedBoxed.length / BOX_SIZE))
      : Math.ceil(slots.length / BOX_SIZE),
    currentBox = Math.min(box, boxCount - 1);
  const chosen = pokemon(selected);
  const away = awayIds(p);
  const visibleSlots = bySpecies
    ? filters.active && !pagedFavorites
      ? sortedBoxed.filter((c) => filters.matches(c)).map((c) => ({ id: c.id, index: slots.indexOf(c.id) }))
      : Array.from({ length: BOX_SIZE }, (_, i) => {
          const c = sortedBoxed[currentBox * BOX_SIZE + i];
          return { id: c ? c.id : null, index: currentBox * BOX_SIZE + i, sorted: true };
        })
    : filters.active
      ? slots
          .map((id, index) => ({ id, index }))
          .filter(({ id }) => filters.matches(pokemon(id)))
      : slots
          .slice(currentBox * BOX_SIZE, (currentBox + 1) * BOX_SIZE)
          .map((id, i) => ({ id, index: currentBox * BOX_SIZE + i }));
  const matching = p.party.filter(filters.matches);
  const pickedIds = [...picked].filter(id => p.party.some(c => c.id === id));
  const hasPartyPick = pickedIds.some(id => p.teamIds.includes(id));
  const hasHolder = p.party.some(c => picked.has(c.id) && c.heldItem);
  const visibleIds = visibleSlots.map(({ id }) => id).filter(Boolean);
  const allVisiblePicked = visibleIds.length > 0 && visibleIds.every(id => picked.has(id));
  const destinations = moveBox === null ? [] : Array.from({ length: slots.length / BOX_SIZE }, (_, index) => {
    const home = slots.slice(index * BOX_SIZE, (index + 1) * BOX_SIZE);
    const moving = pickedIds.length - home.filter(id => picked.has(id)).length;
    const free = home.filter(id => !id).length;
    return { index, moving, free, label: p.boxNames?.[index] || `Box ${index + 1}` };
  });
  const destination = destinations.find(({ index }) => String(index) === moveBox);
  function locate(x, y) {
    const el = document.elementFromPoint(x, y)?.closest("[data-storage-zone]");
    return el
      ? {
          zone: el.dataset.storageZone,
          index:
            el.dataset.storageIndex !== undefined
              ? Number(el.dataset.storageIndex)
              : null,
        }
      : null;
  }
  function placeGhost() {
    if (ghost.current)
      ghost.current.style.transform = `translate3d(${position.current.x - 34}px,${position.current.y - 42}px,0)`;
  }
  useLayoutEffect(placeGhost, [dragged]);
  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);
  function scrollWhileDragging() {
    if (!pointer.current?.dragging) return;
    const y = position.current.y,
      speed = y < 100 ? -10 : y > innerHeight - 110 ? 10 : 0;
    if (speed) {
      window.scrollBy(0, speed);
      setOver(locate(position.current.x, y));
    }
    scrollFrame.current = requestAnimationFrame(scrollWhileDragging);
  }
  function finish() {
    cancelAnimationFrame(scrollFrame.current);
    pointer.current = null;
    setDragged(null);
    setOver(null);
  }
  function down(e, c) {
    if (!filters.matches(c) || busy || e.button !== 0 || !e.isPrimary) return;
    pointer.current = {
      id: c.id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      wasSelected: selected === c.id,
      mouse: e.pointerType === "mouse",
      dragging: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e, c) {
    const d = pointer.current;
    if (!d || d.id !== c.id || d.pointerId !== e.pointerId) return;
    if (!d.dragging) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      d.dragging = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      onSelect(c.id);
      setDragged(c);
      haptic("medium");
      scrollFrame.current = requestAnimationFrame(scrollWhileDragging);
    }
    e.preventDefault();
    position.current = { x: e.clientX, y: e.clientY };
    placeGhost();
    const target = locate(e.clientX, e.clientY);
    if (target && (over?.zone !== target.zone || over?.index !== target.index))
      haptic("light");
    setOver((prev) =>
      prev?.zone === target?.zone && prev?.index === target?.index
        ? prev
        : target,
    );
  }
  function drop(e, c) {
    const d = pointer.current;
    if (!d || d.id !== c.id) return;
    if (d.dragging) {
      suppressClick.current = performance.now() + 400;
      const target = locate(e.clientX, e.clientY);
      if (target) {
        haptic("medium");
        transfer(c, target.zone, target.index);
      }
    }
    // Keep the pre-press selection until click decides whether this was tap one or two.
    if (d.dragging) finish();
  }
  function click(e, c) {
    if (performance.now() < suppressClick.current) return;
    const d = pointer.current;
    const selectedBefore =
      e.detail === 0
        ? selected === c.id
        : d?.id === c.id
          ? d.wasSelected
          : selected === c.id;
    finish();
    if (selectedBefore) onOpen(c);
    else onSelect(c.id);
  }
  function cancel() {
    suppressClick.current = performance.now() + 400;
    finish();
  }
  function transfer(c, zone, index = null) {
    // In the Species view a box slot is not a real slot, so moving a boxed Pokémon around inside it does nothing.
    if (bySpecies && zone === "box" && !p.teamIds.includes(c.id)) return;
    try {
      const plan = planStorageDrop(p, c.id, zone, index);
      if (partyLocked && !sameParty(p, plan.ids)) throw Error("Your party can't change during a battle.");
      onTransfer(plan, c.species);
    } catch (error) {
      onError(error.message, true);
    }
  }
  const togglePick = (id) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      haptic("light");
      return next;
    });
  const endSelection = () => {
    setSelecting(false);
    setActionsOpen(false);
    setPicked(new Set());
  };
  const closeMove = () => {
    if (!busy) { setMoveBox(null); setMoveError(""); }
  };
  async function confirmMove() {
    if (!destination || !destination.moving || destination.free < destination.moving || busy) return;
    setMoveError("");
    const result = await onMove(pickedIds, destination.index);
    if (!result.ok) return setMoveError(result.error);
    setMoveBox(null);
    if (!bySpecies && !filters.active) setBox(destination.index);
    endSelection();
  }
  function handlers(c) {
    if (selecting) return { onClick: () => togglePick(c.id) };
    return {
      onPointerDown: (e) => down(e, c),
      onPointerMove: (e) => move(e, c),
      onPointerUp: (e) => drop(e, c),
      onPointerCancel: cancel,
      onLostPointerCapture: () => {
        if (pointer.current?.dragging) cancel();
      },
      onClick: (e) => click(e, c),
      onDragStart: (e) => e.preventDefault(),
      onContextMenu: (e) => e.preventDefault(),
    };
  }
  function targetClass(zone, index) {
    return over?.zone === zone && (over.index === index || index === undefined)
      ? " drop-target"
      : "";
  }
  return (
    <div className={`storage-board${selecting ? " is-selecting" : ""}`}>
      <CollectionFilters filters={filters} onChange={() => onSelect(null)} sortable />
      {filters.active && !matching.length && <CollectionEmpty />}
      <section
        className={`box-party${targetClass("party")}`}
        data-storage-zone="party"
        aria-label="Party drop area"
      >
        <div className="party-slots">
          {Array.from({ length: 6 }, (_, i) => {
            const c = pokemon(p.teamIds[i]);
            return c ? (
              <button
                key={i}
                {...handlers(c)}
                disabled={busy || !filters.matches(c) || (selecting && !picked.has(c.id) && (!onGather || !c.heldItem))}
                data-storage-zone="party"
                data-storage-index={i}
                className={`${c.heldItem ? "has-held-item " : ""}${!filters.matches(c) ? "collection-nonmatch " : ""}${away.has(c.id) ? "is-away " : ""}${!selecting && selected === c.id ? "selected" : ""}${selecting && picked.has(c.id) ? " batch-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("party", i)}`}
                aria-label={`Select party ${c.species}${c.favorite ? ", favorite" : ""}${away.has(c.id) ? ", away on expedition" : ""}`}
                aria-pressed={selecting ? picked.has(c.id) : selected === c.id}
                aria-describedby="storage-instructions"
              >
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                {c.favorite && <FavoriteMark />}
                <HeldItemMark item={c.heldItem} />
                <small>Lv. {c.level}</small>
              </button>
            ) : (
              <div
                key={i}
                className={`empty-party-slot${targetClass("party", i)}`}
                data-storage-zone="party"
                data-storage-index={i}
                aria-label={`Empty party slot ${i + 1}`}
              >
                +
              </div>
            );
          })}
        </div>
      </section>
      <p className="sr-only box-hint" id="storage-instructions">
        {selecting ? "Tap to select or deselect Pokémon. Picks stay selected when you switch boxes." : "Drag a Pokémon to move it. Tap to select, then tap again for details."}
      </p>
      <div
        className={`storage-box${targetClass("box")}`}
        data-storage-zone={filters.active ? undefined : "box"}
        aria-label="Box drop area"
      >
        {filters.active && !pagedFavorites ? (
          <p className="collection-result-count" role="status">
            {visibleSlots.length} boxed Pokémon
          </p>
        ) : (
          <div className="box-toolbar">
            <button
              aria-label="Previous box"
              disabled={boxCount <= 1}
              onClick={() => {
                setEditing(false);
                onSelect(null);
                // Boxes wrap: from the first box, back goes to the last.
                setBox((currentBox - 1 + boxCount) % boxCount);
              }}
            >
              ‹
            </button>
            {editing ? (
              <form
                className="box-name-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onRename(currentBox, name);
                  setEditing(false);
                }}
              >
                <input
                  autoFocus
                  aria-label="Box name"
                  maxLength={20}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditing(false);
                  }}
                />
                <button
                  aria-label="Save box name"
                  type="submit"
                  disabled={busy || !name.trim()}
                >
                  <Icon name="check" />
                </button>
                <button
                  aria-label="Cancel box rename"
                  type="button"
                  onClick={() => setEditing(false)}
                >
                  <Icon name="close" />
                </button>
              </form>
            ) : bySpecies ? (
              <div className="box-name-button" role="status">
                <strong>Box {currentBox + 1} of {boxCount}</strong>
                <small>{sortedBoxed.length} stored ({listLabel})</small>
              </div>
            ) : (
              <button
                className="box-name-button"
                aria-label="Rename box"
                onClick={() => {
                  setName(p.boxNames?.[currentBox] || `Box ${currentBox + 1}`);
                  setEditing(true);
                }}
              >
                <strong>
                  {p.boxNames?.[currentBox] || `Box ${currentBox + 1}`}
                </strong>
                <small>
                  {
                    slots
                      .slice(
                        currentBox * BOX_SIZE,
                        currentBox * BOX_SIZE + BOX_SIZE,
                      )
                      .filter(Boolean).length
                  }{" "}
                  stored <span aria-hidden="true">· ✎</span>
                </small>
              </button>
            )}
            <button
              aria-label="Next box"
              disabled={boxCount <= 1}
              onClick={() => {
                setEditing(false);
                onSelect(null);
                setBox((currentBox + 1) % boxCount);
              }}
            >
              ›
            </button>
          </div>
        )}
        <div
          className={`box-grid${showIvs ? " has-iv-totals" : ""}`}
          aria-label={
            filters.active ? "Matching boxed Pokémon" : `Box ${currentBox + 1}`
          }
        >
          {visibleSlots.map(({ id, index, sorted }) => {
            const c = pokemon(id);
            const total = c && showIvs ? ivTotal(c) : null;
            return c ? (
              <button
                key={index}
                {...handlers(c)}
                disabled={busy}
                className={`box-slot ${c.heldItem ? "has-held-item " : ""}${away.has(c.id) ? "is-away " : ""}${!selecting && selected === c.id ? "selected" : ""}${selecting && picked.has(c.id) ? " batch-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("box", index)}`}
                data-storage-zone="box"
                data-storage-index={sorted ? undefined : index}
                aria-label={`${c.species}, level ${c.level}, stored${total !== null ? `, total IVs ${total} out of ${MAX_IV_TOTAL}` : ""}${c.favorite ? ", favorite" : ""}${away.has(c.id) ? ", away on expedition" : ""}`}
                aria-pressed={selecting ? picked.has(c.id) : selected === c.id}
                aria-describedby="storage-instructions"
              >
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                {c.favorite && <FavoriteMark />}
                <HeldItemMark item={c.heldItem} />
                <small>
                  Lv. {c.level}
                  {c.shiny && (
                    <>
                      {" "}
                      <ShinyMark />
                    </>
                  )}
                </small>
                {total !== null && (
                  <small className="box-slot-ivs" aria-hidden="true">{total}/{MAX_IV_TOTAL}</small>
                )}
              </button>
            ) : (
              <div
                key={index}
                className={`box-slot empty${sorted ? "" : targetClass("box", index)}`}
                data-storage-zone={sorted ? undefined : "box"}
                data-storage-index={sorted ? undefined : index}
                aria-label={`Empty box slot ${index + 1}`}
              />
            );
          })}
        </div>
      </div>

      {chosen && !selecting && (
        <section
          className="storage-selection is-openable"
          aria-label={`${chosen.nickname || chosen.species}, open details`}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            // The page clears the selection when a blank area is tapped; this card is not blank, it opens the details.
            e.stopPropagation();
            if (!busy) onOpen(chosen);
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
              e.preventDefault();
              if (!busy) onOpen(chosen);
            }
          }}
        >
          {chosen ? (
            <>
              <div className="storage-selection-title">
                <Sprite species={chosen.species} form={chosen.form} gender={chosen.gender} shiny={chosen.shiny} size={48} />
                <strong>
                  {chosen.nickname || chosen.species} · Lv. {chosen.level}
                </strong>
                <button type="button" className="icon-button pokemon-favorite-button"
                  aria-label={chosen.favorite ? "Remove from favorites" : "Add to favorites"}
                  aria-pressed={!!chosen.favorite} disabled={busy}
                  onClick={(e) => { e.stopPropagation(); onFavorite(chosen.id, !chosen.favorite); }}>
                  <Icon name="star" size={20} />
                </button>
                <button
                  type="button"
                  className="btn secondary storage-party-button"
                  disabled={
                    busy ||
                    (p.teamIds.includes(chosen.id)
                      ? p.teamIds.length <= 1
                      : p.teamIds.length >= 6)
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    transfer(chosen, p.teamIds.includes(chosen.id) ? "box" : "party");
                  }}
                >
                  {p.teamIds.includes(chosen.id) ? "Move to box" : "+ Party"}
                </button>
              </div>
              <ul className="storage-selection-facts" aria-label="Details">
                {(chosen.types || []).map((t) => <li key={t} className={`type ${t.toLowerCase()}`}>{t}</li>)}
                {chosen.nature && <li>{chosen.nature} nature</li>}
                {chosen.ability && <li>Ability: {typeof chosen.ability === "string" ? chosen.ability : chosen.ability.name}</li>}
                <li className="storage-selection-item">
                  {chosen.heldItem ? <><ItemIcon id={chosen.heldItem} size={20} /> {ITEMS[chosen.heldItem]?.name || chosen.heldItem}</> : "No held item"}
                </li>
                {chosen.shiny && <li>Shiny</li>}
              </ul>
              {chosen.stats && (
                <dl className="storage-selection-stats" aria-label="Stats">
                  {[["hp", "HP"], ["atk", "Atk"], ["def", "Def"], ["spa", "SpA"], ["spd", "SpD"], ["spe", "Spe"]].map(([k, label]) => (
                    <div key={k} className={natureClass(chosen.nature, k)}>
                      <dt>{label}<NatureArrow nature={chosen.nature} stat={k} /></dt>
                      <dd>{chosen.stats[k]}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          ) : null}
        </section>
      )}
      {lockNote && <p className="release-hint storage-lock-note">{lockNote}</p>}
      {(onRelease || onGather || onMove) && (
        <div className={`storage-release-bar${selecting ? " is-active" : ""}`}>
          {selecting ? (
            <>
              <span className="release-count" role="status"><strong>{pickedIds.length}</strong> selected</span>
              <div className="storage-actions-wrap" ref={actionsWrap}>
                <button ref={actionsTrigger} type="button" className="btn secondary storage-actions-trigger" disabled={busy}
                  aria-expanded={actionsOpen} aria-controls={actionsOpen ? actionsId : undefined}
                  onClick={event => {
                    event.currentTarget.focus();
                    setActionsOpen(open => !open);
                  }}>
                  Actions <Icon name="chevron" size={16} />
                </button>
                {actionsOpen && (
                  <div className="storage-actions-popover" id={actionsId} role="group" aria-label="Selection actions">
                    <button type="button" className="storage-action" disabled={busy || !visibleIds.length}
                      onClick={() => {
                        setPicked(prev => {
                          const next = new Set(prev);
                          for (const id of visibleIds) allVisiblePicked ? next.delete(id) : next.add(id);
                          return next;
                        });
                        setActionsOpen(false);
                        actionsTrigger.current?.focus();
                      }}>
                      {allVisiblePicked ? "Deselect" : "Select"} {filters.active ? "results" : "box"}
                    </button>
                    {onMove && <button type="button" className="storage-action" disabled={busy || !pickedIds.length || hasPartyPick}
                      onClick={() => { setActionsOpen(false); setMoveError(""); setMoveBox(""); }}>Move to box</button>}
                    <button type="button" className="storage-action" disabled={busy || !onGather || !hasHolder}
                      onClick={() => { setActionsOpen(false); onGather(pickedIds, endSelection); }}>Gather</button>
                    {onRelease && <button type="button" className="storage-action is-destructive" disabled={busy || !pickedIds.length || hasPartyPick}
                      onClick={() => { setActionsOpen(false); onRelease(pickedIds, endSelection); }}>Release</button>}
                    {hasPartyPick && <p className="release-hint">Party Pokémon can only be selected for gathering.</p>}
                  </div>
                )}
              </div>
              <button type="button" className="btn ghost" disabled={busy} onClick={endSelection}>Done</button>
            </>
          ) : (
            <button type="button" className="btn secondary release-start"
              disabled={busy || (!slots.some(Boolean) && (!onGather || !p.teamIds.some(id => pokemon(id)?.heldItem)))}
              onClick={() => { onSelect(null); setEditing(false); setSelecting(true); }}>
              Select
            </button>
          )}
        </div>
      )}
      {moveBox !== null && createPortal(
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeMove()}>
          <SwipePage back={closeMove} className="panel modal release-modal storage-move-modal" role="dialog" aria-modal="true" aria-labelledby="move-box-title">
            <header className="release-heading"><h2 id="move-box-title">Move to box</h2></header>
            <p className="muted release-permanent">Pick a destination with room for the selection. Pokémon already in that box stay in place.</p>
            <AppSelect label="Destination box" autoFocus value={moveBox} disabled={busy}
              onChange={e => { setMoveError(""); setMoveBox(e.target.value); }}>
              <option value="">Choose a box</option>
              {destinations.map(({ index, moving, free, label }) => (
                <option value={String(index)} key={index} disabled={!moving || free < moving}>{label} · {free} free</option>
              ))}
            </AppSelect>
            {moveError && <p role="alert" className="release-warning">{moveError}</p>}
            <div className="button-row">
              <button type="button" className="btn secondary" disabled={busy} onClick={closeMove}>Cancel</button>
              <button type="button" className="btn primary" disabled={busy || !destination?.moving || destination.free < destination.moving} onClick={confirmMove}>
                {destination?.moving ? `Move ${destination.moving}` : "Move"}
              </button>
            </div>
          </SwipePage>
        </div>,
        document.body,
      )}
      {dragged &&
        createPortal(
          <div ref={ghost} className="storage-drag-ghost" aria-hidden="true">
            <Sprite species={dragged.species} form={dragged.form} gender={dragged.gender} shiny={dragged.shiny} size={68} />
          </div>,
          document.body,
        )}
    </div>
  );
}
