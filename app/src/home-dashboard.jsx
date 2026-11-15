import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { ITEMS } from "../shared/items.js";
import { ItemIcon } from "./item-art";
import { questGoals, chainViews } from "../shared/research-quests.js";
import { Sprite, FitSprite, Icon, TrainerPic } from "./art";
import QuestArt from "./QuestArt";
import { pickGuide } from "../shared/guide.js";
import { readLearning, noteShown, noteTap, snoozeCard, daysAway } from "./guide-learning";
import { readyGoals } from "./quest-ready";
import { areaFor } from "../shared/expeditions.js";
import { conditionLater } from "../shared/condition.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import { chainCountFor } from "../shared/trainer-actions.js";
import { trainerLevel, trainerThreshold, newAreas } from "../shared/trainer-progress.js";
import { CountUp } from "./premium";
import { PartyCard } from "./PartyCard";
import { FriendAvatar } from "./Friends";
function JournalCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const date = new Date(now),
    tomorrow = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 1,
    ),
    week = new Date(tomorrow);
  week.setUTCDate(week.getUTCDate() + ((8 - week.getUTCDay()) % 7));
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
      <span>
        Daily <b>{format(tomorrow)}</b>
      </span>
      <span>
        Weekly <b>{format(+week)}</b>
      </span>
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

function IdleActivity({ session, onOpen }) {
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
    <button
      className="panel home-idle-card home-activity-card"
      aria-label="Progress Summary"
      onClick={onOpen}
    >
      <span className="home-card-label">
        <Icon name="explore" size={20} /> Idle expedition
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
              <Sprite key={i} species={e.species} shiny={e.shiny} size={32} />
            ))}
            {caught.length > 8 && <em>+{caught.length - 8}</em>}
          </span>
        )}
      </span>
    </button>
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
export function BagFavorites({ p, onItems, onItem, edit = false }) {
  const key = `rivals.home-supplies.v1:${p.trainerId || p.name}`;
  const [slots, setSlots] = useState(() => {
      try {
        const s = JSON.parse(localStorage.getItem(key));
        if (
          Array.isArray(s) &&
          s.length === 3 &&
          new Set(s).size === 3 &&
          s.every((id) => CORE[id] || ITEMS[id])
        )
          return s;
      } catch {}
      return DEFAULT_SLOTS;
    }),
    [customizing, setCustomizing] = useState(false);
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
      .filter(([id]) => p.simulated || p.items?.[id] > 0 || slots.includes(id))
      .map(([id, c]) => [id, c.name]),
  ];
  const icon = (id) =>
    CORE[id]?.file ? (
      <img
        src={`${import.meta.env.BASE_URL}emerald/items/${CORE[id].file}.png`}
        width="30"
        height="30"
        alt=""
      />
    ) : (
      <ItemIcon id={CORE[id]?.item || id} size={30} />
    );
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
          <span className="bag-grid">
            {slots.map((id) => (
              <button
                className="bag-item"
                key={id}
                aria-label={`Open ${CORE[id]?.name || ITEMS[id]?.name} in bag`}
                onClick={() => onItem ? onItem(id) : onItems()}
              >
                {icon(id)}
                <span>{CORE[id]?.name || ITEMS[id]?.name}</span>
                <b>×{(CORE[id]?.item ? p.items?.[CORE[id].item] : CORE[id] ? p[CORE[id].field] : p.items?.[id]) || 0}</b>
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
  ["ready", "Ready"],
  ["next", "Up Next"],
  ["party", "Party"],
  ["idle", "Idle expedition"],
  ["research", "Research and Journal"],
  ["goals", "Goals"],
  ["chain", "Shiny Chain"],
  ["bag", "Bag shortcuts"],
];
function loadLayout() {
  try {
    const s = JSON.parse(localStorage.getItem(HOME_KEY) || "{}");
    return {
      order: Array.isArray(s.order) ? s.order.map((id) => (id === "cap" ? "next" : id)) : [],
      hidden: Array.isArray(s.hidden) ? s.hidden.map((id) => (id === "cap" ? "next" : id)) : [],
    };
  } catch {
    return { order: [], hidden: [] };
  }
}
const copyOf = (x) => JSON.parse(JSON.stringify(x));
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
  const top = Math.max(0, ...p.party.map((c) => c.level)),
    capped = card.cap && top >= card.cap.cap,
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
              <Sprite species={card.species} size={52} />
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
            <button type="button" className="btn primary" disabled={busy} onClick={() => onAccept(r)}>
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
export function HomeDashboard({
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
  onGoals,
  onNext,
  onSafari,
  onResearch,
  onQuests,
  onIdle,
  onItems,
  onItem,
  onParty,
  onPokemon,
  onResumeEncounter,
}) {
  const chain = chainCountFor(p),
    team = p.teamIds
      .map((id) => p.party.find((c) => c.id === id))
      .filter(Boolean);
  const ready = useMemo(() => readyGoals(p).length, [p.quests]);
  const [layout, setLayout] = useState(loadLayout);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(t);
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
  const idleResults = p.idleSummary && !p.idleSummary.acknowledged && !p.idleExpedition;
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
      text: p.safari.ended ? "See what you found" : `${p.safari.searches} searches · ${p.safari.balls} balls left`,
      action: p.safari.ended ? "View" : "Resume",
      onClick: onSafari,
    },
    ready > 0 && {
      id: "quests",
      icon: "gift",
      title: ready === 1 ? "1 quest reward" : `${ready} quest rewards`,
      text: "Daily and weekly",
      action: "Claim",
      onClick: () => onQuests(readyGoals(p)[0]?.period === "weekly" ? "weekly" : "daily"),
    },
  ].filter(Boolean);
  const cardNodes = {
    ready: readyRows.length ? <ReadyCard rows={readyRows} /> : null,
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
                  onClick={c ? () => onPokemon(c) : onParty}
                  aria-label={
                    c
                      ? `${c.nickname || c.species}, level ${c.level}, ${down ? "fainted" : `${hp} of ${maxhp} HP`}`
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
                      <Sprite species={c.species} shiny={c.shiny} size={39} />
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
        {p.idleExpedition && (
          <IdleActivity session={p.idleExpedition} onOpen={onIdle} />
        )}
      </>
    ),
    research: (
        <div className="home-research-row">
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
            {newExchanges + newLab > 0 && (
              <span
                className="card-new-dot"
                role="status"
                aria-label={`${newExchanges + newLab} new in research`}
              />
            )}
            <div className="research-card-body">
              <strong>
                {p.simulated ? "∞" : <CountUp value={p.research || 0} duration={650} />}{" "}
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
          <button
            className="panel home-quests-link"
            aria-label="Open research quests"
            onClick={() => onQuests("daily")}
          >
            <span className="home-card-label">
              <Icon name="journal" size={20} />
              Journal
              <Icon className="home-disclosure" name="chevron" size={16} />
            </span>
            {ready > 0 ? (
              <span className="journal-ready">
                {ready} {ready === 1 ? "reward" : "rewards"} ready
              </span>
            ) : null}
            {(newQuests > 0 || ready > 0) && (
              <span
                className="card-new-dot"
                role="status"
                aria-label={ready > 0 ? `${ready} reward${ready === 1 ? "" : "s"} ready` : `${newQuests} new quest${newQuests === 1 ? "" : "s"}`}
              />
            )}
            <JournalCountdown />
          </button>
        </div>
    ),
    goals: (() => {
      const list = chainViews(copyOf(p)),
        ready = list.filter((c) => c.ready).length,
        open = list.filter((c) => !c.done),
        show = [...open.filter((c) => c.ready), ...open.filter((c) => !c.ready)].slice(0, 2),
        chainsDone = list.filter((c) => c.done).length,
        mDone = MILESTONES.filter((m) => milestoneReached(p, m.id)).length;
      return (
        <section className="panel home-party-card home-activity-card home-goals" aria-label="Goals">
          <button type="button" className="home-card-label" aria-label="Open goals" onClick={() => onGoals()}>
            <Icon name="check" size={20} />
            Goals
            {ready > 0 && (
              <span className="journal-ready">
                {ready} ready
                <span className="card-new-dot" aria-hidden="true" />
              </span>
            )}
            <Icon className="home-disclosure" name="chevron" size={16} />
          </button>
          <span className="home-goals-list">
            {show.map((c) => (
              <button type="button" className="home-goal-row" key={c.id} data-ready={c.ready} onClick={() => onGoals(c.id)} aria-label={`${c.title}: ${c.text}`}>
                <span className="home-goal-art">
                  <QuestArt id={c.id} size={48} pad={7} />
                </span>
                <span className="home-goal-text">
                  <strong>{c.title}</strong>
                  <small>{c.text}</small>
                  <span className="home-goal-bar">
                    <i style={{ width: `${Math.min(100, Math.round((100 * Math.min(c.value, c.target)) / c.target))}%` }} />
                  </span>
                </span>
                <b className="home-goal-count">
                  {Math.min(c.value, c.target)}/{c.target}
                </b>
              </button>
            ))}
            {!show.length && <span className="home-goals-empty">All chains complete</span>}
          </span>
          <span className="home-goals-foot">
            Chains {chainsDone}/{list.length} · Milestones {mDone}/{MILESTONES.length}
          </span>
        </section>
      );
    })(),
    chain: (
        <button
          className="panel home-party-card home-activity-card home-chain"
          aria-label="Shiny Chain"
          onClick={onChain}
        >
          <span className="home-card-label">
            <Icon name="shiny" size={20} />
            Shiny Chain
            <Icon className="home-disclosure" name="chevron" size={16} />
          </span>
          <span className="home-chain-detail">
            {p.huntTarget && <Sprite species={p.huntTarget} shiny size={40} />}
            <strong>{p.huntTarget || "Choose your Pokémon"}</strong>
            <strong className="home-chain-count">
              {chain} <small>caught</small>
            </strong>
          </span>
        </button>
    ),
    bag: <BagFavorites p={p} onItems={onItems} onItem={onItem} />,
  };
  const known = HOME_CARDS.map(([id]) => id);
  const sequence = [
    ...layout.order.filter((id) => known.includes(id)),
    ...known.filter((id) => !layout.order.includes(id)),
  ];
  const labels = Object.fromEntries(HOME_CARDS);
  const hasContent = (id) => {
    const n = cardNodes[id];
    if (id === "idle") return !!p.idleExpedition;
    return !!n;
  };
  const ordered = sequence
    .filter((id) => hasContent(id) && (editing || !layout.hidden.includes(id)))
    .filter((id) => !editing || !layout.hidden.includes(id))
    .map((id) => [id, labels[id], cardNodes[id]]);
  const hiddenCards = sequence
    .filter((id) => layout.hidden.includes(id))
    .map((id) => [id, labels[id]]);
  const reorder = (from, to) => {
    const ids = ordered.map((x) => x[0]);
    if (to < 0 || to >= ids.length || from === to) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    const rest = sequence.filter((x) => !ids.includes(x));
    saveLayout({ ...layout, order: [...ids, ...rest] });
  };
  const hide = (id) =>
    saveLayout({ order: sequence, hidden: [...layout.hidden, id] });
  const show = (id) =>
    saveLayout({ order: sequence, hidden: layout.hidden.filter((x) => x !== id) });
  return (
    <section className="iphone-home">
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
                species={p.encounter.species}
                shiny={p.encounter.shiny}
                size={32}
              />
              <span>Resume</span>
              <Icon name="chevron" size={16} />
            </button>
          )}
        </div>
        {editing && (
          <div className="home-edit-banner" role="status">
            <span>
              <strong>Customize Home</strong>
              <small>Hold and drag a card to move it, or hide ones you don't want.</small>
            </span>
            <button className="btn secondary" onClick={() => saveLayout({ order: [], hidden: [] })}>
              Reset
            </button>
            <button className="btn" onClick={onEditDone}>
              Done
            </button>
          </div>
        )}
        {editing ? (
          <div className="home-edit-list">
            {ordered.map(([id, label, node], pos) => (
              <PartyCard
                key={id}
                index={pos}
                enabled
                onMove={reorder}
                list=".home-edit-list"
                entryClass="home-edit-entry"
                cardClass="home-edit-item"
                as="div"
              >
                <div className="home-edit-controls">
                  <span className="home-edit-grip" aria-hidden="true">
                    <i /><i /><i /><i /><i /><i />
                  </span>
                  <strong>{label}</strong>
                  <button aria-label={`Hide ${label}`} onClick={() => hide(id)}>
                    <Icon name="eyeoff" size={18} />
                  </button>
                </div>
                <div className="home-edit-preview" aria-hidden="true">{node}</div>
              </PartyCard>
            ))}
          </div>
        ) : (
          <>
            {battleRequests.length > 0 && !guest && !p.simulated && (
              <BattleRequests requests={battleRequests} busy={busy} onAccept={onAcceptBattle} onDecline={onDeclineBattle} />
            )}
            {ordered.map(([id, , node]) => <React.Fragment key={id}>{node}</React.Fragment>)}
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
              : "Guest adventure · Saved on this device"}
          </p>
        )}
      </div>
    </section>
  );
}
