import { PokerusMark, PokerusLegend, pokerusLabel } from "./PokerusMark";
import { pokemonStorageLocation } from "./pokemon-move-plan.js";
import "./collection-location.css";
import ContextEmpty from "./ContextEmpty";
import { natureClass, NatureArrow } from "./NatureMark";
import HeldItemMark from "./HeldItemMark";
import { useCollectionBox } from "./collection-position";
import CollectionFilters, {
  useCollectionFilters,
  TrainingFilters,
  useCollectionPreferences,
  clearSharedCollectionFilter,
  sortedList,
  isListSort,
} from "./CollectionFilters";
import FavoriteMark from "./FavoriteMark";
import { ITEMS, idleReserved } from "../shared/items.js";
import { ItemIcon } from "./item-art";
import { useSearchWindow } from "./SearchWindow";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRefreshedMotion } from "./refreshed-motion";
import "./motion-controls.css";
import { createPortal } from "react-dom";
import { Sprite, Icon, ShinyMark } from "./art";
import { awayIds } from "../shared/condition.js";
import { campPokemonId } from "../shared/idle-sessions.js";
import { daycareIds } from "../shared/daycare.js";
import "./daycare-collection.css";
import { haptic } from "./haptics";
import { collectionSlots, planStorageDrop, BOX_SIZE, boxLayoutRevision } from "../shared/storage.js";
import { sameParty } from "../shared/battle-safe.js";
import { ivTotal, MAX_IV_TOTAL } from "../shared/collection-sort.js";
import { AppSelect, SwipePage } from "./ui";
import CollectionCompare from "./CollectionCompare";
import BoxQuickSelector from "./BoxQuickSelector";
import BoxOrderDialog from "./BoxOrderDialog";
// Preview and release must agree, including when the party is locked and
// when the player is viewing a sorted list rather than physical box slots.
function transferPlan(p, id, zone, index, bySpecies, partyLocked) {
  if (bySpecies && zone === "box" && !p.teamIds.includes(id)) return null;
  const plan = planStorageDrop(p, id, zone, index);
  if (partyLocked && !sameParty(p, plan.ids)) throw Error("Your party can't change during a battle.");
  return plan;
}

export default function StorageBoard({
  player: p,
  selected,
  onSelect,
  onOpen,
  onOpenBuilds,
  onOpenTraining,
  compareReturn,
  onTransfer,
  onMoveOne,
  onRename,
  onReorder,
  onError,
  onRelease,
  onGather,
  onMove,
  onFavorite,
  busy,
  partyLocked = false,
  lockNote,
}) {
  const [resumeCompare] = useState(() =>
    compareReturn?.current?.trainerId === p.trainerId ? compareReturn?.current : null,
  );
  useEffect(() => {
    if (resumeCompare && compareReturn?.current === resumeCompare) compareReturn.current = null;
  }, [compareReturn, resumeCompare]);
  const [box, setBox] = useCollectionBox(p),
    [dragged, setDragged] = useState(null),
    [over, setOver] = useState(null),
    [editing, setEditing] = useState(false),
    [reordering, setReordering] = useState(null),
    [name, setName] = useState(""),
    [selecting, setSelecting] = useState(!!resumeCompare),
    [comparing, setComparing] = useState(!!resumeCompare),
    [moveBox, setMoveBox] = useState(null),
    [moveError, setMoveError] = useState(""),
    [picked, setPicked] = useState(() => new Set(resumeCompare?.ids));
  const filters = useCollectionFilters(true, [], "", p);
  const { remember, protect } = useCollectionPreferences();
  const scrollFrame = useRef(0);
  const renameTarget=useRef(null),moveRevision=useRef(0);
  const pointer = useRef(null),
    ghost = useRef(null),
    position = useRef({ x: 0, y: 0 }),
    suppressClick = useRef(0);
  const refreshed = useRefreshedMotion();
  const landing = useRef(null);
  const selectedSlot = useRef(null);
  const slots = collectionSlots(p);
  const daycare = new Set(daycareIds(p));
  const mons = useMemo(() => new Map(p.party.map(c => [c.id, c])), [p.party]);
  const pokemon = id => mons.get(id);
  const slotIndex = new Map(slots.map((id, i) => [id, i]));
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
  const namedBoxes=Array.from({length:Math.ceil(slots.length/BOX_SIZE)},(_,i)=>({
    label:p.boxNames?.[i]||`Box ${i+1}`,
    count:slots.slice(i*BOX_SIZE,(i+1)*BOX_SIZE).filter(Boolean).length,
  }));
  const chosen = daycare.has(selected) ? null : pokemon(selected);
  const chosenLocation = chosen ? pokemonStorageLocation(p,chosen.id,slots) : null;
  const zone = over?.zone, index = over?.index;
  // Only recompute when crossing slots, never for each pixel of the drag.
  const preview = useMemo(() => {
    if (!refreshed || !dragged || !zone) return null;
    try {
      const plan = transferPlan(p, dragged.id, zone, index, bySpecies, partyLocked);
      if (!plan) return null;
      const target = (zone === "party" ? plan.ids : plan.boxSlots).indexOf(dragged.id);
      if (target < 0 || (zone === "party" ? p.teamIds : slots)[target] === dragged.id) return null;
      return { zone, index: target };
    } catch {
      return null; // An invalid target still reports the original error on release.
    }
  }, [refreshed, dragged, zone, index, bySpecies, partyLocked, p]);
  useLayoutEffect(() => {
    const drop = landing.current;
    landing.current = null;
    const tile = selectedSlot.current;
    // Animate the real tile only, not a copy or a speculative new party.
    // A refused transfer, canceled drag or off-screen slot has no landing.
    if (!refreshed || !drop || !tile || selected !== drop.id) return;
    const destination = drop.zone === "party" ? p.teamIds : slots;
    if (destination[drop.index] !== selected) return;
    tile.dataset.storageLanding = "";
    const clear = () => delete tile.dataset.storageLanding;
    tile.addEventListener("animationend", clear, { once: true });
    return () => {
      tile.removeEventListener("animationend", clear);
      clear();
    };
  }, [dragged, selected, refreshed]);
  const away = awayIds(p);
  const campId=campPokemonId(p);
  const visibleSlots = bySpecies
    ? filters.active && !pagedFavorites
      ? sortedBoxed.filter((c) => filters.matches(c)).map((c) => ({ id: c.id, index: slotIndex.get(c.id) }))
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
  const windowed = useSearchWindow(visibleSlots, filters.active && !pagedFavorites, filters);
  const matching = p.party.filter(filters.matches);
  const noMatches = (filters.active || filters.sort === "shiny" || filters.sort === "eggs") && !matching.length;
  const pickedMons = [...picked].filter(id => !daycare.has(id)).map(pokemon).filter(Boolean);
  const pickedIds = pickedMons.map(c => c.id);
  const pair = pickedMons.length === 2 && pickedMons[0].species === pickedMons[1].species ? pickedMons : null;
  const hasPartyPick = pickedIds.some(id => p.teamIds.includes(id));
  const hasHolder = pickedMons.some(c => c.heldItem);
  const visibleIds = visibleSlots.map(({ id }) => id).filter(id => id && !daycare.has(id));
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
    if (daycare.has(c.id) || !filters.matches(c) || busy || e.button !== 0 || !e.isPrimary) return;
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
    try {
      const plan = transferPlan(p, c.id, zone, index, bySpecies, partyLocked);
      if (!plan) return;
      if (preview && over.zone === zone && over.index === index)
        landing.current = { id: c.id, ...preview };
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
    setComparing(false);
    setPicked(new Set());
  };
  const closeMove = () => {
    if (!busy) { setMoveBox(null); setMoveError(""); }
  };
  async function confirmMove() {
    if (!destination || !destination.moving || destination.free < destination.moving || busy) return;
    setMoveError("");
    const result = await onMove(pickedIds, destination.index, moveRevision.current);
    if (!result.ok) return setMoveError(result.error);
    setMoveBox(null);
    if (!bySpecies && !filters.active) setBox(destination.index);
    endSelection();
  }
  function handlers(c) {
    if (daycare.has(c.id)) return {};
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
    if (refreshed) return preview?.zone === zone && preview.index === index ? " drop-target" : "";
    return over?.zone === zone && (over.index === index || index === undefined)
      ? " drop-target"
      : "";
  }
  return (
    <div className={`storage-board storage-transfer${selecting ? " is-selecting" : ""}`}>
      <div className="storage-filter-stack">
        <CollectionFilters filters={filters} onChange={() => onSelect(null)} sortable />
        <div className="storage-training-row">
          <button type="button" className="btn secondary storage-reset-filters" disabled={!filters.active && filters.sort === "default"} onClick={() => {
            clearSharedCollectionFilter();
            onSelect(null);
          }}>Reset filters</button>
          <TrainingFilters filters={filters} onChange={() => onSelect(null)} showNew />
        </div>
        {remember && (filters.active || filters.sort !== "default") && <small className="muted storage-filter-remembered">Collection filters are remembered</small>}
      </div>
      {!noMatches && p.party.some(mon=>mon.pokerus) && <PokerusLegend />}
      {noMatches ? <ContextEmpty
        title="No Pokémon match your filters"
        hint="Try another name or reset filters to see your Collection."
      /> : <>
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
                ref={refreshed && selected === c.id ? selectedSlot : null}
                {...handlers(c)}
                disabled={busy || !filters.matches(c)}
                data-storage-zone="party"
                data-storage-index={i}
                className={`${c.heldItem ? "has-held-item " : ""}${!filters.matches(c) ? "collection-nonmatch " : ""}${away.has(c.id) ? "is-away " : ""}${!selecting && selected === c.id ? "selected" : ""}${selecting && picked.has(c.id) ? " batch-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("party", i)}`}
                aria-label={`Select party ${c.species}${c.pokerus ? ", "+pokerusLabel(c) : ""}${c.favorite ? ", favorite" : ""}${c.id===campId?", at Training Camp, unavailable":away.has(c.id) ? ", away on expedition" : ""}`}
                aria-pressed={selecting ? picked.has(c.id) : selected === c.id}
                aria-describedby="storage-instructions"
              >
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                {c.favorite && <FavoriteMark />}
                <HeldItemMark item={c.heldItem} />
                <PokerusMark mon={c} compact slot/>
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
          windowed.controls || <p className="collection-result-count" role="status">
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
                  const target=renameTarget.current;
                  const result=await onRename(target?.index??currentBox, name, target?.revision??boxLayoutRevision(p));
                  if(result?.ok!==false)setEditing(false);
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
              <BoxQuickSelector
                key={currentBox}
                currentBox={currentBox}
                busy={busy}
                boxes={namedBoxes}
                onReorder={onReorder ? () => setReordering({revision:boxLayoutRevision(p)}) : undefined}
                onChoose={index => {
                  setEditing(false);
                  onSelect(null);
                  setBox(index);
                }}
                onRename={() => {
                  renameTarget.current={index:currentBox,revision:boxLayoutRevision(p)};
                  setName(p.boxNames?.[currentBox] || `Box ${currentBox + 1}`);
                  setEditing(true);
                }}
              />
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
          {windowed.rows.map(({ id, index, sorted }) => {
            const c = pokemon(id);
            const total = c && showIvs ? ivTotal(c) : null;
            return c ? (
              <button
                key={index}
                ref={refreshed && selected === c.id ? selectedSlot : null}
                {...handlers(c)}
                disabled={busy || daycare.has(c.id)}
                className={`box-slot ${daycare.has(c.id) ? "is-daycare " : ""}${c.heldItem ? "has-held-item " : ""}${away.has(c.id) ? "is-away " : ""}${!selecting && selected === c.id ? "selected" : ""}${selecting && picked.has(c.id) ? " batch-picked" : ""}${dragged?.id === c.id ? " dragging-source" : ""}${targetClass("box", index)}`}
                data-storage-zone="box"
                data-storage-index={sorted ? undefined : index}
                aria-label={`${c.species}, level ${c.level}, stored${c.pokerus ? ", "+pokerusLabel(c) : ""}${total !== null ? `, total IVs ${total} out of ${MAX_IV_TOTAL}` : ""}${c.favorite ? ", favorite" : ""}${c.id===campId?", at Training Camp, unavailable":away.has(c.id) ? ", away on expedition" : ""}${daycare.has(c.id) ? ", at the Day Care, unavailable" : ""}`}
                aria-pressed={!daycare.has(c.id) && (selecting ? picked.has(c.id) : selected === c.id)}
                aria-describedby="storage-instructions"
              >
                <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={52} />
                {c.favorite && <FavoriteMark />}
                {c.shiny && daycare.has(c.id) && <span className="daycare-collection-shiny"><ShinyMark /></span>}
                <HeldItemMark item={c.heldItem} />
                <PokerusMark mon={c} compact slot/>
                <small className={daycare.has(c.id) ? "daycare-collection-tag" : undefined}>
                  {c.id===campId?"Camp":daycare.has(c.id) ? "Day Care" : `Lv. ${c.level}`}
                  {c.shiny && !daycare.has(c.id) && (
                    <>
                      {" "}
                      <ShinyMark />
                    </>
                  )}
                </small>
                {total !== null && !daycare.has(c.id) && (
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
          aria-label={`${chosen.nickname || chosen.species}${chosenLocation ? ", in "+chosenLocation.label : ""}, open details`}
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
                <div className="storage-selection-name">
                  <strong>{chosen.nickname || chosen.species} · Lv. {chosen.level}</strong>
                  {chosenLocation && <small className="storage-selection-location">In {chosenLocation.label}</small>}
                  <PokerusMark mon={chosen}/>
                </div>
                <button type="button" className="icon-button pokemon-favorite-button"
                  aria-label={chosen.favorite ? "Remove from favorites" : "Add to favorites"}
                  aria-pressed={!!chosen.favorite} disabled={busy}
                  onClick={(e) => { e.stopPropagation(); onFavorite(chosen.id, !chosen.favorite); }}>
                  <Icon name="star" size={20} />
                </button>
                <button
                  type="button"
                  className="btn secondary storage-party-button"
                  disabled={busy || away.has(chosen.id) || idleReserved(p,chosen.id) || (p.teamIds.includes(chosen.id) && (partyLocked || p.teamIds.length <= 1))}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveOne(chosen);
                  }}
                >
                  Move
                </button>
              </div>
              {chosen.id===campId&&<p className="muted small">At Training Camp · collect in Premium Services.</p>}
              {chosen.favorite && protect && <p className="muted small storage-favorite-protection">★ Favorite · protected from release</p>}
              <div className="storage-shortcuts" role="group" aria-label="Pokémon shortcuts">
                {onOpenBuilds && <button type="button" className="btn secondary" disabled={busy}
                  onClick={(e) => { e.stopPropagation(); onOpenBuilds(chosen); }}>Builds</button>}
                {onOpenTraining && <button type="button" className="btn secondary" disabled={busy}
                  onClick={(e) => { e.stopPropagation(); onOpenTraining(chosen); }}>EV Training</button>}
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
              <div className="storage-selection-status">
                {pair ? (
                  <button type="button" className="release-count compare-count" disabled={busy} aria-haspopup="dialog"
                    onClick={() => setComparing(true)}>Compare 2</button>
                ) : <span className="release-count" role="status"><strong>{pickedIds.length}</strong> selected</span>}
                <button type="button" className="btn ghost" disabled={busy} onClick={endSelection}>Done</button>
              </div>
              <div className="storage-selection-actions" role="group" aria-label="Selection actions">
                <button type="button" className="btn secondary" disabled={busy || !visibleIds.length}
                  onClick={() => setPicked(prev => {
                    const next = new Set(prev);
                    for (const id of visibleIds) allVisiblePicked ? next.delete(id) : next.add(id);
                    return next;
                  })}>
                  {allVisiblePicked ? "Deselect" : "Select"} {filters.active ? "results" : "box"}
                </button>
                {onMove && <button type="button" className="btn secondary" disabled={busy || !pickedIds.length || hasPartyPick}
                  onClick={() => { moveRevision.current=boxLayoutRevision(p);setMoveError(""); setMoveBox(""); }}>Move to box</button>}
                <button type="button" className="btn secondary" disabled={busy || !onGather || !hasHolder}
                  onClick={() => onGather(pickedIds, endSelection)}>Gather</button>
              </div>
              {onRelease && <button type="button" className="btn danger storage-selection-release" disabled={busy || !pickedIds.length || hasPartyPick}
                onClick={() => onRelease(pickedIds, endSelection)}>Release</button>}
              {hasPartyPick && <p className="release-hint">Party Pokémon can be compared or selected for gathering.</p>}
            </>
          ) : (
            <button type="button" className="btn secondary release-start"
              disabled={busy || (!slots.some(Boolean) && !p.teamIds.length)}
              onClick={() => { onSelect(null); setEditing(false); setSelecting(true); }}>
              Select
            </button>
          )}
        </div>
      )}
      {reordering&&onReorder&&<BoxOrderDialog boxes={namedBoxes} currentBox={currentBox} busy={busy}
        onClose={()=>setReordering(null)} onSave={async order=>{
          const result=await onReorder(order,reordering.revision);
          if(result?.ok){setBox(order.indexOf(currentBox));onSelect(null);}
          return result;
        }}/>}
      {comparing && pair && (
        <CollectionCompare pair={pair} onClose={() => setComparing(false)} onOpen={mon => {
          if (compareReturn) compareReturn.current = { trainerId: p.trainerId, ids: pickedIds };
          setComparing(false);
          onOpen(mon);
        }} />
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
            {refreshed ? (
              <div className="storage-lift" data-target={preview ? "" : undefined}>
                <Sprite species={dragged.species} form={dragged.form} gender={dragged.gender} shiny={dragged.shiny} size={52} />
                <small>Lv. {dragged.level}</small>
              </div>
            ) : <Sprite species={dragged.species} form={dragged.form} gender={dragged.gender} shiny={dragged.shiny} size={68} />}
          </div>,
          document.body,
        )}
      </>}
    </div>
  );
}
