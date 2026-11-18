import React, { useEffect, useId, useRef, useState } from "react";
import { Sprite, Icon } from "./art";
import { InfoButton, TipPopup, useTip } from "./Tips";
import { SwipePage } from "./ui";
import { Celebrate } from "./premium";
import { TIERS, SELL_VALUE, eggStatus, incubatorSlots, breedSpecies, baseSpeciesOf, eggSpeed, eggSpeedFor, shinySlotIndex, incubatorGrade, INCUBATOR_GRADES, eggLuck } from "../shared/eggs.js";
import { daycareIds } from "../shared/daycare.js";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { EggMoveMark } from "./MoveManager";

// Each rarity has its own colour, body and spots.
export const EGG_COLORS = {
  common: { body: "#f1ead2", edge: "#cdbf9a", spot: "#a9c98b", glow: "#cdbf9a" },
  uncommon: { body: "#a9d6ff", edge: "#5e9fe0", spot: "#3f7fcc", glow: "#6fb4ff" },
  rare: { body: "#d3b3ff", edge: "#9a6fe0", spot: "#7b4fc4", glow: "#b48cff" },
  legendary: { body: "#ffd96a", edge: "#e0a21f", spot: "#ff8a3d", glow: "#ffcf4a" },
};
// The Emerald cartridge egg, tinted by rarity (see .egg-art img in atlas.css).
// Cracks appear as it nears hatching.
const EGG_BASE = `${import.meta.env.BASE_URL}emerald/eggs/`;
export function EggArt({ tier = "common", size = 72, hatching = false, level = 0 }) {
  const base = hatching ? "tall-egg-crack-3" : level >= 4 ? "tall-egg-crack-2" : level >= 3 ? "tall-egg-crack-1" : "tall-egg";
  // Only the spots change colour with rarity; the shell stays the same.
  const frame = ["uncommon", "rare", "legendary"].includes(tier) ? `${base}-${tier}` : base;
  return (
    <span
      className={`egg-art${hatching ? " hatching" : ""}`}
      data-level={level}
      data-tier={tier}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img src={`${EGG_BASE}${frame}.png`} alt="" draggable="false" />
    </span>
  );
}
// An incubator: a glass dome on a base. Empty, or with the egg inside (spots coloured by rarity).
export function IncubatorArt({ egg = null, size = 96, level = 0, progress = 0, grade = 0, shiny = false }) {
  const id = useId().replace(/:/g, "");
  const filled = !!egg;
  return (
    <span className="incubator-art" data-filled={filled} data-grade={grade} data-shiny={shiny ? "true" : undefined} style={{ width: size, height: size * 1.04 }} aria-hidden="true">
      <svg viewBox="0 0 96 100" width={size} height={size * 1.04}>
        <defs>
          <clipPath id={`dome-${id}`}>
            <path d="M16 82 V46 C16 22 31 8 48 8 C65 8 80 22 80 46 V82 Z" />
          </clipPath>
        </defs>
        <rect x="10" y="82" width="76" height="12" rx="6" className="inc-base" />
        <rect x="22" y="86" width="52" height="3" rx="1.5" className="inc-lamp" />
        {filled && <rect x="22" y="86" width={Math.max(3, 52 * Math.min(1, progress))} height="3" rx="1.5" className="inc-fill" />}
        <path d="M16 82 V46 C16 22 31 8 48 8 C65 8 80 22 80 46 V82 Z" className="inc-dome" />
        {filled && (
          <g clipPath={`url(#dome-${id})`}>
            <ellipse cx="48" cy="80" rx="34" ry="22" className="inc-glow" />
          </g>
        )}
        {grade === 1 && (
          <g className="inc-armor" aria-hidden="true">
            <path d="M16 82 V46 C16 22 31 8 48 8 C65 8 80 22 80 46 V82" className="inc-lava-under" />
            <path d="M16 82 V46 C16 22 31 8 48 8 C65 8 80 22 80 46 V82" className="inc-plate" />
          </g>
        )}
        {grade >= 2 && (
          <g className="inc-flames" aria-hidden="true">
            {[
              [30, 82, 1.2, 0.4, 1.1],
              [42, 82, 1.5, 0.1, 0.8],
              [54, 82, 1.45, 0.55, 0.95],
              [66, 82, 1.25, 0.25, 1.05],
              [22, 82, 1.0, 0.7, 0.85],
              [74, 82, 1.0, 0.05, 0.9],
              [48, 82, 1.0, 0.35, 0.75],
            ].map(([x, y, k, d, t], i) => (
              <g key={`b${i}`} transform={`translate(${x} ${y}) scale(${k})`}>
                <g className="inc-flame" style={{ animationDelay: `${d}s`, animationDuration: `${t}s` }}>
                  <path d="M0 0 C-7 -5 -7 -13 -1 -22 C0 -15 4 -13 6 -8 C8 -3 4 0 0 0Z" className="inc-flame-out" />
                  <path d="M0 0 C-3 -3 -3 -8 0 -12 C1 -8 3 -6 3 -3 C3 -1 2 0 0 0Z" className="inc-flame-in" />
                </g>
              </g>
            ))}
            {[
              [17, 84, 1.3, 0.2, 0.85],
              [17, 70, 1.05, 0.5, 0.8],
              [17, 56, 0.95, 0.1, 0.75],
              [19, 42, 0.85, 0.4, 0.7],
              [27, 28, 0.75, 0.0, 0.65],
              [79, 84, 1.3, 0.35, 0.8],
              [79, 70, 1.05, 0.05, 0.85],
              [79, 56, 0.95, 0.45, 0.7],
              [77, 42, 0.85, 0.25, 0.75],
              [69, 28, 0.75, 0.55, 0.7],
              [48, 14, 0.7, 0.3, 0.6],
            ].map(([x, y, k, d, t], i) => (
              <g key={`f${i}`} transform={`translate(${x} ${y}) scale(${k})`}>
                <g className="inc-flame" style={{ animationDelay: `${d}s`, animationDuration: `${t}s` }}>
                  <path d="M0 0 C-7 -5 -7 -13 -1 -22 C0 -15 4 -13 6 -8 C8 -3 4 0 0 0Z" className="inc-flame-out" />
                  <path d="M0 0 C-3 -3 -3 -8 0 -12 C1 -8 3 -6 3 -3 C3 -1 2 0 0 0Z" className="inc-flame-in" />
                </g>
              </g>
            ))}
            {[24, 34, 45, 56, 66, 74, 50].map((x, i) => (
              <circle key={i} cx={x} cy="78" r={1.1 + (i % 3) * 0.5} className="inc-ember" style={{ animationDelay: `${i * 0.45}s`, animationDuration: `${2 + (i % 4) * 0.6}s` }} />
            ))}
          </g>
        )}
        {shiny && (
          <g className="inc-shiny" aria-hidden="true">
            <ellipse cx="48" cy="60" rx="30" ry="34" className="inc-shiny-glow" />
            {[[26, 30, 1], [70, 38, 0.8], [58, 20, 0.7], [34, 56, 0.6]].map(([x, y, k], i) => (
              <path key={i} transform={`translate(${x} ${y}) scale(${k})`} d="M0 -7 L1.9 -1.9 L7 0 L1.9 1.9 L0 7 L-1.9 1.9 L-7 0 L-1.9 -1.9Z" className="inc-shiny-star" style={{ animationDelay: `${i * 0.5}s` }} />
            ))}
          </g>
        )}
        <path d="M24 46 C24 32 31 22 40 17" className="inc-shine" />
        <path d="M16 82 V46 C16 22 31 8 48 8 C65 8 80 22 80 46 V82 Z" className="inc-rim" />
        <rect x="40" y="2" width="16" height="6" rx="3" className="inc-base" />
      </svg>
      {filled && (
        <span className="incubator-egg" data-tier={egg.tier}>
          <EggArt tier={egg.tier} size={Math.round(size * 0.46)} level={level} />
        </span>
      )}
    </span>
  );
}
// The earlier egg drawn in code (kept for reference, no longer used).
function DrawnEgg({ tier = "common", size = 72, hatching = false, level = 0 }) {
  const c = EGG_COLORS[tier] || EGG_COLORS.common;
  return (
    <svg
      className={`egg-art${hatching ? " hatching" : ""}`}
      data-level={level}
      data-tier={tier}
      width={size}
      height={size * 1.25}
      viewBox="0 0 64 80"
      aria-hidden="true"
    >
      <ellipse cx="32" cy="46" rx="25" ry="31" fill={c.body} stroke={c.edge} strokeWidth="2.4" />
      <ellipse cx="22" cy="30" rx="7" ry="10" fill="#ffffff" opacity="0.45" transform="rotate(-18 22 30)" />
      <circle cx="40" cy="40" r="5" fill={c.spot} />
      <circle cx="26" cy="54" r="4" fill={c.spot} />
      <circle cx="42" cy="62" r="3.4" fill={c.spot} />
      <circle cx="30" cy="68" r="2.6" fill={c.spot} />
      {tier === "legendary" && <path d="M32 10l2.6 6 6.4.6-4.8 4.2 1.5 6.3L32 24l-5.7 3.1 1.5-6.3L23 16.6l6.4-.6z" fill="#fff6c8" opacity="0.9" />}
      {level >= 3 && <path d="M24 44l5 5 4-6 5 6 4-5" fill="none" stroke={c.edge} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
const useNow = (ms = 30000) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
};
// How lively the egg looks: still at first, then wobbling, then shaking with cracks, then ready.
export const eggLevel = (s) => (s.ready ? 4 : s.progress >= 0.75 ? 3 : s.progress >= 0.5 ? 2 : s.progress >= 0.25 ? 1 : 0);
// The egg in the header's top right corner, in a circle. It follows the egg closest to hatching.
export function EggBadge({ player: p, onOpen }) {
  const now = useNow();
  const list = p?.eggs?.list || [];
  const warm = list.filter((e) => e.since != null).map((e) => ({ egg: e, s: eggStatus(e, now, eggSpeedFor(p, e)) })).sort((a, b) => b.s.progress - a.s.progress),
    top = warm[0] || (list[0] ? { egg: list[0], s: eggStatus(list[0], now) } : null),
    level = warm[0] ? eggLevel(warm[0].s) : 0;
  return (
    <button
      type="button"
      className="egg-badge"
      data-empty={!top}
      data-level={level}
      aria-label={top ? `Eggs: ${list.length}. ${TIERS[top.egg.tier].label} egg ${Math.round(top.s.progress * 100)} percent` : "Eggs"}
      onClick={onOpen}
    >
      <EggArt tier={top?.egg.tier || "common"} size={22} level={level} />
      {list.length > 1 && <span className="egg-badge-count">{list.length}</span>}
    </button>
  );
}
const left = (ms) => {
  const h = ms / 3600000;
  if (h >= 48) return `${Math.floor(h / 24)}d ${Math.round(h % 24)}h`;
  if (h >= 1) return `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`;
  return ms > 0 ? `${Math.max(1, Math.ceil(ms / 60000))} min` : "done";
};
const hatchedText = (egg, now, speed = 1) => `${Math.round(eggStatus(egg, now, speed).progress * 100)}% hatched`;
// A waiting egg: a square card. Tapping it opens a popup with Incubate and Sell.
function WaitingCard({ egg, busy, onOpen, drag, dragging, over }) {
  const now = useNow();
  const pct = Math.round(eggStatus(egg, now).progress * 100);
  return (
    <button
      type="button"
      className="egg-square"
      data-tier={egg.tier}
      data-gesture-lock="true"
      data-drop={`card:${egg.id}`}
      data-over={over}
      data-dragging={dragging}
      disabled={busy}
      onClick={() => onOpen(egg)}
      onPointerDown={drag}
      aria-label={`${TIERS[egg.tier].label} egg, ${pct}% hatched`}
    >
      <EggArt tier={egg.tier} size={40} />
      <span className="egg-square-info">
        <strong>{TIERS[egg.tier].label}</strong>
        <small>{pct}% hatched</small>
        <span className="egg-square-bar">
          <i style={{ width: `${pct}%` }} />
        </span>
      </span>
    </button>
  );
}
const EGG_INTRO_KEY = "rivals.eggsIntroSeen";
export function EggRules() {
  return (
    <ul className="egg-rules-list">
      <li>An egg hatches with real time in an incubator, even with the game closed.</li>
      <li>Every wild catch or defeat while it is in there (idle expeditions too) speeds it up.</li>
      <li>Rarer eggs take longer to hatch.</li>
      <li>Rarer eggs hatch better Pokémon with more egg moves and a bigger shiny chance.</li>
      <li>Eggs do not need to be in your team.</li>
      <li>
        Eggs cannot be bought, but Professor Oak pays research points for one:{" "}
        {Object.entries(SELL_VALUE).map(([t, v]) => `${TIERS[t].label} ${v}`).join(", ")}.
      </li>
      <li>
        Get eggs from idle expeditions, Gyms and rewards, or from the Day Care: leave a male and a female of the same
        Pokémon (or a Ditto with another Pokémon) there.
      </li>
    </ul>
  );
}
// The Day Care button for the Eggs page header: the Day Care Lady and, when an egg is waiting, a dot.
export function DayCareButton({ player: p, onOpen }) {
  const pairs = p.daycare?.pairs || [],
    ready = pairs.filter((x) => x.egg).length;
  return (
    <button
      type="button"
      className="daycare-chip"
      onClick={onOpen}
      aria-label={ready ? `Day Care, ${ready} egg${ready > 1 ? "s" : ""} ready` : "Day Care"}
    >
      <img src={`${import.meta.env.BASE_URL}emerald/daycare-lady.png`} alt="" draggable="false" />
      <span>Day Care</span>
      {ready > 0 && <i className="daycare-chip-dot" aria-hidden="true" />}
    </button>
  );
}
// ---- Day Care ---------------------------------------------------------------
export function DayCare({ player: p, busy, onPick, onWithdraw, onCollect }) {
  const pairs = p.daycare?.pairs || [],
    there = daycareIds(p);
  const dayTip = useTip("daycare", { ready: pairs.length > 0 });
  if (!pairs.length)
    return (
      <>
        <p className="muted daycare-locked">
          Fund Professor Oak's Day Care research to leave Pokémon here to train, and to make eggs with a male and a female of one species, or a Ditto.
        </p>
      </>
    );
  const mon = (id) => p.party.find((c) => c.id === id);
  const dayPopup = (
    <TipPopup
      tip={dayTip}
      title="How the Day Care works"
      points={[
        "Leave Pokémon here and they train while you are away.",
        "Put a male in the Male slot and a female in the Female slot. A male and a female of one species, or a Ditto (in either slot) with anything else, can make an egg. About a 2% chance every hour.",
        "Collect the egg here, then hatch it from the Eggs page.",
      ]}
    />
  );
  // The first slot of a pair is the male's, the second the female's (a Ditto fits either).
  const slot = (index, id, side) => {
    const c = id && mon(id);
    const role = side === "a" ? "Male" : "Female";
    return c ? (
      <div className="daycare-slot" data-filled="true">
        <small className="daycare-role">{c.gender === "M" ? "Male" : c.gender === "F" ? "Female" : role}</small>
        <Sprite species={c.species} shiny={c.shiny} size={48} />
        <strong>{c.nickname || speciesLabel(c.species)}</strong>
        <small>Lv. {c.level}</small>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => onWithdraw(c.id)}>
          Take back
        </button>
      </div>
    ) : (
      <button type="button" className="daycare-slot" data-filled="false" disabled={busy} onClick={() => onPick(index, side)}>
        <small className="daycare-role">{role}</small>
        <span className="daycare-plus">+</span>
        <small>{side === "a" ? "Add a male" : "Add a female"}</small>
      </button>
    );
  };
  return (
    <>
      {dayPopup}
      <div className="section-title-row daycare-title-row">
        <small className="muted">Pairs</small>
        <InfoButton onClick={dayTip.show} label="How the Day Care works" />
      </div>
      {pairs.map((pair, i) => {
        const x = mon(pair.a),
          y = mon(pair.b),
          species = x && y ? breedSpecies(x, y) : null;
        return (
          <article className="panel daycare-pair" key={i}>
            <div className="daycare-slots">
              {slot(i, pair.a, "a")}
              {slot(i, pair.b, "b")}
            </div>
            <p className="muted daycare-note">
              {pair.egg
                ? "They left an egg for you."
                : !x && !y
                  ? "Leave Pokémon here and they train while you are away."
                  : species
                      ? `They can make a ${baseOf(species)} egg. About a 2% chance every hour.`
                      : x && y
                        ? "These two train together, but cannot make an egg."
                        : "Add the other parent: a male and a female of one species, or a Ditto with anything else, can make an egg."}
            </p>
            {pair.egg && (
              <button type="button" className="btn primary daycare-egg" disabled={busy} onClick={() => onCollect(i)}>
                <EggArt tier={pair.egg.tier} size={26} />
                <span>Collect egg</span>
              </button>
            )}
          </article>
        );
      })}
    </>
  );
}
const baseOf = (species) => baseSpeciesOf(species);
// A popup that can be swiped down to dismiss, as well as closed with its X.
function SwipeSheet({ onClose, className, children, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let y0 = null,
      dy = 0,
      dragging = false;
    const start = (e) => {
      y0 = e.touches[0].clientY;
      dy = 0;
      dragging = false;
    };
    const move = (e) => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (!dragging && dy > 12) dragging = true;
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      el.style.transition = "none";
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
      el.style.opacity = String(Math.max(0.35, 1 - dy / 400));
    };
    const end = () => {
      if (y0 == null) return;
      el.style.transition = "transform 0.2s ease, opacity 0.2s ease";
      if (dragging && dy > 90) {
        el.style.transform = "translateY(120%)";
        el.style.opacity = "0";
        setTimeout(onClose, 160);
      } else {
        el.style.transform = "";
        el.style.opacity = "";
      }
      y0 = null;
      dragging = false;
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [onClose]);
  return (
    <div ref={ref} className={className} data-gesture-lock="true" {...props}>
      {children}
    </div>
  );
}
export function EggsPanel({ player: p, busy, onIncubate, onRemove, onSell, onReorder, onSwap }) {
  const now = useNow(15000);
  const [confirming, setConfirming] = useState(null);
  const [sel, setSel] = useState(null);
  const [swapping, setSwapping] = useState(false);
  const [incoming, setIncoming] = useState(null);
  const [picked, setPicked] = useState(null);
  const list = p.eggs?.list || [],
    slots = incubatorSlots(p),
    inside = list.filter((e) => e.since != null),
    waiting = list.filter((e) => e.since == null),
    // Each incubator has its own egg (an egg's slot), so an empty first incubator stays empty.
    bySlot = Array.from({ length: slots }, (_, i) => inside.find((e) => e.slot === i) || null),
    sp = eggSpeed(p),
    grade = incubatorGrade(p);
  // Drag and drop: press an egg and drag it onto another waiting egg
  // (reorder) or onto an incubator (put it in, or swap with the egg there). An
  // egg in an incubator can be dragged onto a waiting egg to swap them.
  const [drag, setDrag] = useState(null);
  const suppress = useRef(false);
  const dropOn = (src, over) => {
    if (!over) return;
    const [target, id] = over.split(":");
    if (src.kind === "w") {
      if (target === "card" && id !== src.egg.id) {
        const ids = waiting.map((e) => e.id).filter((x) => x !== src.egg.id),
          at = ids.indexOf(id),
          from = waiting.findIndex((e) => e.id === src.egg.id),
          to = waiting.findIndex((e) => e.id === id);
        ids.splice(from < to ? at + 1 : at, 0, src.egg.id);
        onReorder?.(ids);
      } else if (target === "slot") {
        const there = bySlot[Number(id)];
        if (there) onSwap?.(src.egg.id, there.id);
        else if (inside.length < slots) onIncubate(src.egg.id, Number(id));
      }
    } else if (target === "card") onSwap?.(id, src.egg.id);
  };
  const startDrag = (e, kind, egg) => {
    if (busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    const st = { kind, egg, sx: e.clientX, sy: e.clientY, active: false, timer: null, pid: e.pointerId };
    const at = (x, y) => document.elementFromPoint(x, y)?.closest("[data-drop]")?.getAttribute("data-drop") || null;
    const activate = () => {
      st.active = true;
      setDrag({ kind, egg, x: st.sx, y: st.sy, over: null });
      try {
        navigator.vibrate?.(8);
      } catch {}
    };
    // While an egg is being dragged, finger moves belong to the drag: stop the page
    // scrolling and keep the back swipe from seeing them.
    const block = (ev) => {
      if (!st.active) return;
      if (ev.cancelable) ev.preventDefault();
      ev.stopPropagation();
    };
    const end = () => {
      clearTimeout(st.timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.removeEventListener("touchmove", block, true);
      setDrag(null);
    };
    function move(ev) {
      if (ev.pointerId !== st.pid) return;
      if (!st.active) {
        if (Math.hypot(ev.clientX - st.sx, ev.clientY - st.sy) < 8) return;
        activate();
      }
      setDrag((d) => d && { ...d, x: ev.clientX, y: ev.clientY, over: at(ev.clientX, ev.clientY) });
    }
    function up(ev) {
      if (ev.pointerId !== st.pid) return;
      const over = st.active ? at(ev.clientX, ev.clientY) : null,
        was = st.active;
      end();
      if (was) {
        suppress.current = true;
        setTimeout(() => (suppress.current = false), 350);
        dropOn(st, over);
      }
    }
    function cancel(ev) {
      if (ev.pointerId === st.pid) end();
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    document.addEventListener("touchmove", block, { passive: false, capture: true });
  };
  // The rules show once, the first time the Eggs page is opened. After that
  // they live in Settings.
  const [introSeen, setIntroSeen] = useState(() => {
    try {
      return localStorage.getItem(EGG_INTRO_KEY) === "1";
    } catch {
      return true;
    }
  });
  return (
    <section className="eggs-panel" aria-label="Eggs">
      {list.length === 0 && (
        <div className="panel egg-empty-card">
          <EggArt tier="common" size={64} />
          <strong>No eggs yet</strong>
          <p className="muted">
            Find them on idle expeditions, win them at Gyms and from rewards, or leave a male and a female of the same
            Pokémon at the Day Care.
          </p>
        </div>
      )}
      {!introSeen && (
        <div className="panel egg-rules">
          <strong>How eggs work</strong>
          <EggRules />
          <button
            className="btn primary"
            onClick={() => {
              try {
                localStorage.setItem(EGG_INTRO_KEY, "1");
              } catch {}
              setIntroSeen(true);
            }}
          >
            Got it
          </button>
          <p className="muted egg-rules-where">You can read this again in Settings, under Battle Settings.</p>
        </div>
      )}
      <h2>
        Incubators ({inside.length}/{slots})
      </h2>
      {grade > 0 && (
        <p className="muted incubator-grade">
          {INCUBATOR_GRADES[grade].name} incubators: eggs hatch {sp >= 2 ? "twice as fast" : `${Math.round((sp - 1) * 100)}% faster`}.
          {grade === 1 && " Lava-armoured shells keep every egg snug."}
          {grade >= 2 && " The Flame Body keeps every egg burning warm."}
        </p>
      )}
      <div className="incubator-row">
        {Array.from({ length: slots }, (_, i) => {
          const egg = bySlot[i];
          return (
            <button
              type="button"
              className="incubator-slot"
              key={egg?.id || `free-${i}`}
              data-filled={!!egg}
              aria-pressed={sel === i}
              aria-label={`Incubator ${i + 1}: ${egg ? `${TIERS[egg.tier].label} egg` : "empty"}`}
              data-gesture-lock={egg ? "true" : undefined}
              data-drop={`slot:${i}`}
              data-over={drag?.over === `slot:${i}`}
              data-dragging={drag?.kind === "i" && drag.egg.id === egg?.id}
              onPointerDown={egg ? (e) => startDrag(e, "i", egg) : undefined}
              onClick={() => {
                if (suppress.current) return;
                setSel(sel === i ? null : i);
                setSwapping(false);
              }}
            >
              <IncubatorArt key={egg?.id || 'none'} egg={egg} shiny={i === shinySlotIndex(p)} size={92} level={egg ? eggLevel(eggStatus(egg, now, eggSpeedFor(p, egg))) : 0} progress={egg ? eggStatus(egg, now, eggSpeedFor(p, egg)).progress : 0} grade={grade} />
              <small>{egg ? TIERS[egg.tier].label : i === shinySlotIndex(p) ? "Shiny" : "Empty"}</small>
            </button>
          );
        })}
      </div>
      {shinySlotIndex(p) >= 0 && (
        <p className="muted incubator-grade incubator-shiny-note">
          <Icon name="shiny" size={14} /> The last incubator is the Shiny Incubator: any egg hatched in it is always shiny, but it takes twice as long.
        </p>
      )}
      {sel !== null && sel < slots && (() => {
        const egg = bySlot[sel] || null;
        const picking = !egg || swapping;
        const close = () => {
          setSel(null);
          setSwapping(false);
        };
        return (
          <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
            <SwipeSheet className="panel modal incubator-sheet" onClose={close} role="dialog" aria-modal="true" aria-label={`Incubator ${sel + 1}`}>
<button type="button" className="icon-button egg-sheet-x" onClick={close} aria-label="Close">
<Icon name="close" />
</button>
              {picking ? (
                <>
                  <h3>{egg ? "Swap for which egg?" : "Put which egg in?"}</h3>
                  {waiting.length === 0 && <p className="muted">No eggs waiting.</p>}
                  <div className="egg-pick-list">
                    {waiting.map((w) => (
                      <button
                        type="button"
                        key={w.id}
                        className="egg-pick"
                        disabled={busy}
                        onClick={async () => {
                          close();
                          if (egg) await onSwap(w.id, egg.id);
                          else await onIncubate(w.id, sel);
                        }}
                      >
                        <EggArt tier={w.tier} size={40} />
                        <span>
                          <strong>{TIERS[w.tier].label}</strong>
                          <small>{hatchedText(w, now)}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="btn secondary" onClick={egg ? () => setSwapping(false) : close}>
                      {egg ? "Back" : "Cancel"}
                    </button>
                  </div>
                </>
              ) : (
                (() => {
                  const st = eggStatus(egg, now, eggSpeedFor(p, egg));
                  return (
                    <>
                      <div className="incubator-detail-head">
                        <EggArt tier={egg.tier} size={44} level={eggLevel(st)} />
                        <div className="egg-info">
                          <strong>{TIERS[egg.tier].label}</strong>
                          <small>{hatchedText(egg, now, eggSpeedFor(p, egg))}</small>
                        </div>
                      </div>
                      <div className="egg-progress">
                        <progress value={st.progress} max={1} aria-label="Hatching progress" />
                        <small>{Math.round(st.progress * 100)}%</small>
                      </div>
                      <div className="modal-actions">
                        <button type="button" className="btn secondary" disabled={busy || waiting.length === 0} onClick={() => setSwapping(true)}>
                          Swap
                        </button>
                        <button
                          type="button"
                          className="btn secondary"
                          disabled={busy}
                          onClick={async () => {
                            close();
                            await onRemove(egg.id);
                          }}
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          className="btn danger egg-sell"
                          disabled={busy}
                          onClick={() => {
                            close();
                            setConfirming(egg);
                          }}
                        >
                          Sell
                        </button>
                      </div>
                    </>
                  );
                })()
              )}
            </SwipeSheet>
          </div>
        );
      })()}
      <h2>Eggs waiting ({waiting.length})</h2>
      {waiting.length === 0 && list.length > 0 && <p className="muted egg-empty">No eggs waiting.</p>}
      <div className="egg-grid">
        {waiting.map((e) => (
          <WaitingCard
            key={e.id}
            egg={e}
            busy={busy}
            onOpen={(egg) => !suppress.current && setPicked(egg)}
            drag={(ev) => startDrag(ev, "w", e)}
            dragging={drag?.kind === "w" && drag.egg.id === e.id}
            over={drag?.over === `card:${e.id}` && !(drag.kind === "w" && drag.egg.id === e.id)}
          />
        ))}
      </div>
      {drag && (
        <div className="egg-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <EggArt tier={drag.egg.tier} size={56} />
        </div>
      )}
      {picked && (() => {
        const egg = waiting.find((w) => w.id === picked.id);
        if (!egg) return null;
        const st = eggStatus(egg, now);
        const close = () => setPicked(null);
        return (
          <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
            <SwipeSheet className="panel modal incubator-sheet" onClose={close} role="dialog" aria-modal="true" aria-label={`${TIERS[egg.tier].label} egg`}>
<button type="button" className="icon-button egg-sheet-x" onClick={close} aria-label="Close">
<Icon name="close" />
</button>
              <div className="incubator-detail-head">
                <EggArt tier={egg.tier} size={44} />
                <div className="egg-info">
                  <strong>{TIERS[egg.tier].label}</strong>
                  <small>{hatchedText(egg, now)}</small>
                </div>
              </div>
              <div className="egg-progress">
                <progress value={st.progress} max={1} aria-label="Hatching progress" />
                <small>{Math.round(st.progress * 100)}%</small>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy}
                  onClick={() => {
                    close();
                    if (inside.length >= slots) setIncoming(egg);
                    else onIncubate(egg.id);
                  }}
                >
                  Incubate
                </button>
                <button
                  type="button"
                  className="btn danger egg-sell"
                  disabled={busy}
                  onClick={() => {
                    close();
                    setConfirming(egg);
                  }}
                >
                  Sell
                </button>
              </div>
            </SwipeSheet>
          </div>
        );
      })()}
      {incoming && (
        <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setIncoming(null)}>
          <SwipeSheet className="panel modal incubator-sheet" onClose={() => setIncoming(null)} role="dialog" aria-modal="true" aria-label="Swap with which egg">
            <h3>Swap with which egg?</h3>
            <p className="muted">Your incubators are full. Choose the egg to take out for your {TIERS[incoming.tier].label.toLowerCase()} egg.</p>
            <div className="egg-pick-list">
              {inside.map((w) => (
                <button
                  type="button"
                  key={w.id}
                  className="egg-pick"
                  disabled={busy}
                  onClick={async () => {
                    const next = incoming;
                    setIncoming(null);
                    await onSwap(next.id, w.id);
                  }}
                >
                  <EggArt tier={w.tier} size={36} />
                  <span>
                    <strong>{TIERS[w.tier].label}</strong>
                    <small>{Math.round(eggStatus(w, now, eggSpeedFor(p, w)).progress * 100)}% hatched</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setIncoming(null)}>
                Cancel
              </button>
            </div>
          </SwipeSheet>
        </div>
      )}
      {confirming && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setConfirming(null)}>
          <div className="panel modal egg-sell-popup" role="dialog" aria-modal="true" aria-labelledby="sell-title">
            <EggArt tier={confirming.tier} size={56} />
            <h2 id="sell-title">Sell this {TIERS[confirming.tier].label.toLowerCase()} egg?</h2>
            <p className="muted">
              Professor Oak pays {SELL_VALUE[confirming.tier]} research points for it. You can't get it back.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setConfirming(null)} autoFocus>
                Keep it
              </button>
              <button
                type="button"
                className="btn danger"
                disabled={busy}
                onClick={() => {
                  const egg = confirming;
                  setConfirming(null);
                  onSell(egg);
                }}
              >
                Sell for {SELL_VALUE[confirming.tier]}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
// The hatch scene is one smooth timeline (CSS keyframes, nothing mounts or pops in part-way): the egg settles and
// the tier's glow fades in, it wobbles harder while cracks spread and energy gathers, then it bursts into two
// halves, a bloom of light and a ring, and the Pokémon appears from a white silhouette. Rarer eggs take longer
// and gather more light. `burst` is when the shell breaks, in seconds.
const HATCH_TIMING = { common: 3.1, uncommon: 3.5, rare: 4.1, legendary: 5.0 };
const HATCH_COLORS = { common: "#f1e6c0", uncommon: "#7ec8ff", rare: "#c58cff", legendary: "#ffd45e" };
// Light gathering into the egg: [angle, distance, delay as a share of the build-up, size].
const GATHER = Array.from({ length: 22 }, (_, i) => ({ a: (i * 137.5) % 360, r: 96 + ((i * 31) % 56), d: ((i * 17) % 60) / 100 + 0.18, s: 3 + (i % 3) }));
const GATHER_COUNT = { common: 0, uncommon: 8, rare: 16, legendary: 22 };
// Shell shards thrown out when it breaks: [x, peak height, fall, turn, delay].
const SHARDS = Array.from({ length: 12 }, (_, i) => ({ x: ((i % 6) - 2.5) * 34, up: 70 + ((i * 37) % 70), turn: 200 + ((i * 53) % 320), w: 4 + (i % 3) * 2, d: (i % 4) * 0.03, spot: i % 2 === 0 }));
// The shell breaks into pieces of the egg itself: irregular shards cut from the sprite (a jittered grid, some cells
// split into triangles) that are thrown out with their own speed, spin and delay, fall under gravity, land and tumble
// a little, then fade. Each piece's motion is simulated once and played with the Web Animations API.
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const FRAGMENTS = (() => {
  const r = rng(20261118),
    cols = 4,
    rows = 5,
    xs = Array.from({ length: cols + 1 }, (_, i) => 10 + (80 * i) / cols),
    ys = Array.from({ length: rows + 1 }, (_, j) => 4 + (94 * j) / rows),
    grid = ys.map((y, j) => xs.map((x, i) => [x + (i > 0 && i < cols ? (r() - 0.5) * 14 : 0), y + (j > 0 && j < rows ? (r() - 0.5) * 14 : 0)]));
  const out = [];
  const add = (poly) => {
    const cx = poly.reduce((n, q) => n + q[0], 0) / poly.length,
      cy = poly.reduce((n, q) => n + q[1], 0) / poly.length,
      ang = Math.atan2(cy - 52, cx - 50) + (r() - 0.5) * 1.1,
      speed = 110 + r() * 270;
    out.push({
      clip: `polygon(${poly.map((q) => `${q[0].toFixed(1)}% ${q[1].toFixed(1)}%`).join(", ")})`,
      cx, cy,
      vx: Math.cos(ang) * speed * 1.05,
      vy: Math.sin(ang) * speed * 0.8 - 150 - r() * 150,
      w: (r() < 0.5 ? -1 : 1) * (2 + r() * 8),
      ground: 66 + r() * 22,
      delay: r() * 0.12,
    });
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (r() < 0.45) {
        add(r() < 0.5 ? [a, b, c] : [a, b, d]);
        add(r() < 0.5 ? [a, c, d] : [b, c, d]);
      } else add([a, b, c, d]);
    }
  return out;
})();
// Plays a piece's flight: thrown out, falling, bouncing off the ground and settling, then fading.
const fragmentKeyframes = (f, total = 2.6) => {
  const dt = 1 / 30, g = 1300, steps = Math.round(total / dt);
  let x = 0, y = 0, vx = f.vx, vy = f.vy, rot = 0, w = f.w, bounces = 0;
  const frames = [];
  for (let n = 0; n <= steps; n++) {
    const t = n / steps;
    frames.push({ offset: t, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(3)}rad)`, opacity: t < 0.82 ? 1 : Math.max(0, 1 - (t - 0.82) / 0.18) });
    vy += g * dt;
    vx *= 1 - 0.5 * dt;
    x += vx * dt;
    y += vy * dt;
    rot += w * dt;
    if (y > f.ground && vy > 0) {
      y = f.ground;
      if (bounces < 2) {
        vy *= -0.34;
        vx *= 0.55;
        w *= 0.5;
        bounces++;
      } else {
        vy = 0; vx = 0; w = 0;
      }
    }
  }
  return frames;
};
// Sparkles that drift up around the Pokémon once it has appeared (rarer eggs only).
// A shiny's burst of stars: [angle, distance, size, delay]; they fly out from the Pokémon, then twinkle around it.
const SHINY_STARS = Array.from({ length: 20 }, (_, i) => ({ a: i * 18 + (i % 2) * 7, r: 70 + ((i * 37) % 70), s: 12 + (i % 4) * 5, d: (i % 5) * 0.06, fx: ((i * 23) % 31) - 15, fy: ((i * 41) % 29) - 14, dur: 5 + ((i * 7) % 5) }));
const SPARKLES = Array.from({ length: 12 }, (_, i) => ({ x: ((i * 47) % 200) - 100, y: ((i * 29) % 90) - 20, d: (i % 6) * 0.22, s: 7 + (i % 3) * 4 }));
const moveByName = (name) => Object.values(catalog.moves).find((m) => m.name === name);
export function HatchPopup({ event, onClose }) {
  const tier = event.tier || "common";
  const tb = HATCH_TIMING[tier] || HATCH_TIMING.common;
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [done, setDone] = useState(reduce);
  const [burst, setBurst] = useState(reduce);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    if (reduce) return;
    const timers = [
      setTimeout(() => setBurst(true), tb * 1000),
      setTimeout(() => setDone(true), (tb + 1.5) * 1000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);
  const stage = useRef(null);
  useEffect(() => {
    if (reduce || !stage.current?.animate) return;
    const anims = [...stage.current.querySelectorAll(".hx-frag")].map((el, i) =>
      el.animate(fragmentKeyframes(FRAGMENTS[i]), { duration: 2600, delay: tb * 1000 + FRAGMENTS[i].delay * 1000, easing: "linear", fill: "forwards" }),
    );
    return () => anims.forEach((a) => a.cancel());
  }, []);
  const skip = () => {
    setSkipped(true);
    setBurst(true);
    setDone(true);
  };
  const fancy = tier === "rare" || tier === "legendary" || event.shiny;
  const gather = GATHER.slice(0, GATHER_COUNT[tier] || 0);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && done && onClose()}>
      <SwipePage back={done ? onClose : skip} className="panel modal hatch-popup hx" role="dialog" aria-modal="true" aria-labelledby="hatch-title">
        {burst && fancy && !reduce && <Celebrate kind="shiny" />}
        <div
          className="hx-stage"
          ref={stage}
          data-tier={tier}
          data-skip={skipped || reduce ? "true" : undefined}
          style={{ "--tb": `${tb}s`, "--hc": HATCH_COLORS[tier] || "#fff" }}
          onClick={() => !done && skip()}
        >
          <div className="hx-camera" aria-hidden="true">
            <span className="hx-bg" />
            {(tier === "rare" || tier === "legendary") && <span className="hx-rays" />}
            {(tier === "uncommon" || tier === "rare" || tier === "legendary") && <span className="hx-aura" />}
            {gather.map((g, i) => (
              <i key={i} className="hx-gather" style={{ "--a": `${g.a}deg`, "--r": `${g.r}px`, "--gd": `${g.d}`, width: g.s, height: g.s }} />
            ))}
            <span className="hx-shadow" />
            <span className="hx-egg">
              <span className="hx-frame f0"><EggArt tier={tier} size={104} level={0} /></span>
              <span className="hx-frame f1"><EggArt tier={tier} size={104} level={3} /></span>
              <span className="hx-frame f2"><EggArt tier={tier} size={104} level={4} /></span>
              <span className="hx-frame f3"><EggArt tier={tier} size={104} level={5} hatching /></span>
            </span>
            {FRAGMENTS.map((k, i) => (
              <span key={i} className="hx-frag" style={{ clipPath: k.clip, transformOrigin: `${k.cx}% ${k.cy}%` }}>
                <EggArt tier={tier} size={104} level={5} hatching />
              </span>
            ))}
            {SHARDS.map((k, i) => (
              <i key={i} className={`hx-shard${k.spot ? " spot" : ""}`} style={{ "--x": `${k.x}px`, "--up": `${k.up}px`, "--turn": `${k.turn}deg`, width: k.w, height: k.w * 0.7, animationDelay: `calc(var(--tb) + ${k.d}s)` }} />
            ))}
            <span className="hx-bloom" />
            <span className="hx-ring" />
            {fancy && <span className="hx-ring second" />}
            <span className="hx-mon" data-tier={tier} data-shiny={event.shiny ? "true" : undefined}>
              <Sprite species={event.species} shiny={event.shiny} size={112} />
            </span>
            {event.shiny && (
              <>
                <span className="hx-shiny-bloom" />
                <span className="hx-ring gold" />
                <span className="hx-ring gold second" />
                {burst && SHINY_STARS.map((k, i) => (
                  <i key={i} className="hx-star" style={{ "--a": `${k.a}deg`, "--r": `${k.r}px`, "--fx": `${k.fx}px`, "--fy": `${k.fy}px`, "--fd": `${k.dur}s`, width: k.s, height: k.s, animationDelay: `${0.3 + k.d}s` }} />
                ))}
              </>
            )}
            {fancy &&
              SPARKLES.map((k, i) => (
                <i key={i} className="hx-sparkle" style={{ "--x": `${k.x}px`, "--y": `${k.y}px`, width: k.s, height: k.s, animationDelay: `calc(var(--tb) + 0.9s + ${k.d}s)` }} />
              ))}
          </div>
        </div>
        <div className="hx-after" data-skip={skipped || reduce ? "true" : undefined} style={{ "--tb": `${tb}s`, "--chip": EGG_COLORS[tier]?.glow || "#fff" }}>
          <div className="hx-caption">
            <h2 id="hatch-title" className="hx-title">
              {speciesLabel(event.species)} hatched from the egg!
              {event.shiny && <Icon name="shiny" size={20} className="hx-title-shiny" />}
            </h2>
            <p className="hx-tags">
              <span className="hx-tag">{TIERS[tier]?.label || "Common"} egg</span>
            </p>
          </div>
          {event.eggMoves?.length > 0 && (
            <div className="hatch-moves hx-moves">
              <small>Born knowing</small>
              <ul className="move-pills">
                {event.eggMoves.map((name) => {
                  const m = moveByName(name);
                  return (
                    <li key={name} className={`move-pill${m ? ` type ${m.type.toLowerCase()}` : ""}`}>
                      <EggMoveMark />
                      {name}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {done ? (
            <button type="button" className="btn primary hx-continue" onClick={onClose} autoFocus>
              Continue
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={skip}>
              Skip
            </button>
          )}
        </div>
      </SwipePage>
    </div>
  );
}

export function SoldPopup({ sold, onClose }) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal egg-sell-popup" role="dialog" aria-modal="true" aria-labelledby="sold-title">
        <h2 id="sold-title">Egg sold</h2>
        <p>
          Professor Oak gave you <strong>{sold.points} research points</strong> for your {TIERS[sold.tier].label.toLowerCase()} egg.
        </p>
        <p className="muted">You now have {sold.total} research points.</p>
        <button type="button" className="btn primary" onClick={onClose} autoFocus>
          Done
        </button>
      </div>
    </div>
  );
}
