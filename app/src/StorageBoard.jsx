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
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sprite, Icon, ShinyMark } from "./art";
import { awayIds } from "../shared/condition.js";
import { haptic } from "./haptics";
import { storageSlots, planStorageDrop, BOX_SIZE } from "../shared/storage.js";
import { sameParty } from "../shared/battle-safe.js";
import { ivTotal, MAX_IV_TOTAL } from "../shared/collection-sort.js";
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
    // Mass release: tap boxed Pokémon to pick them, then release them together.
    [releasing, setReleasing] = useState(false),
    [gathering, setGathering] = useState(false),
    [picked, setPicked] = useState(() => new Set());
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
  // Pokémon holding an item that can be gathered now (party and boxes, honouring the search).
  const holders = p.party.filter((c) => c.heldItem && filters.matches(c) && !away.has(c.id)).map((c) => c.id);
  const holdingAny = p.party.some((c) => c.heldItem && !away.has(c.id));
  const resetFilterSelection = () => {
    onSelect(null);
    setPicked(new Set());
  };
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
  const endRelease = () => {
    setReleasing(false);
    setGathering(false);
    setPicked(new Set());
  };
  function handlers(c) {
    if (releasing || gathering) return { onClick: () => togglePick(c.id) };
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
    <div className="storage-board">
      <CollectionFilters filters={filters} onChange={resetFilterSelection} sortable />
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
                {...(releasing ? {} : handlers(c))}
                disabled={busy || releasing || !filters.matches(c) || (gathering && !c.heldItem)}
                data-storage-zone="party"
                data-storage-index={i}
                className={`${c.heldItem ? "has-held-item " : ""}${!filters.matches(c) ? "collection-nonmatch " : ""}${away.has(c.id) ? "is-away " : ""}${!gathering && selected === c.id ? "selected" : ""}${gathering && picked.has(c.id) ? " release-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("party", i)}`}
                aria-label={`Select party ${c.species}${c.favorite ? ", favorite" : ""}${away.has(c.id) ? ", away on expedition" : ""}`}
                aria-pressed={selected === c.id}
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
        Drag a Pokémon to move it. Tap to select, then tap again for details.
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
                disabled={busy || (gathering && !c.heldItem)}
                className={`box-slot ${c.heldItem ? "has-held-item " : ""}${away.has(c.id) ? "is-away " : ""}${!releasing && !gathering && selected === c.id ? "selected" : ""}${(releasing || gathering) && picked.has(c.id) ? " release-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("box", index)}`}
                data-storage-zone="box"
                data-storage-index={sorted ? undefined : index}
                aria-label={`${c.species}, level ${c.level}, stored${total !== null ? `, total IVs ${total} out of ${MAX_IV_TOTAL}` : ""}${c.favorite ? ", favorite" : ""}${away.has(c.id) ? ", away on expedition" : ""}${releasing ? (picked.has(c.id) ? ", picked to release" : ", tap to pick") : ""}`}
                aria-pressed={releasing ? picked.has(c.id) : selected === c.id}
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

      {chosen && !releasing && !gathering && (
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
      {/* Release always sits at the very bottom, under the box. */}
      {lockNote && <p className="release-hint storage-lock-note">{lockNote}</p>}
      {(onRelease || onGather) && (
        <div className={`storage-release-bar${releasing || gathering ? " is-active" : ""}`}>
          {gathering ? (
            <>
              <span className="release-count">
                <strong>{picked.size}</strong> selected
              </span>
              <button
                type="button"
                className="btn ghost release-select-box"
                disabled={busy || !holders.length}
                onClick={() => setPicked(picked.size === holders.length ? new Set() : new Set(holders))}
              >
                {picked.size === holders.length && holders.length ? "Deselect all" : "Select all"}
              </button>
              <button type="button" className="btn secondary" disabled={busy} onClick={endRelease}>
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy || !picked.size}
                onClick={() => onGather([...picked], endRelease)}
              >
                Gather
              </button>
            </>
          ) : releasing ? (
            <>
              <span className="release-count">
                <strong>{picked.size}</strong> selected
              </span>
              <button
                type="button"
                className="btn ghost release-select-box"
                disabled={busy || !visibleSlots.some(({ id }) => id)}
                onClick={() => {
                  const here = visibleSlots.map(({ id }) => id).filter(Boolean);
                  const all = here.every((id) => picked.has(id));
                  setPicked((prev) => {
                    const next = new Set(prev);
                    for (const id of here) all ? next.delete(id) : next.add(id);
                    return next;
                  });
                }}
              >
                {visibleSlots
                  .map(({ id }) => id)
                  .filter(Boolean)
                  .every((id) => picked.has(id)) &&
                visibleSlots.some(({ id }) => id)
                  ? filters.active
                    ? "Deselect results"
                    : "Deselect box"
                  : filters.active
                    ? "Select results"
                    : "Select box"}
              </button>
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={endRelease}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn danger"
                disabled={busy || !picked.size}
                onClick={() => onRelease([...picked], endRelease)}
              >
                Release
              </button>
            </>
          ) : (
            <>
              {onGather && (
                <button
                  type="button"
                  className="btn secondary gather-start"
                  disabled={busy || !holdingAny}
                  onClick={() => {
                    onSelect(null);
                    setEditing(false);
                    setGathering(true);
                  }}
                >
                  Gather items
                </button>
              )}
              {onRelease && (
                <button
                  type="button"
                  className="btn danger release-start"
                  disabled={busy || !slots.some(Boolean)}
                  onClick={() => {
                    onSelect(null);
                    setEditing(false);
                    setReleasing(true);
                  }}
                >
                  Release Pokémon
                </button>
              )}
            </>
          )}
        </div>
      )}
      {gathering && <p className="release-hint">Tap Pokémon holding an item to pick them. Their items go to your bag.</p>}
      {releasing && (
        <p className="release-hint">
          Tap boxed Pokémon to pick them. Party Pokémon can be released from
          their details page.
        </p>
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
