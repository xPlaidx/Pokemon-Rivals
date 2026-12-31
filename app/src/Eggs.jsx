import { gameDay } from "../shared/reset-clock.js";
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { Sprite, Icon } from "./art";
import GenderIcon from "./GenderIcon";
import { InfoButton, TipPopup, useTip } from "./Tips";
import { SwipePage } from "./ui";
import { refreshedMotionReduced, subscribeToRefreshedMotion } from "./refreshed-motion";
import { cue, playEggKnock, playEggCrack, playHatchBurst } from "./polish";
import { hapticPattern } from "./polish";
import { DAYCARE_EGG_CAPACITY, daycareEggs, daycareTrainingOffers, isDaycareTraining, pairInfo, TIERS, eggLabel, SELL_VALUE, eggStatus, incubatorSlots, eggSpeed, eggSpeedFor, shinySlotIndex, incubatorGrade, INCUBATOR_GRADES, eggLuck, SHINY_INCUBATOR_CHANCE } from "../shared/eggs.js";
import { catalog, speciesLabel } from "../shared/game-data.js";
import HeldItemSheet, { HeldItemLine } from "./HeldItemSheet";
import { ITEMS } from "../shared/items.js";
import { EggMoveMark } from "./MoveManager";
import { stepsAvailable, stepsEnabled } from "./steps";
import { DAILY_STEP_CAP } from "../shared/egg-steps.js";
import { useConfirmedReceipt } from "./ConfirmedFeedback";
import RarityPill from "./RarityPill";
import "./eggs-incubator.css";

// Each rarity has its own colour, body and spots.
const visualTier = egg => egg.special ? "special" : egg.tier;
export const EGG_COLORS = {
  special: { body: "#212747", edge: "#ddb45e", spot: "#86d9ee", glow: "#edcb7c" },
  common: { body: "#f1ead2", edge: "#cdbf9a", spot: "#a9c98b", glow: "#cdbf9a" },
  uncommon: { body: "#a9d6ff", edge: "#5e9fe0", spot: "#3f7fcc", glow: "#6fb4ff" },
  rare: { body: "#d3b3ff", edge: "#9a6fe0", spot: "#7b4fc4", glow: "#b48cff" },
  legendary: { body: "#ffd96a", edge: "#e0a21f", spot: "#ff8a3d", glow: "#ffcf4a" },
};
// The Emerald cartridge egg, tinted by rarity (see .egg-art img in atlas.css).
// Cracks appear as it nears hatching.
const EGG_BASE = `${import.meta.env.BASE_URL}emerald/eggs/`;
const SPECIAL_EGG_BASE = `${import.meta.env.BASE_URL}art/special-eggs/`;
export function EggArt({ tier = "common", size = 72, hatching = false, level = 0 }) {
  const base = hatching ? "tall-egg-crack-3" : level >= 4 ? "tall-egg-crack-2" : level >= 3 ? "tall-egg-crack-1" : "tall-egg";
  // Ordinary eggs retain their cartridge shell. Special Eggs use custom artwork.
  const frame = ["uncommon", "rare", "legendary"].includes(tier) ? `${base}-${tier}` : base;
  const src = tier === "special" ? `${SPECIAL_EGG_BASE}${base}.png` : `${EGG_BASE}${frame}.png`;
  return (
    <span
      className={`egg-art${hatching ? " hatching" : ""}`}
      data-level={level}
      data-tier={tier}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img src={src} alt="" draggable="false" />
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
        <span className="incubator-egg" data-tier={visualTier(egg)}>
          <EggArt tier={visualTier(egg)} size={Math.round(size * 0.46)} level={level} />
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
  // The badge is for eggs still waiting (not yet in an incubator); eggs that are incubating show in the incubators.
  const waiting = (p?.eggs?.list || []).filter((e) => e.since == null),
    top = waiting.find(e => e.special) || waiting[0] || null;
  return (
    <button
      type="button"
      className="egg-badge"
      data-empty={!top}
      data-level={0}
      aria-label={top ? `Eggs waiting: ${waiting.length}` : "Eggs"}
      onClick={onOpen}
    >
      <EggArt tier={top ? visualTier(top) : "common"} size={22} level={0} />
      {waiting.length > 0 && <span className="egg-badge-count">{waiting.length}</span>}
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
// A bred egg shows the Pokémon it came from, so you know what family will hatch. Other eggs stay a surprise.
// (Eggs collected before this was recorded show the species inside.)
export function EggParent({ egg, size = 34 }) {
  if (egg?.source !== "breeding") return null;
  const species = egg.parent || egg.species;
  return (
    <span className="egg-parent" role="img" aria-label={`From ${species}`} title={`From ${species}`}>
      <Sprite species={species} size={size} />
    </span>
  );
}
// A waiting egg: a square card. Tapping it opens a popup with Incubate and Sell.
function WaitingCard({ egg, busy, onOpen, drag, dragging, over, isNew }) {
  const now = useNow();
  const pct = Math.round(eggStatus(egg, now).progress * 100);
  return (
    <button
      type="button"
      className="egg-square"
      data-tier={visualTier(egg)}
      data-egg-id={egg.id}
      data-drop={`card:${egg.id}`}
      data-over={over}
      data-dragging={dragging}
      disabled={busy}
      onClick={() => onOpen(egg)}
      aria-label={`${eggLabel(egg)} egg, ${pct}% hatched${isNew ? ", new" : ""}`}
    >
      <span className="egg-drag-handle" data-gesture-lock="true" aria-hidden="true" onPointerDown={(event) => { event.stopPropagation(); drag(event); }}>⠿</span>
      {isNew && <span className="egg-new-tag">New</span>}
      <EggArt tier={visualTier(egg)} size={40} />
      <EggParent egg={egg} />
      <span className="egg-square-info">
        <RarityPill tier={visualTier(egg)} />
        <small>{pct}% hatched</small>
        <span className="egg-square-bar">
          <i style={{ width: `${pct}%` }} />
        </span>
      </span>
    </button>
  );
}
const FRONTIER_HATCH_RULE = "Each completed Battle Tower, Factory, or Hall battle adds the same progress as one wild catch, win or lose. Leaving early does not count.";
const EGG_INTRO_KEY = "rivals.eggsIntroSeen";
export function EggRules() {
  return (
    <ul className="egg-rules-list">
      <li>An egg hatches with real time in an incubator, even with the game closed.</li>
      <li>Wild catches and defeats speed up eggs in incubators, including on idle expeditions.</li>
      <li>{FRONTIER_HATCH_RULE}</li>
      <li>Rarer eggs take longer to hatch.</li>
      <li>Rarer eggs hatch Pokémon with more egg moves, better IV chances and a bigger shiny chance. Day Care parents pass down IVs and any egg move they have equipped.</li>
      <li>Eggs do not need to be in your team.</li>
      <li>Legendary reward eggs can include legendary Pokémon you have already caught, once their region is open. Breeding and expedition eggs cannot contain them.</li>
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
// The Day Care button for the Eggs page header counts eggs waiting to be collected.
// A small counter in the Eggs header: the steps walked today that count toward hatching (shown when Walk to hatch is on).
export function StepsChip({ player: p }) {
  if (!stepsAvailable() || !stepsEnabled()) return null;
  const steps = p.eggs?.steps || {};
  const today = steps.day === gameDay() ? steps.today || 0 : 0;
  return (
    <span className="steps-chip" role="status" aria-label={`${today.toLocaleString()} steps today count toward hatching, up to ${DAILY_STEP_CAP.toLocaleString()}`} title={`Up to ${DAILY_STEP_CAP.toLocaleString()} steps a day count toward hatching`}>
      <Icon name="steps" size={14} />
      {today.toLocaleString()}
    </span>
  );
}
export function DayCareButton({ player: p, onOpen }) {
  const pairs = p.daycare?.pairs || [];
  const eggs = pairs.reduce((total, pair) => total + daycareEggs(pair).length, 0);
  const training = pairs.reduce((total, pair) => total + Number(isDaycareTraining(p, pair) && daycareTrainingOffers(p, pair).length > 0), 0);
  const ready = eggs + training;
  const status = [eggs ? `${eggs} egg${eggs === 1 ? "" : "s"} ready` : "", training ? `${training} training review${training === 1 ? "" : "s"} ready` : ""].filter(Boolean).join(", ");
  return (
    <button type="button" className="daycare-chip" onClick={onOpen} aria-label={status ? `Day Care, ${status}` : "Day Care"}>
      <img src={`${import.meta.env.BASE_URL}emerald/daycare-lady.png`} alt="" draggable="false" />
      <span>Day Care</span>
      {ready > 0 && <span className="egg-badge-count daycare-chip-count" aria-hidden="true">{ready}</span>}
    </button>
  );
}

const daycareName = mon => mon.nickname || speciesLabel(mon.species);
const trainingKey = ({ id, donor, move }) => JSON.stringify([id, donor, move]);

function DayCareTrainingReview({ player, offers, busy, onClose, onSave }) {
  const dialog = useRef(null);
  const heading = useId();
  const [choices, setChoices] = useState({});
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  const groups = [...new Set(offers.map(offer => offer.id))];
  const mon = id => player.party.find(c => c.id === id);
  const submit = async () => {
    setError("");
    const result = await onSave(offers.map(offer => ({ ...offer, equip: choices[trainingKey(offer)] || null })));
    if (result?.ok) onClose();
    else setError(result?.error || "The review couldn't be saved. Try again.");
  };
  return createPortal(
    <dialog ref={dialog} className="panel modal daycare-training-review" aria-labelledby={heading} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
      <header className="daycare-training-heading">
        <h2 id={heading}>Review training</h2>
        <button type="button" className="icon-button" aria-label="Close training review" disabled={busy} onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="daycare-training-scroll">
        <p className="muted">Equip a move now or save it for later. Either way, it’ll be available in Moves → Tutor.</p>
        {groups.map(id => {
          const c = mon(id);
          const activeMoves = ownedMoves(c);
          const rows = offers.filter(offer => offer.id === id);
          return <section key={id} aria-label={daycareName(c)}>
            <h3><Sprite species={c.species} form={c.form} shiny={c.shiny} size={34} />{daycareName(c)}</h3>
            {rows.map(offer => {
              const key = trainingKey(offer);
              const reserved = rows.filter(other => other !== offer).map(other => choices[trainingKey(other)]);
              const openSlots = 4 - activeMoves.length - reserved.filter(value => value === "add").length;
              return <label className="daycare-training-move" key={key}>
                <span><strong>{catalog.moves[offer.move].name}</strong><small>From {daycareName(mon(offer.donor))}</small></span>
                <select aria-label={`${daycareName(c)}: ${catalog.moves[offer.move].name}`} value={choices[key] || ""} disabled={busy}
                  onChange={event => { const value = event.target.value; setChoices(previous => ({ ...previous, [key]: value })); }}>
                  <option value="">Save for later</option>
                  {openSlots > 0 && <option value="add">Equip in open slot</option>}
                  {activeMoves.map(move => <option value={move} key={move} disabled={reserved.includes(move)}>Replace {catalog.moves[move]?.name || move}</option>)}
                </select>
              </label>;
            })}
          </section>;
        })}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer><button type="button" className="btn primary" disabled={busy || !offers.length} onClick={submit}>Save training</button></footer>
    </dialog>, document.body,
  );
}

export function DayCare({ player: p, onResearch, busy, onPick, onWithdraw, onCollect, onEquip, onMode, onReview, renderHeader, noticeFocus = null }) {
  const [itemFor, setItemFor] = useState(null);
  const [reviewPair, setReviewPair] = useState(null);
  const [receipt, confirm, clearReceipt] = useConfirmedReceipt(0);
  const modeGroup = useId();
  const pairs = p.daycare?.pairs || [];
  const noticeCards = useRef(new Map());
  const handledNotice = useRef(null);
  const noticePair = noticeFocus?.pair ?? pairs.findIndex(pair => daycareEggs(pair).length > 0);
  useEffect(() => {
    const card = noticeCards.current.get(noticePair);
    if (!noticeFocus || noticeFocus.loading || handledNotice.current === noticeFocus || !card || busy) return;
    handledNotice.current = noticeFocus;
    // Bring the owning pair into view. Never activate Collect for the player.
    const target = card.querySelector("[data-daycare-collect]") || card;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center", behavior: "instant" });
  }, [noticeFocus, noticePair, pairs, busy]);
  const focusedPair = reviewPair == null ? null : pairs[reviewPair];
  const reviewOffers = focusedPair && isDaycareTraining(p, focusedPair) ? daycareTrainingOffers(p, focusedPair) : [];
  const dayTip = useTip("daycare", { ready: pairs.length > 0 && !noticeFocus });
  const mon = id => p.party.find(c => c.id === id);
  async function saveTraining(choices) {
    const result = await onReview(reviewPair, choices);
    if (result?.ok) confirm({ pair: reviewPair, a: focusedPair.a, b: focusedPair.b, choices });
    return result;
  }
  // The server validates and applies these choices together. Don't carry a
  // receipt to a different pair or infer a transfer from a new offer alone.
  const didSave = (pair, i) => receipt?.pair === i && pair.a === receipt.a && pair.b === receipt.b;
  const dayPopup = (
    <TipPopup tip={dayTip} title="How the Day Care works" points={[
      "Either slot takes any Pokémon. Tap a Pokémon to replace it, or the × to take it back. Pokémon still gain experience while you’re away (up to 10 levels per stay).",
      "Breeding: a male and female of the same species, or a compatible Pokémon with Ditto, can make eggs. Everstone and Destiny Knot still affect inheritance. A Pikachu or Raichu holding a Light Ball can pass Volt Tackle to its Pichu egg.",
      "Move training: the donor only needs the move equipped, even if it learned the move by leveling up. It has to be eligible as an egg move for the recipient. No empty slot is needed: save it for later in Moves → Tutor or equip it now. Training pauses new eggs.",
      `Up to ${DAYCARE_EGG_CAPACITY} eggs can wait per pair. You can still collect existing eggs after switching to move training.`,
    ]} />
  );
  const slot = (index, id, side) => {
    const c = id && mon(id);
    const role = side === "a" ? "Slot 1" : "Slot 2";
    return c ? (
      <div className="daycare-slot" data-filled="true"
        data-received={didSave(pairs[index], index) && receipt.choices.some(choice => choice.id === id) || undefined}>
        <button type="button" className="daycare-slot-pokemon" data-daycare-slot-target={`${index}-${side}`} disabled={busy}
          aria-label={`Replace ${daycareName(c)} in ${role}`} onClick={() => onPick(index, side, c.id)}>
          <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={48} />
          <strong>{daycareName(c)} <GenderIcon gender={c.gender} /></strong>
          <small>Lv. {c.level} <Icon name="chevron" size={13} /></small>
        </button>
        <button type="button" className="daycare-withdraw" disabled={busy}
          aria-label={`Remove ${daycareName(c)} from Day Care (${role})`}
          onClick={async () => {
            const result = await onWithdraw(c.id);
            if (result?.ok) requestAnimationFrame(() => {
              noticeCards.current.get(index)?.querySelector(`[data-filled="false"][data-daycare-slot-target="${index}-${side}"]`)?.focus({ preventScroll: true });
            });
          }}>
          <span className="daycare-withdraw-icon"><Icon name="close" size={14} /></span>
        </button>
        <button type="button" className="daycare-item" disabled={busy} aria-label={`${daycareName(c)} holds ${c.heldItem ? ITEMS[c.heldItem]?.name || c.heldItem : "no item"}. Change held item`} onClick={() => setItemFor(c.id)}>
          <HeldItemLine item={c.heldItem} />
        </button>
      </div>
    ) : (
      <button type="button" className="daycare-slot" data-filled="false" data-daycare-slot-target={`${index}-${side}`} disabled={busy} aria-label={`${role}: Add Pokémon`} onClick={() => onPick(index, side)}>
        <span className="daycare-plus">+</span>
        <small>Add Pokémon</small>
      </button>
    );
  };
  return (
    <>
      {renderHeader?.(<InfoButton onClick={dayTip.show} label="How the Day Care works" />)}
      {dayPopup}
      {reviewOffers.length > 0 && <DayCareTrainingReview key={JSON.stringify(reviewOffers)} player={p} offers={reviewOffers} busy={busy} onClose={() => setReviewPair(null)} onSave={saveTraining} />}
      {itemFor && mon(itemFor) && <HeldItemSheet player={p} mon={mon(itemFor)} busy={busy} onEquip={onEquip} onClose={() => setItemFor(null)} />}
      {!pairs.length && <section className="panel daycare-unlock">
        <img width="76" height="76" src={import.meta.env.BASE_URL + "emerald/professor-oak.png"} alt="" />
        <strong>Unlock Day Care</strong>
        <p>Fund Professor Oak’s Day Care project to train Pokémon and find eggs here.</p>
        <button type="button" className="btn primary" onClick={onResearch}>View Day Care research <span aria-hidden="true">›</span></button>
      </section>}
      {noticeFocus?.pair != null && !noticeFocus.loading && !daycareEggs(pairs[noticeFocus.pair]).length &&
        <p className="muted small" role="status">There’s no egg waiting from that notification.</p>}
      {pairs.map((pair, i) => {
        const waiting = daycareEggs(pair);
        const { x, y, species } = pairInfo(p, pair);
        const complete = x && y;
        const training = complete && isDaycareTraining(p, pair);
        const offers = complete ? daycareTrainingOffers(p, pair) : [];
        const saved = didSave(pair, i) && complete ? receipt.choices : null;
        const single = saved?.length === 1 ? saved[0] : null;
        return (
          <article className="panel daycare-pair" key={i} ref={node => { if (node) noticeCards.current.set(i, node); else noticeCards.current.delete(i); }} tabIndex={-1}>
            <div className={single ? "daycare-slots receipt-anchor" : "daycare-slots"}>
              {slot(i, pair.a, "a")}{slot(i, pair.b, "b")}
              {single && <span key={receipt.key} className="daycare-transfer-token" aria-hidden="true" data-to={single.id === pair.a ? "a" : "b"}>
                {catalog.moves[single.move].name}
              </span>}
            </div>
            {complete && <>
              <div className="daycare-compatibility">
                <small><strong>Eggs:</strong> {species ? `Compatible${training ? " · paused" : ""}` : "Not compatible"}</small>
                {!offers.length && <small><strong>Move training:</strong> No new egg moves to share</small>}
              </div>
              {species && <div className="daycare-modes" role="radiogroup" aria-label={`Day Care activity for pair ${i + 1}`}>
                {[["breed", "Breed eggs"], ["training", "Train moves"]].map(([mode, label]) => (
                  <label key={mode} className="daycare-mode">
                    <input type="radio" name={`${modeGroup}-${i}`} value={mode} checked={(mode === "training") === training}
                      disabled={busy} onChange={() => onMode(i, mode)} />
                    <span className="daycare-mode-segment">
                      <Icon name="check" size={16} className="daycare-mode-check" />
                      {label}
                    </span>
                  </label>
                ))}
              </div>}
            </>}
            {offers.length > 0 && <section className="daycare-transfer-preview" aria-label="Moves this pair can pass">
              <strong>Moves this pair can pass</strong>
              <ul role="list">{[[x, y], [y, x]].map(([recipient, donor]) => {
                const moves = offers.filter(offer => offer.id === recipient.id);
                if (!moves.length) return null;
                const label = mon => daycareName(x) === daycareName(y)
                  ? `${daycareName(mon)} (Slot ${mon.id === x.id ? 1 : 2})` : daycareName(mon);
                return <li key={recipient.id}>
                  <small><b>{label(donor)}</b> → <b>{label(recipient)}</b></small>
                  <span>{moves.map(offer => catalog.moves[offer.move].name).join(", ")}</span>
                </li>;
              })}</ul>
              {!training && <small>Switch to Train moves to pass these.</small>}
            </section>}
            {training && offers.length > 0 && <button type="button" className="btn primary daycare-egg" disabled={busy} onClick={() => { clearReceipt(); setReviewPair(i); }}>Review training</button>}
            {saved && <div className="daycare-saved" role="status" key={receipt.key}>
              <Icon name="check" size={22} />
              <div>
                <strong>{single ? `${catalog.moves[single.move].name} ${single.equip ? "equipped" : "saved"} for ${daycareName(mon(single.id))}` : `${saved.length} egg moves saved`}</strong>
                <small className="muted">Available in Moves → Tutor</small>
              </div>
            </div>}
            {waiting.length > 0 && (
              <button type="button" className={`btn ${training ? "secondary" : "primary"} daycare-egg`} data-daycare-collect disabled={busy} onClick={() => onCollect(i)}>
                <EggArt tier={waiting[0].tier} size={26} />
                <span>Collect {waiting.length === 1 ? "egg" : `${waiting.length} eggs`}</span>
              </button>
            )}
          </article>
        );
      })}
    </>
  );
}
// A bottom-sheet style popup. It closes with its buttons or a tap outside it, never by swiping (see docs/POPUPS-AUDIT.md).
export function SwipeSheet({ onClose, className, children, ...props }) {
  return (
    <div className={className} {...props}>
      {children}
    </div>
  );
}
// Filter and sort for the waiting eggs. Only data the egg already shows is used: its rarity, and the Pokémon it
// came from (bred eggs only; every other egg is a surprise and stays one).
const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, legendary: 3, special: 4 };
const eggParentSpecies = egg => (egg?.source === "breeding" ? egg.parent || egg.species || null : null);
export const EGG_SORTS = [
  ["order", "My order"],
  ["rarest", "Rarest first"],
  ["common", "Most common first"],
  ["hatch", "Closest to hatching"],
  ["pokemon", "Pokémon A to Z"],
];
export function filterWaitingEggs(eggs, { rarity = "all", sort = "order" } = {}, now = Date.now()) {
  const out = eggs.filter(e => rarity === "all" || visualTier(e) === rarity);
  const rank = e => RARITY_RANK[visualTier(e)] ?? 0;
  const byIndex = new Map(eggs.map((e, i) => [e.id, i]));
  const cmp = {
    rarest: (a, b) => rank(b) - rank(a),
    common: (a, b) => rank(a) - rank(b),
    hatch: (a, b) => eggStatus(b, now).progress - eggStatus(a, now).progress,
    pokemon: (a, b) => (eggParentSpecies(a) ? 0 : 1) - (eggParentSpecies(b) ? 0 : 1) || String(eggParentSpecies(a) || "").localeCompare(String(eggParentSpecies(b) || "")),
  }[sort];
  return cmp ? [...out].sort((a, b) => cmp(a, b) || byIndex.get(a.id) - byIndex.get(b.id)) : out;
}
function validFilter(waiting, f) {
  return { sort: f.sort, rarity: f.rarity === "all" || waiting.some(e => visualTier(e) === f.rarity) ? f.rarity : "all" };
}
// Small glyph buttons for the heading row (Sort and Rarity). Each opens a short list of choices.
const GLYPHS = {
  sort: <path d="M7 4v16M7 20l-3.5-3.5M7 20l3.5-3.5M17 20V4M17 4l-3.5 3.5M17 4l3.5 3.5" />,
  rarity: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z" />,
};
function EggFilterGlyph({ kind, label, active, onClick }) {
  return (
    <button type="button" className="icon-button egg-filter-glyph" data-active={active} aria-label={label} aria-haspopup="dialog" onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill={kind === "rarity" && active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPHS[kind]}</svg>
    </button>
  );
}
export function EggsPanel({ player: p, header, busy, onIncubate, onRemove, onSell, onReorder, onSwap }) {
  const now = useNow(15000);
  const seenKey = `rivals.eggsSeen.v1:${p?.guest ? "guest" : "account"}:${p?.trainerId || p?.name || "trainer"}`;
  const readSeenEggs = () => { try { const ids = JSON.parse(localStorage.getItem(seenKey) || "[]"); return Array.isArray(ids) ? ids : []; } catch { return []; } };
  const [seenEggs, setSeenEggs] = useState(readSeenEggs);
  useEffect(() => { setSeenEggs(readSeenEggs()); }, [seenKey]);
  // Keep New visible throughout the visit; acknowledge only eggs actually seen
  // when the player leaves this page, including eggs that arrive during the visit.
  useEffect(() => {
    const viewed = new Set();
    const observe = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && document.visibilityState !== "hidden") viewed.add(entry.target.dataset.eggId);
    }, { threshold: [0, 0.5] });
    const sync = () => document.querySelectorAll("[data-egg-id]").forEach(node => observe.observe(node));
    sync();
    const mutations = new MutationObserver(sync);
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      mutations.disconnect(); observe.disconnect();
      try {
        const old = JSON.parse(localStorage.getItem(seenKey) || "[]");
        localStorage.setItem(seenKey, JSON.stringify([...new Set([...(Array.isArray(old) ? old : []), ...viewed].filter(Boolean))]));
      } catch {}
    };
  }, [seenKey]);
  const [confirming, setConfirming] = useState(null);
  const [sel, setSel] = useState(null);
  const [swapping, setSwapping] = useState(false);
  const [incoming, setIncoming] = useState(null);
  const [picked, setPicked] = useState(null);
  const [eggFilter, setEggFilter] = useState({ rarity: "all", sort: "order" });
  const [filterMenu, setFilterMenu] = useState(null); // "sort" | "rarity" | null
  const incubatorTip = useTip("incubator-info", { ready: false });
  const list = p.eggs?.list || [],
    slots = incubatorSlots(p),
    inside = list.filter((e) => e.since != null).sort((a,b) => a.slot - b.slot),
    waiting = list.filter((e) => e.since == null),
    // Each incubator has its own egg (an egg's slot), so an empty first incubator stays empty.
    shown = waiting.length < 2 ? waiting : filterWaitingEggs(waiting, validFilter(waiting, eggFilter), now),
    bySlot = Array.from({ length: slots }, (_, i) => inside.find((e) => e.slot === i) || null),
    sp = eggSpeed(p),
    grade = incubatorGrade(p);
  // Drag and drop: press an egg and drag it onto another waiting egg
  // (reorder) or onto an incubator (put it in, or swap with the egg there). An
  // egg in an incubator can be dragged onto a waiting egg to swap them.
  const [drag, setDrag] = useState(null);
  const suppress = useRef(false);
  const dragCleanup = useRef(null);
  useEffect(() => () => dragCleanup.current?.(), []);
  const dropOn = (src, over) => {
    if (!over) return;
    const [target, id] = over.split(":");
    if (src.kind === "w") {
      if (target === "card" && id !== src.egg.id) {
        if (eggFilter.sort !== "order") return; // reordering only makes sense in your own order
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
    if (busy || dragCleanup.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const st = { kind, egg, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, active: false, pid: e.pointerId, frame: 0, tick: null };
    const at = (x, y) => document.elementFromPoint(x, y)?.closest("[data-drop]")?.getAttribute("data-drop") || null;
    const updateTarget = () => {
      const over = at(st.x, st.y);
      setDrag((d) => d && (d.x !== st.x || d.y !== st.y || d.over !== over ? { ...d, x: st.x, y: st.y, over } : d));
    };
    const queueScroll = () => {
      if (!st.frame && st.active) st.frame = requestAnimationFrame(edgeScroll);
    };
    // Scroll while the grip is near the edge, even if the finger stops moving.
    // Keep a waiting egg steady once it reaches an incubator.
    function edgeScroll(now) {
      st.frame = 0;
      if (!st.active) return;
      if (st.kind === "w" && at(st.x, st.y)?.startsWith("slot:")) {
        st.tick = null;
        return;
      }
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop || 0;
      const height = viewport?.height || window.innerHeight;
      const zone = Math.min(110, height * 0.22);
      const edge = Math.max(-1, Math.min(1, (st.y - (top + height - zone)) / zone));
      const rise = Math.max(-1, Math.min(1, (st.y - (top + zone)) / zone));
      const pressure = rise < 0 ? rise : Math.max(0, edge);
      const frameMs = st.tick === null ? 16 : Math.min(32, now - st.tick);
      st.tick = now;
      if (!pressure) { st.tick = null; return; }
      const before = window.scrollY;
      const delta = Math.sign(pressure) * Math.max(1, Math.round(0.76 * pressure ** 2 * frameMs));
      window.scrollBy({ top: delta, behavior: "instant" });
      updateTarget();
      if (window.scrollY !== before) queueScroll();
      else st.tick = null;
    }
    const activate = () => {
      st.active = true;
      setDrag({ kind, egg, x: st.x, y: st.y, over: at(st.x, st.y) });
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
    const cleanup = () => {
      st.active = false;
      cancelAnimationFrame(st.frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.removeEventListener("touchmove", block, true);
      dragCleanup.current = null;
    };
    const end = () => {
      cleanup();
      setDrag(null);
    };
    function move(ev) {
      if (ev.pointerId !== st.pid) return;
      st.x = ev.clientX;
      st.y = ev.clientY;
      if (!st.active) {
        if (Math.hypot(st.x - st.sx, st.y - st.sy) < 8) return;
        activate();
      }
      updateTarget();
      queueScroll();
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
    dragCleanup.current = cleanup;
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
      <div className="egg-incubator-dock">
        {header}
        <div className="egg-incubator-tray">
          <div className="incubators-heading">
            <h2>Incubators ({inside.length}/{slots})</h2>
            <InfoButton onClick={incubatorTip.show} label="Incubator info" />
          </div>
          <div className="incubator-row">
            {Array.from({ length: slots }, (_, i) => {
              const egg = bySlot[i];
              return (
                <button
                  type="button"
                  className="incubator-slot"
                  key={egg?.id || `free-${i}`}
                  data-filled={!!egg}
                  data-egg-id={egg?.id}
                  aria-pressed={sel === i}
                  aria-label={`Incubator ${i + 1}: ${egg ? `${eggLabel(egg)} egg${!seenEggs.includes(egg.id) ? ", new" : ""}` : "empty"}`}
                  data-drop={`slot:${i}`}
                  data-over={drag?.over === `slot:${i}`}
                  data-dragging={drag?.kind === "i" && drag.egg.id === egg?.id}
                  onClick={() => {
                    if (suppress.current) return;
                    setSel(sel === i ? null : i);
                    setSwapping(false);
                  }}
                >
                  {egg && <span className="egg-drag-handle" data-gesture-lock="true" aria-hidden="true" onPointerDown={(event) => { event.stopPropagation(); startDrag(event, "i", egg); }}>⠿</span>}
                  {egg && !seenEggs.includes(egg.id) && <span className="egg-new-tag">New</span>}
                  <IncubatorArt key={egg?.id || 'none'} egg={egg} shiny={i === shinySlotIndex(p)} size={92} level={egg ? eggLevel(eggStatus(egg, now, eggSpeedFor(p, egg))) : 0} progress={egg ? eggStatus(egg, now, eggSpeedFor(p, egg)).progress : 0} grade={grade} />
                  {egg ? <RarityPill tier={visualTier(egg)} /> : <small>{i === shinySlotIndex(p) ? "Shiny" : "Empty"}</small>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <TipPopup
        tip={incubatorTip}
        title={`${INCUBATOR_GRADES[grade].name} Incubators`}
        points={[
          FRONTIER_HATCH_RULE,
          ...(grade === 0
            ? ["Your eggs hatch at the normal rate. Oak’s Lab can upgrade your incubators."]
            : [
                grade === 1 ? "Lava-armoured shells keep every egg snug." : "Flame Body keeps every egg burning warm.",
                `Eggs hatch ${sp >= 2 ? "twice as fast" : `${Math.round((sp - 1) * 100)}% faster`}.`,
              ]),
          ...(shinySlotIndex(p) >= 0
            ? [`Shiny Incubator: If the normal shiny roll misses, the egg gets a separate ${SHINY_INCUBATOR_CHANCE * 100}% chance to be shiny. Eggs in this slot take twice as long to hatch.`]
            : []),
        ]}
      />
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
          <p className="muted egg-rules-where">Read it again in Settings → Tips & guides.</p>
        </div>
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
                        <EggArt tier={visualTier(w)} size={40} />
                        <span>
                          <RarityPill tier={visualTier(w)} />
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
                        <EggArt tier={visualTier(egg)} size={44} level={eggLevel(st)} />
                        <div className="egg-info">
                          <RarityPill tier={visualTier(egg)} />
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
      {(() => {
        const canFilter = waiting.length >= 2;
        const tiers = [...new Set(waiting.map(visualTier))].sort((a, b) => (RARITY_RANK[a] ?? 0) - (RARITY_RANK[b] ?? 0));
        // A rarity that no longer exists (that egg was incubated or sold) counts as "all".
        const rarity = tiers.includes(eggFilter.rarity) ? eggFilter.rarity : "all";
        const label = t => (t === "special" ? "Special" : TIERS[t]?.label || t);
        const choose = patch => { setEggFilter({ rarity, sort: eggFilter.sort, ...patch }); setFilterMenu(null); };
        const options = filterMenu === "sort"
          ? [...EGG_SORTS.map(([v, l]) => [v, l])]
          : [["all", "All rarities"], ...tiers.map(t => [t, label(t)])];
        const current = filterMenu === "sort" ? eggFilter.sort : rarity;
        const closeMenu = () => setFilterMenu(null);
        const active = rarity !== "all" || eggFilter.sort !== "order";
        return (
          <>
            <div className="egg-waiting-head">
              <h2>Eggs waiting ({waiting.length})</h2>
              {canFilter && (
                <div className="egg-filter-glyphs" role="group" aria-label="Filter and sort waiting eggs">
                  <EggFilterGlyph kind="sort" label={`Sort: ${EGG_SORTS.find(([v]) => v === eggFilter.sort)?.[1]}`} active={eggFilter.sort !== "order"} onClick={() => setFilterMenu("sort")} />
                  <EggFilterGlyph kind="rarity" label={`Rarity: ${rarity === "all" ? "All rarities" : label(rarity)}`} active={rarity !== "all"} onClick={() => setFilterMenu("rarity")} />
                </div>
              )}
            </div>
            {canFilter && active && (
              <div className="egg-filter-status">
                <small role="status">Showing {shown.length} of {waiting.length}</small>
                <button type="button" className="btn secondary" onClick={() => setEggFilter({ rarity: "all", sort: "order" })}>Clear</button>
              </div>
            )}
            {canFilter && filterMenu && (
              <div className="modal-backdrop incubator-sheet-backdrop" onClick={e => e.target === e.currentTarget && closeMenu()}>
                <SwipeSheet className="panel modal incubator-sheet egg-filter-sheet" onClose={closeMenu} role="dialog" aria-modal="true" aria-label={filterMenu === "sort" ? "Sort waiting eggs" : "Filter by rarity"}>
                  <button type="button" className="icon-button egg-sheet-x" onClick={closeMenu} aria-label="Close"><Icon name="close" /></button>
                  <h3>{filterMenu === "sort" ? "Sort by" : "Rarity"}</h3>
                  <div className="egg-filter-options" role="radiogroup" aria-label={filterMenu === "sort" ? "Sort by" : "Rarity"}>
                    {options.map(([v, l]) => (
                      <button key={v} type="button" role="radio" aria-checked={current === v} className="btn secondary" onClick={() => choose(filterMenu === "sort" ? { sort: v } : { rarity: v })}>{l}</button>
                    ))}
                  </div>
                </SwipeSheet>
              </div>
            )}
          </>
        );
      })()}
      {waiting.length === 0 && list.length > 0 && <p className="muted egg-empty">No eggs waiting.</p>}
      {shown.length === 0 && waiting.length > 0 && (
        <p className="muted egg-empty" role="status">No waiting eggs match these filters.</p>
      )}
      <div className="egg-grid">
        {shown.map((e) => (
          <WaitingCard
            key={e.id}
            egg={e}
            busy={busy}
            isNew={!seenEggs.includes(e.id)}
            onOpen={(egg) => { if (!suppress.current) setPicked(egg); }}
            drag={(ev) => startDrag(ev, "w", e)}
            dragging={drag?.kind === "w" && drag.egg.id === e.id}
            over={drag?.over === `card:${e.id}` && !(drag.kind === "w" && drag.egg.id === e.id)}
          />
        ))}
      </div>
      {drag && (
        <div className="egg-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <EggArt tier={visualTier(drag.egg)} size={56} />
        </div>
      )}
      {picked && (() => {
        const egg = waiting.find((w) => w.id === picked.id);
        if (!egg) return null;
        const st = eggStatus(egg, now);
        const close = () => setPicked(null);
        return (
          <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
            <SwipeSheet className="panel modal incubator-sheet" onClose={close} role="dialog" aria-modal="true" aria-label={`${eggLabel(egg)} egg`}>
<button type="button" className="icon-button egg-sheet-x" onClick={close} aria-label="Close">
<Icon name="close" />
</button>
              <div className="incubator-detail-head">
                <span className="egg-with-parent">
                  <EggArt tier={visualTier(egg)} size={44} />
                  <EggParent egg={egg} />
                </span>
                <div className="egg-info">
                  <RarityPill tier={visualTier(egg)} />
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
                {!egg.special && <button
                  type="button"
                  className="btn danger egg-sell"
                  disabled={busy}
                  onClick={() => {
                    close();
                    setConfirming(egg);
                  }}
                >
                  Sell
                </button>}
              </div>
            </SwipeSheet>
          </div>
        );
      })()}
      {incoming && (
        <div className="modal-backdrop incubator-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setIncoming(null)}>
          <SwipeSheet className="panel modal incubator-sheet" onClose={() => setIncoming(null)} role="dialog" aria-modal="true" aria-label="Swap with which egg">
            <h3>Swap with which egg?</h3>
            <p className="muted">Your incubators are full. Choose the egg to take out for your {eggLabel(incoming).toLowerCase()} egg.</p>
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
                  <EggArt tier={visualTier(w)} size={36} />
                  <span>
                    <RarityPill tier={visualTier(w)} />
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
            <EggArt tier={visualTier(confirming)} size={56} />
            <h2 id="sell-title">Sell this {eggLabel(confirming).toLowerCase()} egg?</h2>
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
const HATCH_COLORS = { special: "#edcb7c", common: "#f1e6c0", uncommon: "#7ec8ff", rare: "#c58cff", legendary: "#ffd45e" };
// Light gathering into the egg: [angle, distance, delay as a share of the build-up, size].
const GATHER = Array.from({ length: 22 }, (_, i) => ({ a: (i * 137.5) % 360, r: 96 + ((i * 31) % 56), d: ((i * 17) % 60) / 100 + 0.18, s: 3 + (i % 3) }));
const GATHER_COUNT = { special: 16, common: 0, uncommon: 8, rare: 16, legendary: 22 };
// Shell shards thrown out when it breaks: [x, peak height, fall, turn, delay].
const SHARDS = Array.from({ length: 24 }, (_, i) => ({ x: ((i % 12) - 5.5) * 24 + (i < 12 ? -6 : 8), up: 60 + ((i * 37) % 90), turn: 200 + ((i * 53) % 320), w: 7 + (i % 4) * 3, d: (i % 5) * 0.025, spot: i % 3 === 0 }));
// Sparkles that drift up around the Pokémon once it has appeared (rarer eggs only).
// A shiny's burst of stars: [angle, distance, size, delay]; they fly out from the Pokémon, then twinkle around it.
const SHINY_STARS = Array.from({ length: 20 }, (_, i) => ({ a: i * 18 + (i % 2) * 7, r: 70 + ((i * 37) % 70), s: 12 + (i % 4) * 5, d: (i % 5) * 0.06, fx: ((i * 23) % 31) - 15, fy: ((i * 41) % 29) - 14, dur: 5 + ((i * 7) % 5) }));
const SPARKLES = Array.from({ length: 12 }, (_, i) => ({ x: ((i * 47) % 200) - 100, y: ((i * 29) % 90) - 20, d: (i % 6) * 0.22, s: 7 + (i % 3) * 4 }));
const moveByName = (name) => Object.values(catalog.moves).find((m) => m.name === name);
const reduceHatch = () => refreshedMotionReduced() || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

// A hatch restored on launch can mount behind the opening dialog. Keep the scene
// paused there, and warm each unique shell frame and the actual form/shiny art.
// Failure to decode an image cannot hold the egg or disable Skip.
function prepareHatch(stage, start) {
  let cancelled = false, frame = 0, timeout, onClose;
  const curtain = document.querySelector("dialog.opening-animation[open]");
  const loaded = new Set();
  const images = [...stage.querySelectorAll("img, .hx-mon image")].flatMap(node => {
    const src = node.getAttribute("src") || node.getAttribute("href");
    if (!src || loaded.has(src)) return [];
    loaded.add(src);
    // SVGImageElement.decode is not available on every iOS version.
    const img = node instanceof HTMLImageElement ? node : new Image();
    if (img !== node) img.src = src;
    return [img.decode?.()];
  });
  const visible = new Promise(resolve => {
    if (!curtain) resolve();
    else {
      onClose = resolve;
      curtain.addEventListener("close", onClose, { once: true });
    }
  });
  const decoded = Promise.race([
    Promise.allSettled(images),
    new Promise(resolve => { timeout = setTimeout(resolve, 650); }),
  ]);
  Promise.all([visible, decoded]).then(() => {
    // Give WebKit a paint to settle the new modal, including queued eggs.
    if (!cancelled) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(start); });
  });
  return () => {
    cancelled = true;
    if (onClose) curtain.removeEventListener("close", onClose);
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
  };
}

export function HatchPopup({ event, onClose, busy = false, error = "" }) {
  const tier = event.special ? "special" : event.tier || "common";
  const tb = HATCH_TIMING[event.tier] || HATCH_TIMING.common;
  const fancy = event.special || tier === "rare" || tier === "legendary" || event.shiny;
  const [skipped, setSkipped] = useState(reduceHatch);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(skipped);
  const stage = useRef(null);
  useEffect(() => {
    if (skipped) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => { if (reduceHatch()) skip(); };
    const unsubscribe = subscribeToRefreshedMotion(stop);
    motion.addEventListener("change", stop);
    const cancel = prepareHatch(stage.current, () => setReady(true));
    return () => {
      cancel();
      unsubscribe();
      motion.removeEventListener("change", stop);
    };
  }, [skipped]);
  // Sound and haptics follow the egg's real movement: it only makes noise when it rocks (a knock at each end of
  // every swing, louder as the swings grow), when a crack opens, and when the shell breaks. The times come from the
  // same keyframes the wobble animation uses, so they line up with what you see.
  const timers = useRef([]);
  useEffect(() => {
    if (!ready || skipped) return;
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    const t = tb * 1000,
      start = 700, // the egg has settled; the wobble begins
      span = t - start,
      when = (fraction) => start + fraction * span;
    // [share of the wobble, how hard the egg hits]
    [[0.24, 0.5], [0.3, 0.5], [0.46, 0.75], [0.52, 0.75], [0.58, 0.45], [0.72, 1], [0.76, 1], [0.8, 1], [0.84, 1], [0.88, 0.75], [0.92, 0.85], [0.96, 0.5]].forEach(([f, hard]) =>
      at(when(f), () => {
        playEggKnock(hard);
        hapticPattern(hard >= 0.7 ? "eggtapstrong" : "eggtap");
      }),
    );
    [[0.3, 1], [0.52, 2], [0.76, 3]].forEach(([f, stage]) =>
      at(when(f), () => {
        playEggCrack(stage);
        hapticPattern("eggcrack");
      }),
    );
    at(t, () => {
      playHatchBurst(event.tier);
      hapticPattern("hatchburst");
      // The stage already has its own particles. Preserve the original sound
      // and haptic without starting a second, full-screen canvas at the reveal.
      if (fancy) cue("shiny");
    });
    at(t + 1500, () => setDone(true));
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [ready, skipped, tb, event.tier, fancy]);
  const skip = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setSkipped(true);
    setDone(true);
  };
  const gather = GATHER.slice(0, GATHER_COUNT[tier] || 0);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && done && !busy && onClose()}>
      <SwipePage back={busy ? undefined : done ? onClose : skip} className="panel modal hatch-popup hx" data-preparing={!ready && !skipped ? "true" : undefined} role="dialog" aria-modal="true" aria-labelledby="hatch-title">
        <div
          ref={stage}
          className="hx-stage"
          data-tier={tier}
          data-skip={skipped ? "true" : undefined}
          style={{ "--tb": `${tb}s`, "--hc": HATCH_COLORS[tier] || "#fff" }}
          onClick={() => !done && skip()}
        >
          <div className="hx-camera" aria-hidden="true">
            <span className="hx-bg" />
            {(event.special || tier === "rare" || tier === "legendary") && <span className="hx-rays" />}
            {(event.special || tier === "uncommon" || tier === "rare" || tier === "legendary") && <span className="hx-aura" />}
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
            <span className="hx-half top"><EggArt tier={tier} size={104} level={5} hatching /></span>
            <span className="hx-half bottom"><EggArt tier={tier} size={104} level={5} hatching /></span>
            {SHARDS.map((k, i) => (
              <i key={i} className={`hx-shard${k.spot ? " spot" : ""}`} style={{ "--x": `${k.x}px`, "--up": `${k.up}px`, "--turn": `${k.turn}deg`, width: k.w, height: k.w * 0.7, animationDelay: `calc(var(--tb) + ${k.d}s)` }} />
            ))}
            <span className="hx-bloom" />
            <span className="hx-ring" />
            {fancy && <span className="hx-ring second" />}
            <span className="hx-mon" data-tier={tier} data-shiny={event.shiny ? "true" : undefined}>
              <Sprite species={event.species} form={event.form} gender={event.gender} shiny={event.shiny} size={112} />
              {!skipped && <span className="hx-silhouette">
                <Sprite species={event.species} form={event.form} gender={event.gender} shiny={event.shiny} size={112} />
              </span>}
            </span>
            {event.shiny && (
              <>
                <span className="hx-shiny-bloom" />
                <span className="hx-ring gold" />
                <span className="hx-ring gold second" />
                {SHINY_STARS.map((k, i) => (
                  <i key={i} className="hx-star" style={{ "--a": `${k.a}deg`, "--r": `${k.r}px`, "--fx": `${k.fx}px`, "--fy": `${k.fy}px`, "--fd": `${k.dur}s`, width: k.s, height: k.s, animationDelay: `calc(var(--tb) + ${0.3 + k.d}s)` }} />
                ))}
              </>
            )}
            {fancy &&
              SPARKLES.map((k, i) => (
                <i key={i} className="hx-sparkle" style={{ "--x": `${k.x}px`, "--y": `${k.y}px`, width: k.s, height: k.s, animationDelay: `calc(var(--tb) + 0.9s + ${k.d}s)` }} />
              ))}
          </div>
        </div>
        <div className="hx-after" data-skip={skipped ? "true" : undefined} style={{ "--tb": `${tb}s` }}>
          <div className="hx-caption">
            <h2 id="hatch-title" className="hx-title">
              {speciesLabel(event.species)} hatched from the egg!
              {event.shiny && <Icon name="shiny" size={20} className="hx-title-shiny" />}
            </h2>
            <p className="hx-tags">
              <RarityPill tier={event.special ? "special" : TIERS[tier] ? tier : "common"} suffix=" egg" className="rarity-pill--hatch" />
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
          {error && <p role="alert">{error}</p>}
          {done ? (
            <button type="button" className="btn primary hx-continue" disabled={busy} onClick={onClose} autoFocus>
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

// A physical layout shared by the accelerator and Hunt's refill prompt.
// Follow slots, not the order of the egg list. Never renumber when an egg is absent.
export function IncubatorChoiceGrid({ player, now = Date.now(), selectedSlot, canChoose, onChoose, busy = false, label }) {
  const list = player.eggs?.list || [], count = incubatorSlots(player), shiny = shinySlotIndex(player);
  return (
    <div className="incubator-choice-grid" style={{"--incubator-count":count}} role="group" aria-label={label}>
      {Array.from({length:count},(_,slot)=>{
        const egg = list.find(e=>e.since != null && e.slot === slot) || null;
        const status = egg ? eggStatus(egg, now, eggSpeedFor(player,egg)) : null;
        const eligible = canChoose(slot,egg);
        const state = egg ? (status.ready ? "Ready" : `${Math.floor(status.progress*100)}%`) : (slot===shiny ? "Shiny" : "Empty");
        return <button type="button" key={slot} className="incubator-choice" data-slot={slot} data-egg-id={egg?.id}
          aria-label={`Incubator ${slot+1}: ${egg ? `${eggLabel(egg)} egg, ${state}` : slot===shiny ? "empty shiny incubator" : "empty"}`}
          aria-pressed={selectedSlot===slot&&eligible} disabled={busy||!eligible} onClick={()=>onChoose(slot,egg)}>
          <IncubatorArt egg={egg} size={76} shiny={slot===shiny} grade={incubatorGrade(player)} level={status ? eggLevel(status):0} progress={status?.progress||0}/>
          {egg ? <RarityPill tier={visualTier(egg)}/> : <small className="incubator-choice-empty">{slot===shiny?"Shiny":"Empty"}</small>}
          {egg && <small>{state}</small>}
        </button>;
      })}
    </div>
  );
}
export function HuntIncubatorBreak({ player, busy, error, onIncubate, onResume }) {
  const list = player.eggs?.list || [];
  const waiting = list.filter((egg) => egg.since == null);
  const occupied = new Set(list.filter((egg) => egg.since != null).map((egg) => egg.slot));
  const empty = Array.from({ length: incubatorSlots(player) }, (_, slot) => slot).filter((slot) => !occupied.has(slot));
  const [selected, setSelected] = useState(null);
  const slot = empty.includes(selected) ? selected : empty[0];
  const now = useNow(15000);

  return (
    <div className="modal-backdrop">
      <section className="panel modal incubator-sheet hunt-incubator-break hunt-incubator-visual" role="dialog" aria-modal="true" aria-labelledby="hunt-incubator-title">
        <h3 id="hunt-incubator-title">Hunt paused</h3>
        <p className="muted" role="status">{empty.length === 1 ? "1 incubator free." : empty.length ? `${empty.length} incubators free.` : "All incubators are full."}{empty.length > 0 && !waiting.length ? " No eggs waiting." : ""}</p>
        {!!empty.length && !!waiting.length && (
          <>
            <div className="hunt-incubator-choices">
              <h4>Choose an incubator</h4>
              <IncubatorChoiceGrid player={player} now={now} selectedSlot={slot} canChoose={(i,egg)=>!egg} onChoose={i=>setSelected(i)} busy={busy} label="Available incubators"/>
            </div>
            <div className="hunt-waiting-heading"><h4>Choose an egg</h4><small>{waiting.length} waiting</small></div>
            <div className="hunt-egg-grid" aria-label="Eggs waiting">
              {waiting.map((egg) => {
                const pct=Math.round(eggStatus(egg,now).progress*100);
                return <button type="button" key={egg.id} className="egg-square hunt-egg-choice" data-tier={visualTier(egg)} data-waiting-id={egg.id}
                  disabled={busy||slot==null} aria-label={`Incubate ${eggLabel(egg)} egg, ${pct}% hatched`} onClick={() => onIncubate(egg.id, slot)}>
                  <EggArt tier={visualTier(egg)} size={42}/>
                  <EggParent egg={egg} size={25}/>
                  <span className="egg-square-info"><RarityPill tier={visualTier(egg)}/><small>{pct}%</small><span className="egg-square-bar"><i style={{width:`${pct}%`}}/></span></span>
                </button>;
              })}
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn primary" disabled={busy} onClick={onResume} autoFocus>Resume Hunt</button>
        </div>
      </section>
    </div>
  );
}

export function SpecialEggPopup({ onClose, busy }) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <SwipePage back={busy ? undefined : onClose} className="panel modal special-egg-popup" role="dialog" aria-modal="true" aria-labelledby="special-egg-title">
        <EggArt tier="special" size={96} />
        <h2 id="special-egg-title">You found a Special Egg!</h2>
        <p className="muted">Hatch it to see what is inside.</p>
        <button type="button" className="btn primary" disabled={busy} onClick={onClose} autoFocus>Wonderful!</button>
      </SwipePage>
    </div>
  );
}
