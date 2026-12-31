import { EggGlyph } from "./EggMark";
import { MoveCategoryNote } from "./MoveCategory";
import { currentMoves } from "./current-moves";
import MoveCardContent from "./MoveCardContent";
import MoveCategory, { MoveStats } from "./MoveCategory";
import React, { useLayoutEffect, useRef, useState } from "react";
import "./move-learner-preview.css";
import { createPortal } from "react-dom";
import { catalog, speciesData, speciesLabel, tutorMoveIds } from "../shared/game-data.js";
import { AppSelect, BackButton, SwipePage } from "./ui";
import { FitSprite, Icon } from "./art";
import { eggMovesOf, baseSpeciesOf } from "../shared/eggs.js";
import descriptions from "./move-descriptions.json";
import { holdTip } from "./Tips";
import { machineMoves } from "../shared/mart.js";
import { formatMoney } from "../shared/money.js";
import { canTeachChoice, moveLearnerMachines, moveOptionKey } from "./move-learner-machines";
import PokeMart from "./PokeMart";

export const EggMoveMark = () => <span className="egg-move-icon" role="img" aria-label="Egg move" title="Egg move"><EggGlyph size={14} solid /></span>;
export const eggMoveIds = (c) => new Set([...(c.daycareMoveIds || []), ...(c.eggMoveIds || (c.hatched ? [...new Set([...(c.learnedMoveIds || []), ...(c.moveIds || [])])].filter(id => eggMovesOf(baseSpeciesOf(c.species)).includes(id)) : []))]);
const describe = (id) => {
  const t = descriptions[id];
  return !t || t === "No additional effect." ? "A straightforward attack with no extra effect." : t;
};

// The move details popup (type, category, power, accuracy, PP, priority and what it does).
export function MoveInfoModal({ info, species, eggIds = new Set(), onClose }) {
  if (!info) return null;
  return createPortal(
    <div className="modal-backdrop moves-confirm-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} className="panel modal move-info" role="dialog" aria-modal="true" aria-label={`${info.name} details`}>
        <div className="panel-heading">
          <h3>{info.name}</h3>
          <button type="button" className="icon-button" aria-label="Close move details" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="move-info-tags">
          <span className={`type ${info.type.toLowerCase()}`}>{info.type}</span>
          <span className="move-info-cat">{info.category}</span>
          {eggIds.has(info.id) && (
            <span className="move-info-egg">
              <EggMoveMark /> Egg move
            </span>
          )}
        </div>
        <dl className="move-info-stats">
          <div><dt>Power</dt><dd>{info.power || "—"}</dd></div>
          <div><dt>Accuracy</dt><dd>{info.accuracy ? `${info.accuracy}%` : "—"}</dd></div>
          <div><dt>PP</dt><dd>{info.currentPP != null ? `${info.currentPP} / ${info.maxPP ?? info.pp}` : info.pp}</dd></div>
          <div><dt>Priority</dt><dd>{info.priority > 0 ? `+${info.priority}` : info.priority || "0"}</dd></div>
        </dl>
        <p className="move-info-text">{describe(info.id)}</p>
        <MoveCategoryNote move={info} />
        {eggIds.has(info.id) && species && (
          <p className="muted move-info-note">
            {species} can relearn this egg move here.
          </p>
        )}
      </SwipePage>
    </div>,
    document.body,
  );
}

export default function MoveManager({ pokemon, busy, pendingOnly, onChange, now }) {
  const [selected, setSelected] = useState("");
  const [replace, setReplace] = useState("");
  const [holdInfo, setHoldInfo] = useState(null);
  const eggIds = eggMoveIds(pokemon);
  const current = currentMoves(pokemon, now);
  const pending = pokemon.pendingMoves || [];
  const available = [
    ...new Set([
      ...pending,
      ...(pendingOnly
        ? []
        : [
            ...(pokemon.learnedMoveIds || []),
            ...tutorMoveIds(pokemon.species, pokemon.form),
            ...speciesData(pokemon.species, pokemon.form)
              .levelUp.filter((m) => m.level <= pokemon.level)
              .map((m) => m.move),
          ]),
    ]),
  ].filter((id) => !current.some((m) => m.id === id));
  const move = pendingOnly
    ? available[0]
    : available.includes(selected)
      ? selected
      : "";
  const full = current.length >= 4;
  const info = move ? catalog.moves[move] : null;
  const detail = (m) => `${m.power ? `${m.power} power` : "Status move"} · ${m.pp} PP`;
  return (
    <>
      {pendingOnly ? (
        <p>
          {pokemon.nickname || speciesLabel(pokemon.species)} already knows four moves. Should
          it forget one to learn {info?.name}?
        </p>
      ) : (
        <>
          <h3 className="move-section">Moves it can learn</h3>
          {available.length === 0 && <p className="muted">No additional moves to learn right now.</p>}
          <div className="learned-moves move-pick" role="radiogroup" aria-label="Moves it can learn">
            {available.map((id) => {
              const m = catalog.moves[id];
              if (!m) return null;
              const chosen = move === id;
              return (
                <button
                  type="button"
                  key={id}
                  role="radio"
                  aria-checked={chosen}
                  className="move-option"
                  data-chosen={chosen}
                  {...holdTip(() => setHoldInfo(m))}
                  onClick={() => {
                    setSelected(chosen ? "" : id);
                    setReplace("");
                  }}
                >
                  <span className="move-main">
                    <strong>{m.name}{eggIds.has(m.id) && <EggMoveMark />} <MoveCategory category={m.category} size={18} /></strong>
                    <MoveStats move={m} />
                  </span>
                  <span className={`type ${m.type.toLowerCase()}`}>{m.type}</span>
                </button>
              );
            })}
          </div>
          <h3 className="move-section">Known moves</h3>
        </>
      )}
      {info && pendingOnly && (
        <div className="learned-moves move-pick">
          <div className="move-static" data-new="true" {...holdTip(() => setHoldInfo(info))}>
            <span className="move-main">
              <strong>
                {info.name}{eggIds.has(info.id) && <EggMoveMark />} <MoveCategory category={info.category} size={18} />
                <em className="move-new-tag">NEW</em>
              </strong>
              <MoveStats move={info} />
            </span>
            <span className={`type ${info.type.toLowerCase()}`}>{info.type}</span>
          </div>
        </div>
      )}
      {move && full && <p className="move-pick-hint">Tap the move it should forget. Hold a move to read what it does.</p>}
      <div className="learned-moves move-pick" role={move && full ? "radiogroup" : undefined}>
        {current.map((m) => {
          const chosen = full && move && replace === m.id;
          const inner = (
            <>
              <span className="move-main">
                <strong>{m.name}{eggIds.has(m.id) && <EggMoveMark />} <MoveCategory category={m.category} size={18} /></strong>
                <MoveStats move={m} />
              </span>
              <span className={`type ${m.type.toLowerCase()}`}>{m.type}</span>
            </>
          );
          return move && full ? (
            <button
              type="button"
              key={m.id}
              role="radio"
              aria-checked={chosen}
              className="move-option"
              data-chosen={chosen}
              {...holdTip(() => setHoldInfo(m))}
              onClick={() => setReplace(chosen ? "" : m.id)}
            >
              {inner}
            </button>
          ) : (
            <div key={m.id} {...holdTip(() => setHoldInfo(m))}>{inner}</div>
          );
        })}
      </div>
      {move && (
        <div className="move-actions">
          {pending.includes(move) && (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => onChange({ move, dismiss: true })}
            >
              Keep current moves
            </button>
          )}
          <button
            className="btn primary"
            disabled={busy || (full && !current.some((m) => m.id === replace))}
            onClick={() =>
              onChange({ move, replace: full ? replace : undefined })
            }
          >
            Learn {info?.name}
          </button>
        </div>
      )}
      <MoveInfoModal info={current.find((m) => m.id === holdInfo?.id) || holdInfo} species={pokemon.species} eggIds={eggIds} onClose={() => setHoldInfo(null)} />
    </>
  );
}

const machineLabel = (item) => item.toUpperCase();
// A dropdown for the moves a Pokémon can learn: a field showing the chosen move, and a short list that opens under it.
// Level-up and relearn moves come first, then tutors, TMs and HMs.
function MovePicker({ options, value, onPick, eggIds, onInfo }) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.id === value);
  const groups = [
    ["Learned", options.filter((o) => !o.item && !o.tutor)],
    ["Tutor", options.filter((o) => o.tutor)],
    ["TMs", options.filter((o) => o.item && !o.hm)],
    ["HMs", options.filter((o) => o.hm)],
  ].filter(([, list]) => list.length);
  return (
    <div className="move-picker" data-open={open}>
      <div className="move-row">
        <button
          type="button"
          className="move-picker-field"
          aria-haspopup="listbox"
          aria-expanded={open}
          data-chosen={!!chosen}
          onClick={() => setOpen((v) => !v)}
        >
          {chosen ? (
            <span className="move-picker-chosen">
              <MoveCardContent move={catalog.moves[chosen.id]} badge={eggIds.has(chosen.id) ? <EggMoveMark /> : null} />
              {chosen.tutor && <em className="move-source">Tutor</em>}
              {chosen.item && <em className="move-source">{machineLabel(chosen.item)}</em>}
            </span>
          ) : (
            <span className="move-picker-placeholder">Choose a move to learn ({options.length})</span>
          )}
          <Icon name="down" size={20} />
        </button>
        {chosen && (
          <button type="button" className="move-info-btn" aria-label={`About ${catalog.moves[chosen.id].name}`} onClick={() => onInfo(catalog.moves[chosen.id])}>
            <Icon name="info" size={24} />
          </button>
        )}
      </div>
      {open && (
        <div className="move-picker-list learned-moves move-pick" role="listbox" aria-label="Moves it can learn">
          {groups.map(([title, list]) => (
            <React.Fragment key={title}>
              <h4 className="move-picker-group">{title}</h4>
              {list.map((o) => {
                const m = catalog.moves[o.id];
                return (
                  <div className="move-row" key={o.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={value === o.id}
                      className="move-option"
                      data-tone="learn"
                      data-chosen={value === o.id}
                      {...holdTip(() => onInfo(m))}
                      onClick={() => {
                        onPick(value === o.id ? "" : o.id);
                        setOpen(false);
                      }}
                    >
                      <MoveCardContent move={m} badge={eggIds.has(m.id) ? <EggMoveMark /> : null} />
                      {o.item && <em className="move-source">{machineLabel(o.item)} · Reusable</em>}
                    </button>
                    <button type="button" className="move-info-btn" aria-label={`About ${m.name}`} onClick={() => onInfo(m)}>
                      <Icon name="info" size={24} />
                    </button>
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

// Both layouts use the same unlock, ownership and compatibility rules.
function moveChoices(pokemon, player, now, includeShop = false) {
  const eggIds = eggMoveIds(pokemon);
  const current = currentMoves(pokemon, now);
  const known = new Set(current.map((m) => m.id));
  const natural = [
    ...new Set([
      ...(pokemon.pendingMoves || []),
      ...(pokemon.learnedMoveIds || []),
      ...speciesData(pokemon.species, pokemon.form)
        .levelUp.filter((m) => m.level <= pokemon.level)
        .map((m) => m.move),
    ]),
  ].filter((id) => !known.has(id) && catalog.moves[id]);
  const learned = new Set(natural);
  const training = new Set((pokemon.daycareMoveIds || []).filter(id => learned.has(id)));
  const tutors = new Set([...training, ...tutorMoveIds(pokemon.species, pokemon.form).filter((id) => !known.has(id) && !learned.has(id))]);
  const options = [
    ...natural.filter(id => !training.has(id)).map((id) => ({ id })),
    ...Array.from(tutors, (id) => ({ id, tutor: true, daycare: training.has(id) })),
    ...(includeShop
      ? moveLearnerMachines(player, pokemon, known, learned).filter((o) => !tutors.has(o.id))
      : machineMoves(player, pokemon, known).filter((o) => !learned.has(o.id) && !tutors.has(o.id))),
  ];
  return { eggIds, current, known, options };
}

const SOURCE_NAMES = { all: "All", learned: "Learned", tutor: "Tutor", tm: "TMs", hm: "HMs" };
const moveSource = (option) => option.tutor ? "tutor" : !option.item ? "learned" : option.hm ? "hm" : "tm";

function MovePreviewCard({ move, badge, selected, onClick, extraClass = "" }) {
  const Component = onClick ? "button" : "div";
  return (
    <Component
      className={`learner-card move-card-surface ${extraClass}`}
      {...(onClick ? { type: "button", "aria-pressed": selected, onClick } : {})}
    >
      <MoveCardContent move={move} badge={badge} />
    </Component>
  );
}

export function MoveLearnerPage({ pokemon, player, busy, shopBlocked, onBuy, onChange, onClose, now }) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [learn, setLearn] = useState("");
  const [forget, setForget] = useState("");
  const [screen, setScreen] = useState("browse");
  const [inlineError, setInlineError] = useState("");
  const [knownInfo, setKnownInfo] = useState("");
  const scroll = useRef(null);
  const browsePosition = useRef(0);
  const search = useRef(null);
  const learnerPage = useRef(null);
  const headingBack = useRef(null);
  const initialScreen = useRef(true);
  const { eggIds, current, options } = moveChoices(pokemon, player, now, true);
  const name = pokemon.nickname || speciesLabel(pokemon.species);
  const choice = options.find((option) => moveOptionKey(option) === learn);
  const selected = choice && catalog.moves[choice.id];
  const forgotten = current.find((move) => move.id === forget);
  const full = current.length >= 4;
  const term = query.trim().toLowerCase();
  // A search is global: don't silently exclude tutor/egg, TM or HM options
  // because a browsing filter was selected earlier. Clearing restores it.
  const activeSource = term ? "all" : source;
  const matches = options.filter((option) =>
    (activeSource === "all" || moveSource(option) === activeSource)
    && [catalog.moves[option.id].name, catalog.moves[option.id].type, option.item,
      SOURCE_NAMES[moveSource(option)], option.daycare && "Day Care egg move"]
      .some((value) => typeof value === "string" && value.toLowerCase().includes(term)),
  );
  const needSlot = full && !forgotten;
  const showConfirm = screen === "replace";
  const shopping = screen === "shop";
  const teachable = canTeachChoice(choice);
  const needsPurchase = !teachable && !!choice?.shop;
  const teachingItem = choice?.hm && !choice.relearn ? choice.item : undefined;
  const unlockedTM = !!choice?.item && !choice.hm;
  const consumption = needsPurchase
    ? shopBlocked ? "Finish the battle to shop." : `Not unlocked · ${formatMoney(choice.price)} at Pokémart`
    : teachingItem
      ? `${machineLabel(teachingItem)} can be used again.`
      : unlockedTM ? "Unlocked for compatible Pokémon." : "No item is used.";
  const badgeFor = (m) => eggIds.has(m.id) ? <EggMoveMark /> : null;
  const showScreen = (next) => {
    if (screen === "browse" && scroll.current) browsePosition.current = scroll.current.scrollTop;
    search.current?.blur();
    setInlineError("");
    setScreen(next);
  };
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = screen === "browse" ? browsePosition.current : 0;
    if (!initialScreen.current) headingBack.current?.focus({ preventScroll: true });
    initialScreen.current = false;
  }, [screen]);
  // Full-screen portals need to follow the actual visible rectangle while
  // WKWebView pans for a focused input. Keep the title outside the scroll area,
  // and retain status-bar padding where the viewport still overlaps it.
  useLayoutEffect(() => {
    const node = learnerPage.current;
    const vv = window.visualViewport;
    const root = document.documentElement;
    let frame = 0, retries = [], wasOpen = false, width = 0, restingHeight = 0;
    const fit = () => {
      if (!node?.isConnected) return;
      const layout = Math.max(1, window.innerHeight, root.clientHeight);
      const visual = (vv?.scale || 1) < 1.05 ? vv?.height || layout : layout;
      const editing = node.contains(document.activeElement) && document.activeElement?.matches("input, textarea");
      const nativeState = root.dataset.rivalsNativeKeyboard;
      if (width !== root.clientWidth) { width = root.clientWidth; restingHeight = layout; wasOpen = false; }
      else if (!editing && nativeState !== "up" && Math.abs(visual - layout) < 40) restingHeight = layout;
      else restingHeight = Math.max(restingHeight, layout);
      const nativeHeight = Number(root.dataset.rivalsNativeKeyboardHeight);
      const measured = nativeState === "up" && nativeHeight > 0 ? Math.min(visual, nativeHeight) : visual;
      const keyboard = nativeState === "up" || ((editing || wasOpen) && restingHeight - measured > 50);
      const top = keyboard ? Math.min(Math.max(0, Math.round(vv?.offsetTop || 0)), Math.max(0, restingHeight - Math.round(measured))) : 0;
      const height = Math.max(1, Math.min(restingHeight - top, keyboard ? Math.round(measured) : layout));
      // Preserve the shrunk geometry until focus/viewport settles on dismissal.
      wasOpen = keyboard;
      node.style.setProperty("--learner-visible-top", top + "px");
      node.style.setProperty("--learner-visible-height", height + "px");
      node.dataset.learnerKeyboard = keyboard ? "up" : "down";
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; fit(); }); };
    const recheck = () => {
      fit();
      retries.forEach(clearTimeout);
      retries = [120, 300, 500].map(ms => setTimeout(schedule, ms));
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", recheck);
    window.addEventListener("rivals:native-keyboard", recheck);
    node?.addEventListener("focusin", recheck);
    node?.addEventListener("focusout", recheck);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", recheck);
      window.removeEventListener("rivals:native-keyboard", recheck);
      node?.removeEventListener("focusin", recheck);
      node?.removeEventListener("focusout", recheck);
      retries.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
  }, []);
  const back = () => {
    if (busy) return;
    if (screen !== "browse") showScreen("browse");
    else onClose();
  };
  const select = (id) => {
    setLearn(id === learn ? "" : id);
    setForget("");
    setInlineError("");
    search.current?.blur();
  };
  const submit = async () => {
    if (busy || !selected || !teachable || needSlot) return;
    setInlineError("");
    const result = await onChange({ move: selected.id, replace: full ? forgotten?.id : undefined, item: teachingItem, equipUnlocked: unlockedTM });
    if (result?.ok === false) setInlineError(result.error || "Could not save the move. Try again.");
  };
  const reorder = (index, by) => {
    const order = current.map((m) => m.id);
    const [moved] = order.splice(index, 1);
    order.splice(index + by, 0, moved);
    onChange({ order });
  };
  const knownRow = (m) => (
    <>
      <MovePreviewCard move={m} badge={badgeFor(m)} selected={knownInfo === m.id} onClick={() => setKnownInfo(knownInfo === m.id ? "" : m.id)} />
      {knownInfo === m.id && <div className="learner-inline"><p>{describe(m.id)}</p></div>}
    </>
  );
  const switchSource = (key) => {
    setSource(key);
    if (scroll.current) scroll.current.scrollTop = 0;
  };
  // Don't let focusout resize the keyboard viewport under a pressed result.
  // The result's click handler blurs explicitly after recording the selection.
  const keepSearchFocus = (event) => {
    if (search.current && document.activeElement === search.current && event.target.closest?.("button")) event.preventDefault();
  };
  const title = shopping ? "Pokémart" : showConfirm ? (full ? "Replace a move" : "Confirm move") : screen === "known" ? "Known moves" : "Learn a move";

  const learner = (
    <SwipePage
      back={back}
      swipeFullScreen
      internalBack
      liveUnderlay={screen === "browse"}
      data-gesture-lock={busy ? "" : undefined}
      gestureKey={screen}
      depth={screen === "browse" ? 0 : 1}
      forwardedRef={learnerPage}
      className="move-learner-page"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
    >
      <header className="subpage-heading learner-top">
        <BackButton type="button" ref={headingBack} label={screen === "browse" ? "Back to Pokémon details" : "Back to available moves"} onClick={back} disabled={busy} />
        <h1 className="page-title learner-title" id="detail-title">{title}</h1>
        {screen === "browse" && (
          <button type="button" className="btn secondary learner-known-toggle" onClick={() => showScreen("known")}>
            <span>Known moves</span> <span className="learner-count">{current.length}/4</span>
          </button>
        )}
        <p className="learner-pokemon"><FitSprite species={pokemon.species} form={pokemon.form} gender={pokemon.gender} shiny={pokemon.shiny} size={20} pad={1} /> {name} · Lv. {pokemon.level}</p>
      </header>
      <div data-swipe-scroll className="learner-scroll" ref={scroll} onPointerDownCapture={keepSearchFocus} onMouseDownCapture={keepSearchFocus}>
        {screen === "browse" ? (
          <div className="learner-browse">
            <aside className="learner-wide-known">
              <h3>Known moves <small>{current.length}/4</small></h3>
              <div className="learner-list">{current.map((m) => <div key={m.id}>{knownRow(m)}</div>)}</div>
            </aside>
            <section className="learner-browser" aria-label="Available moves">
              <div className="learner-search-row">
                <input ref={search} type="search" aria-label="Search moves" placeholder="Search all moves" value={query}
                  onChange={(e) => { setQuery(e.target.value); setLearn(""); setForget(""); if (scroll.current) scroll.current.scrollTop = 0; }} />
                {query && <button type="button" className="btn secondary" onClick={() => { setQuery(""); setLearn(""); setForget(""); if (scroll.current) scroll.current.scrollTop = 0; search.current?.focus({ preventScroll: true }); }}>Clear</button>}
              </div>
              {!term && <div className="learner-filters" role="group" aria-label="Move source">
                {Object.entries(SOURCE_NAMES).map(([key, text]) => (
                  <button type="button" key={key} className="btn secondary" aria-pressed={source === key} onClick={() => switchSource(key)}>
                    {text}{key === "all" ? ` ${options.length}` : ""}
                  </button>
                ))}
              </div>}
              <p className="learner-result-count" role="status">{matches.length} {matches.length === 1 ? "move" : "moves"} available{term ? " · All sources" : ""}</p>
              {!matches.length ? (
                <p className="learner-empty">{options.length ? "No moves match these filters." : `No additional moves to learn right now. Compatible machines in your Bag or unlocked at the Pokémart appear here.`}</p>
              ) : (
                <div className="learner-groups">
                  {(activeSource === "all" ? ["learned", "tutor", "tm", "hm"] : [activeSource]).map((key) => {
                    const list = matches.filter((option) => moveSource(option) === key);
                    if (!list.length) return null;
                    const headingId = `learner-source-${key}`;
                    return (
                      <section key={key} className="learner-group" aria-labelledby={activeSource === "all" ? headingId : undefined}>
                        {activeSource === "all" && <h3 id={headingId} className="learner-group-title">{SOURCE_NAMES[key]}</h3>}
                        <ul className="learner-list">
                          {list.map((option) => {
                            const m = catalog.moves[option.id];
                            const key = moveOptionKey(option);
                            const picked = learn === key;
                            return <li key={key} className="learner-entry" data-open={picked}>
                              <MovePreviewCard move={m} selected={picked} onClick={() => select(key)} badge={badgeFor(m)} />
                              {picked && (
                                <div className="learner-description">
                                  {option.item && <span className="learner-machine-pill">
                                    {machineLabel(option.item)} · {option.hm || option.count > 0 ? "Reusable" : "Not unlocked"}
                                  </span>}
                                  {option.tutor && <span className="learner-machine-pill">{option.daycare ? "Day Care egg move" : "Tutor · No item needed"}</span>}
                                  <p>{describe(m.id)}</p>
                                  {option.relearn && <p>This move can be relearned without using an item.</p>}
                                </div>
                              )}
                            </li>;
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : shopping ? (
          <div className="learner-narrow learner-tm-shop">
            <PokeMart player={player} busy={busy} blocked={shopBlocked} focusedItem={learn}
              onBuy={onBuy} onPurchaseComplete={() => showScreen("browse")} />
          </div>
        ) : screen === "known" ? (
          <section className="learner-narrow" aria-label="Known moves and battle order">
            <h3>Battle order <small>{current.length}/4</small></h3>
            <p>Use the arrows to change the order these moves appear in battle.</p>
            <ol className="learner-list">
              {current.map((m, i) => <li key={m.id} className="learner-reorder">
                <div>{knownRow(m)}</div>
                <div>
                  <button type="button" className="icon-button" aria-label={`Move ${m.name} up`} onClick={() => reorder(i, -1)} disabled={busy || i === 0}><Icon name="up" /></button>
                  <button type="button" className="icon-button" aria-label={`Move ${m.name} down`} onClick={() => reorder(i, 1)} disabled={busy || i === current.length - 1}><Icon name="down" /></button>
                </div>
              </li>)}
            </ol>
          </section>
        ) : (
          <section className="learner-narrow" aria-label="Confirm move change">
            {selected ? <>
              <h3>Learning</h3>
              <MovePreviewCard move={selected} badge={badgeFor(selected)} />
              {full && <>
                <h3>Choose the move to forget</h3>
                <ol className="learner-list">
                  {current.map((m) => <li key={m.id}>
                    <MovePreviewCard move={m} badge={badgeFor(m)} extraClass="learner-forget" selected={m.id === forgotten?.id} onClick={() => { setForget(m.id === forget ? "" : m.id); setInlineError(""); }} />
                  </li>)}
                </ol>
              </>}
              <div className="learner-inline" aria-live="polite">
                <strong>{forgotten ? `${forgotten.name} → ${selected.name}` : `${unlockedTM ? "Equip" : "Learn"} ${selected.name}`}</strong>
                <p>{consumption}</p>
              </div>
            </> : <p>The selected move is no longer available. Go back to choose another.</p>}
            {inlineError && <p className="learner-error" role="alert">{inlineError}</p>}
          </section>
        )}
      </div>
      {(screen === "browse" || showConfirm) && selected && (
        <footer className="learner-footer">
          <div className="panel learner-action-panel">
            <div className="learner-footer-copy">
              <strong>{showConfirm && forgotten ? `Forget ${forgotten.name}` : selected.name}</strong>
              <small>{showConfirm && needSlot ? "Select a move to forget." : consumption}</small>
            </div>
            {needsPurchase && !showConfirm ? (
              <button type="button" className="btn primary" disabled={busy || shopBlocked}
                onClick={() => showScreen("shop")}>View in Pokémart</button>
            ) : (
              <button type="button" className="btn primary" disabled={busy || !teachable || (showConfirm && needSlot)}
                onClick={showConfirm || (unlockedTM && !full) ? submit : () => showScreen("replace")}>
                {showConfirm ? (full ? "Replace move" : (unlockedTM ? "Equip move" : "Learn this move")) : (full ? "Choose replacement" : unlockedTM ? "Equip move" : "Review move")}
              </button>
            )}
          </div>
        </footer>
      )}
    </SwipePage>
  );
  return createPortal(
    <>
      <div className="learner-swipe-shield" aria-hidden="true" data-gesture-lock />
      {learner}
    </>,
    document.body,
  );
}

// The Moves popup on the Pokémon detail screen: its picture and name, the moves it knows in their own
// box (which can be put in a new order), then a dropdown of the moves it can learn, including the TMs and HMs in the bag.
// Pick one to learn (green) and, if it knows four, one to forget (red); then Learn (in place of the X) asks for a confirmation.
export function MovesPanel({ pokemon, player, busy, onChange, onClose, now }) {
  const [learn, setLearn] = useState("");
  const [forget, setForget] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [reorder, setReorder] = useState(false);
  const [info, setInfo] = useState(null);
  const { eggIds, current, known, options } = moveChoices(pokemon, player, now);
  const full = current.length >= 4;
  const choice = options.find((o) => o.id === learn);
  const learnMove = choice?.id || "";
  const forgetMove = full && known.has(forget) ? forget : "";
  const ready = !!learnMove && (!full || !!forgetMove);
  const name = pokemon.nickname || speciesLabel(pokemon.species);
  const label = (m) => <MoveCardContent move={m} badge={eggIds.has(m.id) ? <EggMoveMark /> : null} />;
  const infoButton = (m) => (
    <button type="button" className="move-info-btn" aria-label={`About ${m.name}`} onClick={() => setInfo(m)}>
      <Icon name="info" size={24} />
    </button>
  );
  const row = (m, key, props) => (
    <div className="move-row" key={key}>
      <button type="button" className="move-option" {...holdTip(() => setInfo(m))} {...props}>
        {label(m)}
      </button>
      {infoButton(m)}
    </div>
  );
  const shift = (index, by) => {
    const order = current.map((m) => m.id);
    const [moved] = order.splice(index, 1);
    order.splice(index + by, 0, moved);
    onChange({ order });
  };
  const selecting = full && !!learnMove && !reorder;
  return (
    <>
      <div className="panel-heading moves-heading">
        <FitSprite species={pokemon.species} form={pokemon.form} gender={pokemon.gender} shiny={pokemon.shiny} size={52} pad={5} />
        <div className="moves-heading-copy">
          <h2 id="detail-title">Moves</h2>
          <strong>{name}</strong>
        </div>
        {ready ? (
          <button type="button" className="btn primary moves-learn" disabled={busy} onClick={() => setConfirm(true)}>
            {choice?.item && !choice.hm ? "Equip" : "Learn"}
          </button>
        ) : (
          <button type="button" className="icon-button" aria-label="Close moves" onClick={onClose}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <section className="moves-known" aria-label="Known moves">
        <div className="moves-known-head">
          <h3 className="move-section">Known moves</h3>
          {current.length > 1 && (
            <button type="button" className="btn secondary moves-reorder-toggle" aria-pressed={reorder} onClick={() => setReorder((v) => !v)}>
              {reorder ? "Done" : "Reorder"}
            </button>
          )}
        </div>
        {reorder && <p className="move-pick-hint">Use the arrows to change the order. This is the order in the battle menu.</p>}
        {selecting && <p className="move-pick-hint">Tap the move it should forget. Hold a move to read what it does.</p>}
        <div className="learned-moves move-pick" role={selecting ? "radiogroup" : undefined}>
          {current.map((m, i) =>
            selecting ? (
              row(m, m.id, {
                role: "radio",
                "aria-checked": forgetMove === m.id,
                "data-tone": "forget",
                "data-chosen": forgetMove === m.id,
                onClick: () => setForget(forgetMove === m.id ? "" : m.id),
              })
            ) : reorder ? (
              <div className="move-row" key={m.id}>
                <div className="move-static" {...holdTip(() => setInfo(m))}>
                  {label(m)}
                </div>
                <div className="move-reorder-btns">
                  <button type="button" className="move-info-btn" aria-label={`Move ${m.name} up`} disabled={busy || i === 0} onClick={() => shift(i, -1)}>
                    <Icon name="up" size={22} />
                  </button>
                  <button type="button" className="move-info-btn" aria-label={`Move ${m.name} down`} disabled={busy || i === current.length - 1} onClick={() => shift(i, 1)}>
                    <Icon name="down" size={22} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="move-row" key={m.id}>
                <div className="move-static" {...holdTip(() => setInfo(m))}>
                  {label(m)}
                </div>
                {infoButton(m)}
              </div>
            ),
          )}
        </div>
      </section>
      <h3 className="move-section">Available moves</h3>
      {options.length === 0 ? (
        <p className="muted">No additional moves are available for {name} right now.</p>
      ) : (
        <MovePicker
          options={options}
          value={learnMove}
          eggIds={eggIds}
          onInfo={setInfo}
          onPick={(id) => {
            setLearn(id);
            setForget("");
            setReorder(false);
          }}
        />
      )}
      <MoveInfoModal info={current.find((m) => m.id === info?.id) || info} species={pokemon.species} eggIds={eggIds} onClose={() => setInfo(null)} />
      {confirm && createPortal(
        <div className="modal-backdrop moves-confirm-backdrop" onClick={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <SwipePage back={() => setConfirm(false)} className="panel modal moves-confirm" role="dialog" aria-modal="true" aria-label="Confirm">
            <h3>
              {forgetMove
                ? `Replace ${catalog.moves[forgetMove]?.name} with ${catalog.moves[learnMove]?.name}?`
                : `${choice?.item && !choice.hm ? "Equip" : "Learn"} ${catalog.moves[learnMove]?.name}?`}
            </h3>
            {choice?.tutor && <p className="muted">Tutor move. No item is used.</p>}
            {choice?.item && (
              <p className="muted">{choice.hm ? `${machineLabel(choice.item)} can be used again.` : "Unlocked for compatible Pokémon."}</p>
            )}
            <div className="move-actions">
              <button type="button" className="btn secondary" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  setConfirm(false);
                  await onChange({ move: learnMove, replace: forgetMove || undefined, item: choice?.hm ? choice.item : undefined, equipUnlocked: !!choice?.item && !choice.hm });
                  setLearn("");
                  setForget("");
                }}
              >
                {forgetMove ? "Replace" : choice?.item && !choice.hm ? "Equip" : "Learn"}
              </button>
            </div>
          </SwipePage>
        </div>,
        document.body,
      )}
    </>
  );
}
