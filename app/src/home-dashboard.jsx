import { eliteTier } from "../shared/elite-expeditions.js";
import { idleSessions } from "../shared/idle-sessions.js";
import HomeGoals from "./HomeGoals";
import WelcomeBackCard from "./WelcomeBackCard";
import { homeWorldEvents, WorldEventCard, WorldEventAnnouncement } from "./WorldEvents";
import { heldByNurse } from "../shared/condition.js";
import { nextReset, nextWeekReset } from "../shared/reset-clock.js";
import { ticketQuest } from "../shared/ticket-capacity.js";
import EggMark, { EggGlyph } from "./EggMark";
import { FriendAvatar } from "./Friends";
import { readFavorites, onFavoritesChange } from "./bag-favorites";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { createPortal } from "react-dom";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { ITEMS } from "../shared/items.js";
import { ItemIcon } from "./item-art";
import { questGoals } from "../shared/research-quests.js";
import { journalProgressWidths } from "./journal-progress.js";
import "./journal-ready-badge.css";
import { Sprite, FitSprite, Icon, TrainerPic } from "./art";
import { pickGuide, partyAtCap } from "../shared/guide.js";
import { readLearning, noteShown, noteTap, snoozeCard, daysAway } from "./guide-learning";
import { shownReadyGoals as readyGoals, shownReadyOakRequests as readyOakRequests, readyLegendaryInvestigations } from "./quest-ready";
import { areaFor } from "../shared/expeditions.js";
import { awayIds, conditionLater } from "../shared/condition.js";
import { chainCountFor, shinyChanceFor, CHAIN_CAP } from "../shared/trainer-actions.js";
import { EggArt } from "./Eggs";
import { eggStatus, eggSpeedFor, incubatorSlots } from "../shared/eggs.js";
import { trainerLevel, trainerThreshold, newAreas } from "../shared/trainer-progress.js";
import { CountUp } from "./premium";
function JournalCountdown({ daily, weekly, onOpen }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const tomorrow = nextReset(now),
    week = nextWeekReset(now);
  const format = (end) => {
    const secs = Math.max(0, Math.ceil((end - now) / 1000)),
      days = Math.floor(secs / 86400),
      h = Math.floor(secs / 3600) % 24,
      m = Math.floor(secs / 60) % 60,
      s = secs % 60;
    return days
      ? `${days}d ${h}h`
      : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  return (
    <span
      className="journal-countdown"
      role="timer"
      aria-label="Journal refresh"
    >
      {[
        ["daily", "Daily", daily, format(tomorrow)],
        ["weekly", "Weekly", weekly, format(week)],
      ].map(([id, label, q, left]) => (
        <button
          key={id}
          type="button"
          className="journal-countdown-row"
          aria-label={`${label} quests: ${q?.done || 0} of ${q?.total || 0} done, refreshes in ${left}. Open ${label} quests`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen?.(id);
          }}
        >
          <span>
            {label} {q?.done || 0}/{q?.total || 0} <b>{left}</b>
          </span>
          {q?.total > 0 && <i className="journal-bar" aria-hidden="true">{journalProgressWidths(q.goals).map((width, index) => <i className="journal-segment" key={index}><s style={{ width: `${width}%` }} /></i>)}</i>}
        </button>
      ))}
    </span>
  );
}

export function IdleCountdown({ endsAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const text = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <time aria-label="Idle time remaining" role="timer">
      {text}
    </time>
  );
}

function IdleActivity({ session, onOpen, slot }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const caught = (session.encounters || []).filter((e) => e.result === "Caught"),
    left = Math.max(0, Math.ceil((session.endsAt - now) / 60000)),
    progress = Math.max(
      0,
      Math.min(
        100,
        (100 * (now - session.startedAt)) /
          (session.endsAt - session.startedAt),
      ),
    );
  return (
    <section className="panel home-idle-card home-activity-card">
    <button
      className="home-idle-main"
      aria-label="Progress Summary"
      onClick={() => onOpen(session.id)}
    >
      <span className="home-card-label">
        <Icon name="explore" size={20} /> {session.idleTier ? eliteTier(session.idleTier).name+" expedition" : "Idle expedition"}{slot ? ` ${slot}` : ""}
        <Icon className="home-disclosure" name="chevron" size={16} />
      </span>
      <span className="idle-card-content">
        <strong>{areaFor(session.region)?.name || "Expedition"}</strong>
        <span>
          {left ? (
            <>
              <IdleCountdown endsAt={session.endsAt} /> remaining
            </>
          ) : (
            "Ready to review"
          )}
        </span>
        <progress
          value={progress}
          max="100"
          aria-label="Idle expedition progress"
        />
        {caught.length > 0 && (
          <span className="idle-caught-row" aria-label={`${caught.length} caught so far`}>
            {caught.slice(0, 8).map((e, i) => (
              <Sprite key={i} species={e.species} form={e.form} gender={e.gender} shiny={e.shiny} size={32} />
            ))}
            {caught.length > 8 && <em>+{caught.length - 8}</em>}
          </span>
        )}
      </span>
    </button>
    </section>
  );
}
const DEFAULT_SLOTS = ["basic", "great", "candy"];
const CORE = {
  basic: { name: "Poké Balls", field: "balls", file: "poke_ball" },
  great: { name: "Great Balls", field: "great", file: "great_ball" },
  ultra: { name: "Ultra Balls", field: "ultra", item: "ultra" },
  master: { name: "Master Balls", field: "master", item: "master" },
  candy: { name: "Rare Candy", item: "rarecandy", file: "rare_candy" },
};
// Time left on an egg: "3h 20m", "45m", "<1m".
const eggTime = (ms) => {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m > 0 ? `${m}m` : "<1m";
};
export function BagFavorites({ p, onItems, onItem, edit = false, limit = 3 }) {
  const key = `rivals.home-supplies.v1:${p.trainerId || p.name}`;
  // Starred from an item's popup (bag-favorites.js); the editor below is kept for older layouts.
  const [slots, setSlots] = useState(() => readFavorites(p)),
    [customizing, setCustomizing] = useState(false);
  useEffect(() => {
    setSlots(readFavorites(p));
    return onFavoritesChange(() => setSlots(readFavorites(p)));
  }, [p.trainerId, p.name]);
  useEffect(() => {
    if (!customizing) return;
    const close = (e) => {
      if (e.key === "Escape") setCustomizing(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [customizing]);
  const options = [
    ...Object.entries(CORE).map(([id, c]) => [id, c.name]),
    ...Object.entries(ITEMS)
      .filter(([id]) => !heldByNurse(id) && (p.simulated || p.items?.[id] > 0 || slots.includes(id)))
      .map(([id, c]) => [id, c.name]),
  ];
  const icon = (id) => <ItemIcon id={CORE[id]?.item || id} size={30} />;
  return (
    <>
      {!edit && (
        <div className="panel bag-summary home-supplies">
          <button
            className="home-card-label bag-header-button"
            aria-label="Open Bag"
            onClick={onItems}
          >
            <Icon name="bag" size={20} />
            Bag
            <Icon className="home-disclosure" name="chevron" size={16} />
          </button>
          <span className="bag-grid" data-count={Math.min(limit, slots.filter((id) => !heldByNurse(id)).length)}>
            {slots.filter((id) => !heldByNurse(id)).slice(0, limit).map((id) => (
              <button
                className="bag-item"
                key={id}
                aria-label={`Open ${CORE[id]?.name || ITEMS[id]?.name} in bag`}
                onClick={() => onItem ? onItem(id) : onItems()}
              >
                {icon(id)}
                <span>{CORE[id]?.name || ITEMS[id]?.name}</span>
                <b>×{(CORE[id]?.field ? p[CORE[id].field] : CORE[id]?.item ? p.items?.[CORE[id].item] : p.items?.[id]) || 0}</b>
              </button>
            ))}
          </span>
        </div>
      )}
      {edit && (
        <button
          className="btn secondary bag-favorites-button"
          aria-label="Favorites"
          onClick={() => setCustomizing(true)}
        >
          <Icon name="bag" size={18} />
          Favorites
        </button>
      )}
      {customizing &&
        createPortal(
          <div
            className="move-info-backdrop"
            onClick={() => setCustomizing(false)}
          >
            <SwipePage
              className="panel supply-customizer"
              role="dialog"
              aria-modal="true"
              aria-label="Bag favorites"
              back={() => setCustomizing(false)}
              onClick={(e) => e.stopPropagation()}
            >
              <BackButton
                label="Close Favorites"
                onClick={() => setCustomizing(false)}
              />
              <h2>Favorites</h2>
              {slots.map((id, i) => (
                <AppSelect
                  key={i}
                  label={`Supply slot ${i + 1}`}
                  value={id}
                  onChange={(e) => {
                    const next = [...slots];
                    next[i] = e.target.value;
                    setSlots(next);
                    localStorage.setItem(key, JSON.stringify(next));
                  }}
                >
                  {options.map(([value, label]) => (
                    <option
                      key={value}
                      value={value}
                      disabled={slots.some(
                        (other, n) => n !== i && other === value,
                      )}
                    >
                      {label}
                    </option>
                  ))}
                </AppSelect>
              ))}
            </SwipePage>
          </div>,
          document.body,
        )}
    </>
  );
}
const daypart = (h = new Date().getHours()) =>
  h < 5 ? "night" : h < 11 ? "morning" : h < 17 ? "day" : h < 21 ? "evening" : "night";
const GREETING = { morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night" };
const HOME_KEY = "rivals.homeLayout.v1";
const HOME_CARDS = [
  ["world-events", "World Events"],
  ["ready", "Ready"],
  ["next", "Up Next"],
  ["party", "Party"],
  ["idle", "Idle expedition"],
  ["research", "Research"],
  ["journal", "Journal"],
  ["goals", "Goals"],
  ["chain", "Shiny hunt"],
  ["bag", "Bag shortcuts"],
  ["eggs", "Eggs"],
  ["friends", "Friends"],
  ["messages", "Messages"],
];
// Cards that start hidden: the player adds them from Customize Home. Cards that start half width.
const DEFAULT_OFF = ["eggs", "messages"];
// These always take the whole row.
const FULL_ONLY = ["party", "goals", "world-events"];
const DEFAULT_HALF = ["research", "journal", "eggs", "friends", "messages"];
function loadLayout() {
  try {
    const s = JSON.parse(localStorage.getItem(HOME_KEY) || "{}");
    const fix = (list) => {
      const out = [];
      for (const id of Array.isArray(list) ? list : []) {
        const name = id === "cap" ? "next" : id;
        out.push(name);
        if (name === "research" && !list.includes("journal")) out.push("journal"); // Research and Journal became two cards
      }
      return out;
    };
    return {
      order: fix(s.order),
      hidden: fix(s.hidden),
      added: Array.isArray(s.added) ? s.added : [],
      sizes: s.sizes && typeof s.sizes === "object" ? s.sizes : {},
    };
  } catch {
    return { order: [], hidden: [], added: [], sizes: {} };
  }
}
function QuestRing({ label, goals, onOpen }) {
  const total = goals.length,
    done = goals.filter((g) => g.value >= g.target).length,
    complete = total > 0 && done === total;
  const R = 26,
    C = 2 * Math.PI * R,
    frac = total ? done / total : 0;
  return (
    <button
      className={`quest-ring${complete ? " complete" : ""}`}
      aria-label={`${label} quests: ${done} of ${total} done. Open Journal`}
      onClick={onOpen}
    >
      <svg width="58" height="58" viewBox="0 0 64 64" aria-hidden="true">
        <g fill="none" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 32 32)">
          <circle cx="32" cy="32" r={R} stroke="rgba(255,255,255,.14)" />
          {done > 0 && (
            <circle
              className="quest-ring-fill"
              cx="32"
              cy="32"
              r={R}
              stroke={complete ? "#ffd45e" : "var(--accent, #daf397)"}
              strokeDasharray={`${C * frac} ${C}`}
            />
          )}
        </g>
        {complete ? (
          <path d="M22 33l7 7 13-14" fill="none" stroke="#ffd45e" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="600" fill="currentColor">
            {done}/{total}
          </text>
        )}
      </svg>
      <small>{label}</small>
    </button>
  );
}
export function QuestRings({ p, onOpen }) {
  return (
    <div className="quest-rings">
      <QuestRing label="Daily" goals={questGoals(p, "daily")} onOpen={() => onOpen("daily")} />
      <QuestRing label="Weekly" goals={questGoals(p, "weekly")} onOpen={() => onOpen("weekly")} />
    </div>
  );
}
// The Up Next card: a guide that shows what is relevant to this player right now (a Welcome card with first
// steps for a new trainer, then the most useful next step), and learns from what they tap or dismiss.
function NextCard({ p, onGo }) {
  const [tick, setTick] = useState(0);
  const away = useMemo(() => daysAway(p), [p.trainerId, p.name]);
  const learn = useMemo(() => readLearning(p), [tick, p.trainerId, p.name]);
  const fresh = newAreas(p);
  const card = useMemo(
    () => pickGuide(p, { daysAway: away, newAreas: fresh.length, newAreaNames: fresh.map((a) => a.name) }, learn),
    [p, learn, away],
  );
  useEffect(() => {
    if (card) noteShown(p, card);
  }, [card?.id]);
  if (!card) return null;
  const capped = card.cap && partyAtCap(p, card.cap.cap),
    steps = card.kind === "welcome";
  return (
    <section className={`panel home-next${steps ? " is-welcome" : ""}`} aria-label={`${card.eyebrow}: ${card.title}`}>
      <button
        type="button"
        className="home-next-main"
        onClick={() => {
          noteTap(p, card);
          onGo(card.go);
        }}
      >
        <span className="home-next-head">
          <span className="quest-reward-label">{card.eyebrow}</span>
          {card.cap && <span className={`home-next-cap${capped ? " at-cap" : ""}`}>{capped ? `Capped at Lv. ${card.cap.cap}` : `Level cap ${card.cap.cap}`}</span>}
        </span>
        <span className="home-next-body">
          {card.pic && <TrainerPic pic={card.pic} size={56} className="home-next-pic" />}
          {!card.pic && card.species && (
            <span className="home-next-pic home-next-sprite">
              <Sprite species={card.species} form={card.form} gender={card.gender} size={52} />
            </span>
          )}
          {!card.pic && !card.species && card.icon && (
            <span className="home-next-pic home-next-icon-tile">
              <Icon name={card.icon} size={28} />
            </span>
          )}
          <span className="home-next-text">
            <strong>{card.title}</strong>
            <small>{card.subtitle}</small>
          </span>
          <Icon className="home-disclosure" name="chevron" size={16} />
        </span>
        {card.progress && (
          <span className="home-next-bar" aria-hidden="true">
            <i style={{ width: `${Math.round((100 * card.progress.value) / card.progress.target)}%` }} />
          </span>
        )}
        {card.chips?.length > 0 && (
          <ul className="need-chips">
            {card.chips.map((n, i) => (
              <li key={i} data-met={n.met}>
                <span className="chip-mark" aria-hidden="true">
                  {steps ? n.met ? <Icon name="check" size={12} /> : <i className="step-dot" /> : <Icon name={n.met ? "check" : "lock"} size={12} />}
                </span>
                {n.label}
              </li>
            ))}
          </ul>
        )}
      </button>
      {!steps && (
        <button
          type="button"
          className="home-next-dismiss"
          aria-label="Not now"
          title="Not now"
          onClick={() => {
            snoozeCard(p, card);
            setTick((n) => n + 1);
          }}
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </section>
  );
}
function ReadyCard({ rows }) {
  if (!rows.length) return null;
  return (
    <section className="panel home-ready" aria-label="Ready">
      <div className="home-cap-head">
        <strong>Ready</strong>
        <span>{rows.length} waiting</span>
      </div>
      {rows.map((r) => (
        <div className="home-ready-row" key={r.id}>
          <span className="home-ready-icon">
            <Icon name={r.icon} size={20} />
          </span>
          <span className="home-ready-text">
            <strong>{r.title}</strong>
            <small>{r.text}</small>
          </span>
          <button className="btn secondary" onClick={r.onClick}>
            {r.action}
          </button>
        </div>
      ))}
    </section>
  );
}
// Open friend battle requests. They are time-sensitive, so this card sits above every other Home card.
function BattleRequests({ requests, busy, onAccept, onDecline }) {
  return (
    <section className="panel battle-requests" aria-label="Battle Requests">
      <span className="home-card-label">
        <Icon name="battle" size={20} />
        Battle Requests
        <span className="card-new-dot" aria-hidden="true" />
      </span>
      {requests.map((r) => (
        <div className="battle-request-row" key={r.id}>
          <FriendAvatar name={r.host} avatar={r.avatar} />
          <span className="battle-request-text">
            <strong>{r.host} wants to battle!</strong>
            <small>{r.mode === "rental" ? "Level 50 rentals" : "Owned party"}</small>
          </span>
          <span className="battle-request-actions">
            <button type="button" className="btn primary" disabled={busy || r.mode === "rental"} onClick={() => onAccept(r)}>
              Battle
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onDecline(r)}>
              Decline
            </button>
          </span>
        </div>
      ))}
    </section>
  );
}
// Customize Home: the same rows as the real Home, so Half cards sit side by side. Drag a card by its
// title bar; it lands before or after whichever card the finger is over, and the rows re-pair live.
function HomeEditGrid({ rows, sizeOf, onToggle, onHide, onMove }) {
  const fixed = (id) => FULL_ONLY.includes(id);
  const [drag, setDrag] = useState(null);
  const state = useRef(null);
  const scroller = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
    }
    return document.scrollingElement;
  };
  const start = (e, id, label) => {
    if (e.button > 0) return;
    const box = e.currentTarget.closest("[data-card]").getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    state.current = { id, last: "", root: e.currentTarget.closest(".home-edit-grid"), y: e.clientY, raf: 0 };
    setDrag({ id, label, x: e.clientX, y: e.clientY, w: Math.min(box.width, 220) });
    const auto = () => {
      const st = state.current;
      if (!st) return;
      const edge = 90;
      const delta = st.y < edge ? -14 : st.y > innerHeight - edge ? 14 : 0;
      if (delta) scroller(st.root).scrollBy(0, delta);
      st.raf = requestAnimationFrame(auto);
    };
    state.current.raf = requestAnimationFrame(auto);
  };
  const move = (e) => {
    const st = state.current;
    if (!st) return;
    st.y = e.clientY;
    setDrag((d) => d && { ...d, x: e.clientX, y: e.clientY });
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.dataset?.card && n.dataset.card !== st.id);
    if (!hit) return;
    const r = hit.getBoundingClientRect();
    const slot = hit.dataset.slot === "true";
    // Side by side: left half is "before", right half is "after". Stacked full cards: top or bottom half.
    const after = slot ? true : hit.dataset.half === "true" ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
    const key = `${hit.dataset.card}:${after}`;
    if (st.last === key) return;
    st.last = key;
    onMove(st.id, hit.dataset.card, after);
  };
  const end = () => {
    if (state.current) cancelAnimationFrame(state.current.raf);
    state.current = null;
    setDrag(null);
  };
  const tile = ([id, label, node], lone) => {
    const half = sizeOf(id) === "half";
    return (
      <div
        key={id}
        className="home-edit-tile"
        data-card={id}
        data-half={half}
        data-lone={lone}
        data-dragging={drag?.id === id}
      >
        <div
          className="home-edit-controls"
          onPointerDown={(e) => !e.target.closest("button") && start(e, id, label)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <span className="home-edit-grip" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </span>
          <strong>{label}</strong>
          {fixed(id) ? (
            <span className="home-edit-size fixed" title="Always full width">Full</span>
          ) : (
            <button type="button" className="home-edit-size" aria-label={`${label} is ${half ? "half" : "full"} width. Tap to change`} onClick={() => onToggle(id)}>
              {half ? "Half" : "Full"}
            </button>
          )}
          <button type="button" aria-label={`Hide ${label}`} onClick={() => onHide(id)}>
            <Icon name="eyeoff" size={18} />
          </button>
        </div>
        <div className={`home-edit-preview${half ? " home-cell" : ""}`} aria-hidden="true">{node}</div>
        {lone && <small className="home-edit-lone">Shows full width until another Half card sits beside it.</small>}
      </div>
    );
  };
  return (
    <div className="home-edit-grid">
      {rows.map((row) =>
        row.length === 2 ? (
          <div className="home-edit-row" key={row[0][0]}>
            {row.map((r) => tile(r, false))}
          </div>
        ) : sizeOf(row[0][0]) === "half" ? (
          <div className="home-edit-row" key={row[0][0]}>
            {tile(row[0], true)}
            <div className="home-edit-slot" data-card={row[0][0]} data-slot="true" aria-hidden="true">Drop a Half card here</div>
          </div>
        ) : (
          <div className="home-edit-row single" key={row[0][0]}>{tile(row[0], false)}</div>
        ),
      )}
      {drag && (
        <div className="home-edit-ghost" style={{ left: drag.x, top: drag.y, width: drag.w }}>
          {drag.label}
        </div>
      )}
    </div>
  );
}

export function HomeDashboard({
  christmasCard,
  welcomeBack,
  holidayEvents,
  eventsOwner,
  eventsNoticeBlocked,
  battleRequests = [],
  onAcceptBattle,
  onDeclineBattle,
  busy,
  newExchanges = 0,
  newLab = 0,
  newQuests = 0,
  editing = false,
  onEditDone,
  p,
  guest,
  onChain,
  onStopHunt,
  onGoals,
  onNext,
  onSafari,
  onResearch,
  onMart,
  onQuests,
  onClaimQuests,
  onIdle,
  onItems,
  onItem,
  onParty,
  onPokemon,
  onResumeEncounter,
  onEggs,
  onWelcomeEggs,
  onFriends,
  onMessages,
  unreadMessages = 0,
  friends = [],
  friendActivity = [],
}) {
  const chain = chainCountFor(p),
    team = p.teamIds
      .map((id) => p.party.find((c) => c.id === id))
      .filter(Boolean);
  const ready = useMemo(() => readyGoals(p).length, [p.quests]);
  const legendsReady = readyLegendaryInvestigations(p).length;
  const [layout, setLayout] = useState(loadLayout);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const update = () => { if (!document.hidden) setClock(Date.now()); };
    const t = setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", update); };
  }, []);
  const saveLayout = (next) => {
    setLayout(next);
    try {
      localStorage.setItem(HOME_KEY, JSON.stringify(next));
    } catch {}
  };
  const [part, setPart] = useState(daypart);
  useEffect(() => {
    document.documentElement.dataset.daypart = part;
    const id = setInterval(() => setPart(daypart()), 600000);
    return () => clearInterval(id);
  }, [part]);
  const idleResults = p.idleSummary && !p.idleSummary.acknowledged;
  const readyRows = [
    idleResults && {
      id: "idle",
      icon: "explore",
      title: "Idle expedition finished",
      text: areaFor(p.idleSummary.region)?.name || "Results ready",
      action: "Collect",
      onClick: onIdle,
    },
    p.safari && {
      id: "safari",
      icon: "ball",
      title: p.safari.ended ? "Safari field report" : "Safari run in progress",
      text: p.safari.ended ? "See what you found" : `${p.safari.searches} steps · ${p.safari.balls} balls left`,
      action: p.safari.ended ? "View" : "Resume",
      onClick: onSafari,
    },
    ready > 0 && {
      id: "quests",
      icon: "gift",
      title: ready === 1 ? "1 quest reward" : `${ready} quest rewards`,
      text: "Daily and weekly",
      action: "Claim",
      onClick: () => (onClaimQuests ? onClaimQuests() : onQuests(readyGoals(p)[0]?.period === "weekly" ? "weekly" : "daily")),
    },
  ].filter(Boolean);
  const changes = welcomeBack?.entries || [];
  const eggCount = changes.filter(e => e.kind === "egg").length;
  const hatchCount = changes.filter(e => e.kind === "hatch").length;
  const eggTitle = eggCount && hatchCount ? `${eggCount + hatchCount} egg updates` : hatchCount
    ? `${hatchCount} egg${hatchCount === 1 ? "" : "s"} hatched`
    : `${eggCount} egg${eggCount === 1 ? "" : "s"} ready to hatch`;
  const questsReady = changes.filter(e => e.kind === "quest");
  const recapRows = [
    changes.some(e => e.kind === "expedition") && {
      id: "expedition", icon: "explore", title: "Expedition finished", short: "Expedition",
      text: `${areaFor(p.idleSummary?.region)?.name || "Idle expedition"} · Results ready`, onClick: onIdle,
    },
    eggCount + hatchCount > 0 && {
      id: "eggs", icon: "egg", title: eggTitle,
      short: `${eggCount + hatchCount} egg${eggCount + hatchCount === 1 ? "" : "s"}`,
      text: hatchCount ? "Review hatches" : "Open Incubators", onClick: () => onWelcomeEggs(hatchCount > 0),
    },
    questsReady.length > 0 && {
      id: "quest", icon: "gift", title: `${questsReady.length} goal reward${questsReady.length === 1 ? "" : "s"} ready`,
      short: `${questsReady.length} reward${questsReady.length === 1 ? "" : "s"}`, text: "Review in Journal",
      onClick: () => onQuests(questsReady.some(e => e.period === "daily") ? "daily" : "weekly"),
    },
  ].filter(Boolean);
  const worldEvents = useMemo(() => homeWorldEvents(p, clock, holidayEvents), [p, clock, holidayEvents]);
  const cardNodes = {
    "world-events": worldEvents.length ? <WorldEventCard key={eventsOwner} owner={eventsOwner} rows={worldEvents} onNext={onNext} editing={editing} /> :
      editing ? <section className="panel world-events"><p className="world-event-meta">No active events. This card appears when an event is live.</p></section> : null,
    ready: recapRows.length && !editing
      ? <WelcomeBackCard key={welcomeBack.mode} mode={welcomeBack.mode} rows={recapRows} dismiss={welcomeBack.dismiss} safari={readyRows.find(r => r.id === "safari")} />
      : readyRows.length ? <ReadyCard rows={readyRows} /> : null,
    next: <NextCard p={p} onGo={onNext} />,
    party: (
        <section className="panel home-party-card home-activity-card">
          <button
            className="home-card-label"
            aria-label="Open party"
            onClick={onParty}
          >
            <Icon name="collection" size={20} /> Party
            <Icon className="home-disclosure" name="chevron" size={16} />
          </button>
          <div className="home-party-sprites">
            {Array.from({ length: 6 }, (_, i) => {
              const c = team[i],
                k = c ? conditionLater(c.condition, clock) : null,
                hp = k ? k.hp : null,
                maxhp = k ? k.maxhp : null,
                down = k ? k.hp <= 0 : false,
                frac = k && maxhp ? Math.max(0, Math.min(1, hp / maxhp)) : 1,
                tone = (() => {
                  const n = frac > 0 ? Math.max(1, Math.floor(48 * frac)) : 0;
                  return n > 24 ? "green" : n > 9 ? "yellow" : "red";
                })();
              return (
                <button
                  key={c?.id ?? i}
                  className={c && awayIds(p).has(c.id) ? "is-away" : undefined}
                  onClick={c ? () => onPokemon(c) : onParty}
                  aria-label={
                    c
                      ? `${c.nickname || speciesLabel(c.species)}, level ${c.level}, ${down ? "fainted" : `${hp} of ${maxhp} HP`}${awayIds(p).has(c.id) ? ", away on expedition" : ""}`
                      : `Empty party slot ${i + 1}`
                  }
                >
                  <span className="home-party-circle" data-fainted={down} data-tone={tone}>
                    {c && (
                      <svg className="home-hp-ring" viewBox="0 0 100 100" aria-hidden="true">
                        <circle cx="50" cy="50" r="46" className="home-hp-track" />
                        <circle
                          cx="50"
                          cy="50"
                          r="46"
                          className="home-hp-arc"
                          pathLength="100"
                          strokeDasharray={`${down ? 100 : Math.max(frac * 100, 3)} 100`}
                        />
                      </svg>
                    )}
                    {c ? (
                      <><Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={39} />{c.hatched && <EggMark />}</>
                    ) : (
                      "+"
                    )}
                  </span>
                  {c && <small>Lv. {c.level}</small>}
                </button>
              );
            })}
          </div>
        </section>
    ),
    idle: (
      <>
        {idleSessions(p).map((session,i)=><IdleActivity key={session.id} session={session} onOpen={onIdle} slot={p.idleSecond ? i+1 : null}/>)}
      </>
    ),
    research: (
        <div className="home-research-row home-research-solo">
          <button
            className="panel research-summary research-wallet-link"
            aria-label="Open research"
            onClick={onResearch}
          >
            <span className="home-card-label">
              <Icon name="research" size={20} />
              Research
              <Icon className="home-disclosure" name="chevron" size={16} />
            </span>
            {(newLab > 0 || readyOakRequests(p).length > 0 || ticketQuest(p)?.ready) && (
              <span
                className="card-new-dot"
                role="status"
                aria-label={(readyOakRequests(p).length || ticketQuest(p)?.ready) ? `${readyOakRequests(p).length + Number(!!ticketQuest(p)?.ready)} Oak rewards ready` : `${newLab} new in research`}
              />
            )}
            <div className="research-card-body">
              <strong>
                {p.simulated ? "∞" : <CountUp value={p.research || 0} duration={650} memoKey="home-research" />}{" "}
                <small>pts</small>
              </strong>
              <span className="research-trainer-level">
                Trainer Lv.{" "}
                {p.simulated ? "∞" : trainerLevel(p)}
              </span>
            </div>
            {!p.simulated && (() => {
              const lv = trainerLevel(p);
              const xp = p.trainer?.xp || 0;
              const lo = trainerThreshold(lv);
              const hi = trainerThreshold(Math.min(lv + 1, 100));
              const pct = lv >= 100 ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100);
              return (
                <div className="research-xp-bar" aria-hidden="true">
                  <div style={{ width: `${pct}%` }} />
                </div>
              );
            })()}
          </button>
        </div>
    ),
    journal: (
        <div className="home-research-row home-research-solo">
          <div className="panel home-quests-link" onClick={() => onQuests("daily")}>
            <button type="button" className="home-card-label home-card-label-button" aria-label="Open the Journal" onClick={(e) => { e.stopPropagation(); onQuests("daily"); }}>
              <Icon name="journal" size={20} />
              Journal
              <Icon className="home-disclosure" name="chevron" size={16} />
            </button>
            {legendsReady > 0 ? (
              <span
                className="home-journal-ready-badge"
                role="status"
                aria-label={`${legendsReady} legendary investigation${legendsReady === 1 ? "" : "s"} ready to battle${ready > 0 ? `, ${ready} quest reward${ready === 1 ? "" : "s"} ready` : ""}`}
              >{legendsReady + ready}</span>
            ) : (newQuests > 0 || ready > 0) && (
              <span
                className="card-new-dot"
                role="status"
                aria-label={ready > 0 ? `${ready} reward${ready === 1 ? "" : "s"} ready` : `${newQuests} new quest${newQuests === 1 ? "" : "s"}`}
              />
            )}
            <JournalCountdown
              daily={(() => {
                const g = questGoals(p, "daily");
                return { done: g.filter((x) => x.value >= x.target).length, total: g.length, goals: g };
              })()}
              weekly={(() => {
                const g = questGoals(p, "weekly");
                return { done: g.filter((x) => x.value >= x.target).length, total: g.length, goals: g };
              })()}
              onOpen={onQuests}
            />
          </div>
        </div>
    ),
    goals: <HomeGoals player={p} onOpen={onGoals} />,
    chain: (() => {
      const target = p.huntTarget,
        chance = target ? shinyChanceFor(p, target) : 0,
        odds = chance ? Math.round(1 / chance) : 0,
        hunt = p.hunt || {},
        charm = (p.items?.shinycharm || 0) > 0;
      return (
        <div className="panel home-party-card home-activity-card home-chain" onClick={onChain}>
          <button type="button" className="home-card-label home-card-label-button" aria-label="Open Shiny hunt" onClick={(e) => { e.stopPropagation(); onChain(); }}>
            <Icon name="shiny" size={20} />
            Shiny hunt
            <Icon className="home-disclosure" name="chevron" size={16} />
          </button>
          {target ? (
            <>
              <span className="home-chain-detail">
                <Sprite species={target} shiny size={56} />
                <span className="home-chain-main">
                  <strong>{target}</strong>
                  <small>{chain >= CHAIN_CAP ? `Chain ${chain} · max boost` : `Chain ${chain}`}</small>
                </span>
              </span>
              <span className="home-chain-bar" aria-label={`Chain ${chain} of ${CHAIN_CAP}`}>
                <i style={{ width: `${Math.min(100, (100 * chain) / CHAIN_CAP)}%` }} />
              </span>
              <span className="home-chain-stats">
                <span>{odds ? <><b>1 in {odds.toLocaleString()}</b> per encounter{charm ? " · Charm" : ""}</> : ""}</span>
              </span>
            </>
          ) : (
            <span className="home-chain-detail">
              <strong>Choose your Pokémon</strong>
            </span>
          )}
        </div>
      );
    })(),
    bag: <BagFavorites p={p} onItems={onItems} onItem={onItem} limit={layout.sizes.bag === "half" ? 2 : 3} />,
    mart: onMart ? (
      <button className="panel home-mini home-mart" aria-label="Open the Poké Mart" onClick={onMart}>
        <span className="home-card-label">
          <Icon name="mart" size={20} />
          Poké Mart
          <Icon className="home-disclosure" name="chevron" size={16} />
        </span>
        {newExchanges > 0 && <span className="card-new-dot" role="status" aria-label={`${newExchanges} new in the Poké Mart`} />}
        <strong className="home-mart-money">
          <span className="money-glyph" aria-hidden="true">₽</span>
          {p.simulated ? "∞" : <CountUp value={p.money || 0} duration={650} memoKey="home-money" />}
        </strong>
        <span className="home-mini-note">{newExchanges > 0 ? `${newExchanges} new item${newExchanges === 1 ? "" : "s"} on sale` : "Balls, medicine, TMs and more"}</span>
      </button>
    ) : null,
    eggs: (() => {
      const list = p.eggs?.list || [],
        slotsN = incubatorSlots(p),
        stats = list.map((egg) => ({ egg, s: eggStatus(egg, clock, eggSpeedFor(p, egg)) })),
        insideBySlot = new Map(stats.filter((x) => x.s.incubating).map((x) => [x.egg.slot, x])),
        ready = stats.filter((x) => x.s.ready).length;
      return (
        <button className="panel home-mini home-eggs" aria-label="Eggs" onClick={onEggs}>
          <span className="home-card-label">
            <EggGlyph size={20} />
            Eggs
            <Icon className="home-disclosure" name="chevron" size={16} />
          </span>
          {ready > 0 && <span className="card-new-dot" role="status" aria-label={`${ready} ready to hatch`} />}
          <span className="home-incubators" aria-label="Incubators" style={{ "--slots": Math.min(slotsN, 4) }}>
            {Array.from({ length: slotsN }, (_, i) => {
              const x = insideBySlot.get(i);
              return x ? (
                <span className="home-incubator" data-slot={i} data-egg-id={x.egg.id} data-ready={x.s.ready} key={i}>
                  <span className="home-incubator-ring">
                    <svg viewBox="0 0 44 44" aria-hidden="true">
                      <circle cx="22" cy="22" r="19" className="track" />
                      <circle cx="22" cy="22" r="19" className="fill" strokeDasharray={`${2 * Math.PI * 19 * x.s.progress} ${2 * Math.PI * 19}`} transform="rotate(-90 22 22)" />
                    </svg>
                    <EggArt tier={x.egg.special ? "special" : x.egg.tier} size={32} level={x.s.level || 0} />
                  </span>
                  {x.s.ready && <small className="home-incubator-info">Ready</small>}
                </span>
              ) : (
                <span className="home-incubator empty" data-slot={i} key={i} aria-hidden="true">
                  <span className="home-incubator-ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" className="track" /></svg></span>
                  <small className="home-incubator-info">Empty</small>
                </span>
              );
            })}
          </span>
        </button>
      );
    })(),
    messages: onMessages && (
      <button className="panel home-mini home-messages" aria-label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"} onClick={onMessages}>
        <span className="home-card-label">
          <Icon name="mail" size={20} /> Messages
          <Icon className="home-disclosure" name="chevron" size={16} />
        </span>
        {unreadMessages > 0 ? <strong className="home-messages-unread"><span className="message-count-badge" aria-hidden="true">{unreadMessages > 99 ? "99+" : unreadMessages}</span> Unread {unreadMessages === 1 ? "message" : "messages"}</strong> : <span className="home-mini-note">You're all caught up</span>}
        <span className="home-mini-note">Friends &amp; groups</span>
      </button>
    ),
    friends: (!guest || p.simulated) && (
      <button className="panel home-mini home-friends" aria-label="Friends" onClick={onFriends}>
        <span className="home-card-label">
          <Icon name="friends" size={20} />
          Friends
          <Icon className="home-disclosure" name="chevron" size={16} />
        </span>
        {friendActivity.length > 0 ? (
          <span className="home-friend-activity">
            {friendActivity.slice(0, 2).map((event, index) => (
              <span className="home-friend-event" key={`${event.at}-${index}`}>
                <FriendAvatar name={event.friend} avatar={friends.find((friend) => friend.name === event.friend)?.avatar} size={32} />
                <span className="home-friend-summary">
                  <strong>{event.kind === "battle" ? `${event.won ? "Won" : "Lost"} vs ${event.friend}` : `Trade with ${event.friend}`}</strong>
                  {event.kind === "trade" && <small className="home-friend-trade">
                    <span className="home-friend-mon"><Sprite species={event.sent} size={22} /><span>{speciesLabel(event.sent)}</span></span>
                    <span className="home-friend-mon"><span aria-label="for">⇄</span><Sprite species={event.received} size={22} /><span>{speciesLabel(event.received)}</span></span>
                  </small>}
                </span>
              </span>
            ))}
          </span>
        ) : (
          <span className="home-mini-note">{friends.length ? "No recent battles or trades" : "Add friends to battle and trade"}</span>
        )}
      </button>
    ),
  };
  const known = HOME_CARDS.map(([id]) => id);
  const sequence = [
    ...(!layout.order.includes("world-events") ? ["world-events"] : []),
    ...layout.order.filter((id) => known.includes(id)),
    ...known.filter((id) => id !== "world-events" && !layout.order.includes(id)),
  ];
  const labels = Object.fromEntries(HOME_CARDS);
  const hasContent = (id) => {
    const n = cardNodes[id];
    if (id === "idle") return !!p.idleExpedition;
    return !!n;
  };
  const isOff = (id) => layout.hidden.includes(id) || (DEFAULT_OFF.includes(id) && !layout.added.includes(id));
  const sizeOf = (id) => FULL_ONLY.includes(id) || (id === "ready" && recapRows.length && !editing) ? "full" : layout.sizes[id] || (DEFAULT_HALF.includes(id) ? "half" : "full");
  const ordered = sequence.filter((id) => hasContent(id) && !isOff(id)).map((id) => [id, labels[id], cardNodes[id]]);
  const hiddenCards = sequence.filter((id) => isOff(id) && (layout.hidden.includes(id) || hasContent(id))).map((id) => [id, labels[id]]);
  // Pair adjacent half-width cards without moving other cards out of their saved order.
  const rows = [];
  for (let i = 0; i < ordered.length; i++) {
    if (sizeOf(ordered[i][0]) === "half" && ordered[i + 1] && sizeOf(ordered[i + 1][0]) === "half") {
      rows.push([ordered[i], ordered[++i]]);
    } else rows.push([ordered[i]]);
  }
  const moveTo = (id, targetId, after) => {
    if (id === targetId) return;
    const ids = sequence.filter((x) => x !== id);
    const at = ids.indexOf(targetId);
    if (at < 0) return;
    ids.splice(after ? at + 1 : at, 0, id);
    saveLayout({ ...layout, order: ids });
  };
  const hide = (id) =>
    saveLayout({ ...layout, order: sequence, hidden: [...new Set([...layout.hidden, id])], added: layout.added.filter((x) => x !== id) });
  const show = (id) =>
    saveLayout({ ...layout, order: sequence, hidden: layout.hidden.filter((x) => x !== id), added: [...new Set([...layout.added, id])] });
  const toggleSize = (id) => saveLayout({ ...layout, order: sequence, sizes: { ...layout.sizes, [id]: sizeOf(id) === "half" ? "full" : "half" } });
  return (
    <section className="iphone-home">
      <WorldEventAnnouncement key={eventsOwner} owner={eventsOwner} rows={worldEvents} blocked={editing || busy || eventsNoticeBlocked} onNext={onNext} />
      <div className="home-body dashboard compact-home adaptive-home">
        <div className="dashboard-heading">
          <div className="home-greeting">
            <h1>{GREETING[part]}</h1>
          </div>
          {p.encounter && (
            <button
              className="btn secondary home-resume-encounter"
              onClick={onResumeEncounter}
            >
              <Sprite
                species={p.encounter.species} form={p.encounter.form} gender={p.encounter.gender}
                shiny={p.encounter.shiny}
                size={32}
              />
              <span>Resume</span>
              <Icon name="chevron" size={16} />
            </button>
          )}
        </div>
        {!editing && christmasCard}
        {editing && (
          <div className="home-edit-banner" role="status">
            <span>
              <strong>Customize Home</strong>
              <small>Hold and drag to move a card. Tap Full or Half to resize it: two Half cards in a row sit side by side.</small>
            </span>
            <button className="btn secondary" onClick={() => saveLayout({ order: [], hidden: [], added: [], sizes: {} })}>
              Reset
            </button>
            <button className="btn" onClick={onEditDone}>
              Done
            </button>
          </div>
        )}
        {editing ? (
          <HomeEditGrid rows={rows} sizeOf={sizeOf} onToggle={toggleSize} onHide={hide} onMove={moveTo} />
        ) : (
          <>
            {battleRequests.length > 0 && !guest && !p.simulated && (
              <BattleRequests requests={battleRequests} busy={busy} onAccept={onAcceptBattle} onDecline={onDeclineBattle} />
            )}
            {rows.map((row) =>
              row.length === 2 ? (
                <div className="home-pair" key={row[0][0]}>
                  {row.map(([id, , node]) => (
                    <div className="home-cell" key={id}>{node}</div>
                  ))}
                </div>
              ) : (
                <React.Fragment key={row[0][0]}>{row[0][2]}</React.Fragment>
              ),
            )}
          </>
        )}
        {editing && hiddenCards.length > 0 && (
          <section className="panel home-edit-hidden">
            <strong>Hidden cards</strong>
            {hiddenCards.map(([id, label]) => (
              <div key={id}>
                <span>{label}</span>
                <button className="btn secondary" onClick={() => show(id)}>
                  Show
                </button>
              </div>
            ))}
          </section>
        )}
        {guest && (
          <p className="local-save-note">
            {p.simulated
              ? "Simulated adventure · Test save on this device"
              : "Local adventure · Saved on this device"}
          </p>
        )}
      </div>
    </section>
  );
}
