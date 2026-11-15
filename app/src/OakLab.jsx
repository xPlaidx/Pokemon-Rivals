import { InfoButton, TipPopup, useTip } from "./Tips";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  PROJECTS,
  PROJECT_TRACKS,
  PROJECT_BONUS,
  EXCHANGES,
  ITEMS,
  projectReady,
  projectAvailable,
  exchangeRemaining,
} from "../shared/items.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import { oakRequestViews } from "../shared/oak-requests.js";
import { shownRewards } from "../shared/rewards.js";
import { trainerLevel, badgeCount } from "../shared/trainer-progress.js";
import { SwipePage } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { IncubatorArt } from "./Eggs";
import RewardChips from "./RewardChips";
import { QuestCard } from "./ResearchJournal";
const SEEN_KEY = "rivals.exchangeSeen";
// Exchange items the player can currently buy from (hidden ones are locked
// behind a research project).
export function unlockedExchanges(p) {
  return Object.entries(EXCHANGES)
    .filter(([id, e]) => (!e.project || projectReady(p, e.project)) && !(id === "ticket" && p.simulated))
    .map(([id]) => id);
}
export function readSeenExchanges() {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY));
    return Array.isArray(seen) ? seen : null;
  } catch {
    return null;
  }
}
export function saveSeenExchanges(ids) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {}
}
// What a project needs, as chips that show whether each is met yet.
function needChips(p, g) {
  const level = p.simulated ? 999 : trainerLevel(p),
    caught = p.pokedex?.caught.length || 0;
  return [
    g.requires && { label: PROJECTS.find((x) => x.id === g.requires)?.name, met: projectReady(p, g.requires) },
    { label: `Lv. ${g.level}`, met: level >= g.level },
    g.badges && { label: `${g.badges} badge${g.badges > 1 ? "s" : ""}`, met: p.simulated || badgeCount(p) >= g.badges },
    g.dex && { label: `${g.dex} Pokédex`, met: p.simulated || caught >= g.dex },
    g.milestone && { label: MILESTONES.find((m) => m.id === g.milestone)?.title, met: p.simulated || milestoneReached(p, g.milestone) },
  ].filter(Boolean);
}
function NeedChips({ p, g }) {
  return (
    <ul className="need-chips">
      {needChips(p, g).map((c, i) => (
        <li key={i} data-met={c.met}>
          <Icon name={c.met ? "check" : "lock"} size={12} />
          {c.label}
        </li>
      ))}
    </ul>
  );
}
function timeLeft(ms) {
  const h = Math.max(1, Math.ceil(ms / 3600000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h left`;
}
// A project's picture: the incubator or the Day Care Lady where that is what it unlocks.
function ProjectIcon({ g, size }) {
  if (g.art === "incubator") return <IncubatorArt size={size + 8} />;
  if (g.art === "daycare")
    return <img src={`${import.meta.env.BASE_URL}emerald/daycare-lady.png`} alt="" width={Math.round(size * 0.8)} height={size} style={{ imageRendering: "pixelated", objectFit: "contain" }} />;
  return <ItemIcon id={g.icon} size={size} />;
}
function requestReward(r) {
  return [
    r.research && `${r.research} research`,
    r.great && `${r.great} Great Balls`,
    r.ultra && `${r.ultra} Ultra Balls`,
    r.master && `${r.master} Master Ball${r.master > 1 ? "s" : ""}`,
    r.egg && `${r.egg[0].toUpperCase() + r.egg.slice(1)} egg`,
    r.eggLuck && `Better egg odds`,
    r.incubator && `${r.incubator === 1 ? "Magma Armor" : "Flame Body"} incubators`,
    r.tickets && `${r.tickets} ticket${r.tickets > 1 ? "s" : ""}`,
    ...Object.entries(r.items || {}).map(([id, n]) => `${ITEMS[id]?.name || id}${n > 1 ? ` ×${n}` : ""}`),
  ]
    .filter(Boolean)
    .join(" · ");
}
// Professor Oak's small asks: two open at a time, one free skip a day.
function OakRequests({ player: p, busy, blocked, onBlocked, onRequest }) {
  const copy = JSON.parse(JSON.stringify(p));
  // A claimed request is finished: it leaves the list (its slot refills when it would have expired).
  const list = oakRequestViews(copy).filter((r) => !r.claimed);
  if (!list.length || !onRequest) return null;
  const act = (path, id) => (blocked ? onBlocked?.() : onRequest(path, id));
  return (
    <section className="oak-requests" aria-label="Oak's requests">
      <h2>Professor Oak's requests</h2>
      <p className="muted lab-section-note">Each lasts 3 days. One free skip a day.</p>
      {p.simulated && list.some((r) => !r.claimed && !r.done) && (
        <button className="btn secondary" disabled={busy} onClick={() => act("oak/simulate")}>
          Complete requests (test)
        </button>
      )}
      {list.map((r) => (
        <QuestCard
          key={r.id}
          art={<img className="chain-art" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="40" height="40" />}
          title={r.title}
          task={r.text}
          value={r.value}
          target={r.target}
          reward={r.reward}
          ready={r.done && !r.claimed}
          action={
            <div className="oak-request-actions">
              <span className="oak-time">{r.claimed ? "Claimed" : timeLeft(r.expiresAt - Date.now())}</span>
              {r.canSkip && !r.done && (
                <button className="btn secondary" disabled={busy} onClick={() => act("oak/skip", r.id)}>
                  Skip
                </button>
              )}
              {(r.done || r.claimed) && (
                <button
                  className={`btn primary${r.done && !r.claimed ? " claim-ready" : ""}`}
                  disabled={busy || r.claimed}
                  onClick={() => act("oak/claim", r.id)}
                >
                  {r.claimed ? "Claimed" : "Claim"}
                </button>
              )}
            </div>
          }
        />
      ))}
    </section>
  );
}
export default function OakLab({
  player: p,
  busy,
  blocked,
  onBlocked,
  onDonate,
  onRequest,
  onExchange,
  newExchanges = 0,
  freshProjects = [],
  onProjectsSeen,
  onExchangesSeen,
  exchangeRequest = 0,
  showExchange,
  setShowExchange,
}) {
  // Projects that opened since the player last looked keep a "New" badge for
  // this visit.
  const freshNow = useRef(freshProjects);
  useEffect(() => {
    onProjectsSeen?.();
  }, []);
  const [quantities, setQuantities] = useState({});
  // Controlled by the Research page when it provides the state, so its Back
  // button can close the exchange first.
  const [localExchange, setLocalExchange] = useState(!!exchangeRequest);
  const exchange = showExchange ?? localExchange;
  const labTip = useTip("oak-lab");
  const setExchange = setShowExchange ?? setLocalExchange;
  const [confirmBuy, setConfirmBuy] = useState(null);
  useEffect(() => {
    if (exchangeRequest) setExchange(true);
  }, [exchangeRequest]);
  // Items that were unseen when the exchange opened keep a green dot until
  // the player leaves it.
  const [fresh, setFresh] = useState([]);
  useEffect(() => {
    if (!exchange) {
      setFresh([]);
      return;
    }
    const seen = readSeenExchanges();
    if (seen) {
      const unseen = unlockedExchanges(p).filter((id) => !seen.includes(id));
      if (unseen.length) setFresh((f) => [...new Set([...f, ...unseen])]);
    }
    onExchangesSeen?.();
  }, [exchange, newExchanges]);
  const open = PROJECTS.filter(
    (g) => projectAvailable(p, g) && !projectReady(p, g.id),
  );
  const locked = PROJECTS.filter((g) => !projectAvailable(p, g));
  // What Oak suggests next: the open project closest to done, or else the nearest locked one.
  // The Next up card keeps its project while you work on it, even when another project's bar catches
  // up (so it does not swap between, say, the second and third incubator). It changes only when that
  // project is finished, or when you open the Lab again.
  const stuck = useRef(null);
  const bestOpen = [...open].sort((a, b) => (p.oak?.projects[b.id] || 0) / b.cost - (p.oak?.projects[a.id] || 0) / a.cost)[0];
  const next =
    open.find((g) => g.id === stuck.current) ||
    bestOpen ||
    [...locked].sort((a, b) => needChips(p, a).filter((c) => !c.met).length - needChips(p, b).filter((c) => !c.met).length || a.level - b.level)[0] ||
    null;
  stuck.current = next?.id ?? null;
  const contributions = (g) => {
    const funded = p.oak?.projects[g.id] || 0;
    return funded < g.cost ? (
      <div className="lab-contributions">
        {[50, 100, 250].map((n) => (
          <button
            key={n}
            className="btn secondary"
            aria-label={`Contribute ${n} to ${g.name}`}
            disabled={busy || p.research < Math.min(n, g.cost - funded)}
            onClick={async () => {
              if (blocked) return onBlocked?.();
              await onDonate({ id: g.id, amount: n });
            }}
          >
            +{n}
          </button>
        ))}
      </div>
    ) : null;
  };
  return (
    <SwipePage
      back={exchange ? () => setExchange(false) : null}
      gestureKey={exchange}
      className="oak-lab"
    >
      {!exchange ? (
        <>
          <header className="lab-intro">
            <h2 className="illustrated-objective">
              <img className="oak-portrait" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="48" height="48" />
              Professor Oak’s Lab
            </h2>
            <InfoButton onClick={labTip.show} label="How Oak's Lab works" />
          </header>
          <TipPopup
            tip={labTip}
            title="Professor Oak's Lab"
            points={[
              "Oak's requests last 3 days, with one free skip a day. Finish them for rewards.",
              "Research points fund projects that raise limits and unlock items.",
              "Some items have daily or weekly limits, and projects can raise them. Item stacks hold 99 (tickets 10).",
            ]}
          />
          <button className="btn secondary open-exchange" onClick={() => setExchange(true)}>
            <Icon name="bag" size={20} /> Supply Exchange
            {newExchanges > 0 && (
              <span className="exchange-new-badge" role="status">
                {newExchanges} new
              </span>
            )}
            <Icon name="chevron" size={16} />
          </button>
          <OakRequests player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onRequest={onRequest} />
          {next && (
            <section className="panel lab-next" aria-label="Next up">
            {freshNow.current.includes(next.id) && <span className="card-new-dot" role="status" aria-label="New research" />}
              <span className="quest-reward-label">Next up</span>
              <div className="lab-next-head">
                <ProjectIcon g={next} size={40} />
                <div>
                  <h3>{next.name}</h3>
                  <p className="muted">{next.text}</p>
                </div>
              </div>
              {projectAvailable(p, next) ? (
                <>
                  <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={next.cost} aria-valuenow={p.oak?.projects[next.id] || 0}>
                    <i style={{ width: `${Math.min(100, Math.round((100 * (p.oak?.projects[next.id] || 0)) / next.cost))}%` }} />
                  </div>
                  <p className="lab-next-count">
                    <b>{(p.oak?.projects[next.id] || 0).toLocaleString()}</b> / {next.cost.toLocaleString()} points
                  </p>
                  {(p.oak?.projects[next.id] || 0) >= next.cost && needChips(p, next).some((c) => !c.met) && (
                    <p className="muted lab-next-count">Fully funded. It finishes when the rest is met.</p>
                  )}
                  {needChips(p, next).some((c) => !c.met) && <NeedChips p={p} g={next} />}
                  {contributions(next)}
                </>
              ) : (
                <>
                  <NeedChips p={p} g={next} />
                </>
              )}
            </section>
          )}
          <h2 className="lab-section-title">Research projects</h2>
          <div className="lab-projects">
            {PROJECT_TRACKS.map((t) => {
              const list = t.ids.map((id) => PROJECTS.find((g) => g.id === id)).filter(Boolean),
                finished = list.filter((g) => projectReady(p, g.id)),
                openHere = list.filter((g) => projectAvailable(p, g) && !projectReady(p, g.id) && g.id !== next?.id),
                lockedHere = list.filter((g) => !projectAvailable(p, g) && g.id !== next?.id);
              return (
                <section className="lab-track" key={t.id} aria-label={t.name}>
                  <header>
                    <h3>{t.name}</h3>
                    <small>
                      {finished.length} of {list.length}
                    </small>
                  </header>
                  {finished.length > 0 && (
                    <ul className="lab-done">
                      {finished.map((g) => (
                        <li key={g.id}>
                          <Icon name="check" size={12} /> {g.name}
                        </li>
                      ))}
                    </ul>
                  )}
                  {openHere.map((g) => {
                    const funded = p.oak?.projects[g.id] || 0;
                    return (
                      <section className="panel lab-project" key={g.id}>
                        {freshNow.current.includes(g.id) && <span className="card-new-dot" role="status" aria-label="New research" />}
                        <div className="lab-project-head">
                          <ProjectIcon g={g} size={34} />
                          <div>
                            <h4>{g.name}</h4>
                            <p className="muted">{g.text}</p>
                          </div>
                          {freshNow.current.includes(g.id) && (
                            <span className="new-quest-badge" role="status">
                              New
                            </span>
                          )}
                        </div>
                        <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={g.cost} aria-valuenow={funded}>
                          <i style={{ width: `${Math.min(100, Math.round((100 * funded) / g.cost))}%` }} />
                        </div>
                        <p className="lab-next-count">
                          <b>{funded.toLocaleString()}</b> / {g.cost.toLocaleString()} points
                        </p>
                        {needChips(p, g).some((c) => !c.met) && <NeedChips p={p} g={g} />}
                        {contributions(g)}
                      </section>
                    );
                  })}
                  {lockedHere.length > 0 && !p.simulated && (
                    <details className="lab-locked">
                      <summary>{lockedHere.length} more unlock later</summary>
                      {lockedHere.map((g) => (
                        <div className="lab-project-locked" key={g.id}>
                          <ProjectIcon g={g} size={26} />
                          <div>
                            <strong>{g.name}</strong>
                            <NeedChips p={p} g={g} />
                          </div>
                        </div>
                      ))}
                    </details>
                  )}
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <header className="lab-exchange-heading">
            <h2>Supply Exchange</h2>
          </header>
          <div
            className="lab-exchanges"
          >
            {Object.entries(EXCHANGES)
              .filter(([id, e]) => (!e.project || projectReady(p, e.project)) && !(id === "ticket" && p.simulated))
              // Expedition Tickets and Rare Candy come first.
              .sort(([a], [b]) => {
                const rank = (id) => (id === "ticket" ? 0 : id === "rarecandy" ? 1 : 2);
                return rank(a) - rank(b);
              })
              .map(([id, e], index, list) => {
                const cap = id === "ticket" ? 10 : 99;
                const requested = quantities[id] || 1,
                  name =
                    { ultra: "Ultra Ball", master: "Master Ball", basic: "Poké Ball", great: "Great Ball", ticket: "Expedition Ticket" }[id] ||
                    ITEMS[id].name;
                const count =
                  id === "ticket"
                    ? p.tickets || 0
                    : id === "ultra"
                    ? (p.ultra || 0) + (p.idleExpedition?.ultra || 0)
                    : id === "master"
                    ? p.master || 0

                    : id === "basic"
                      ? p.balls || 0
                      : id === "great"
                        ? p.great || 0
                        : p.items?.[id] || 0;
                const remaining = exchangeRemaining(p, id);
                const max = Math.max(
                  0,
                  Math.min(
                    remaining,
                    cap - count,
                    Math.floor(p.research / e.cost),
                  ),
                );
                const reason =
                  count >= cap
                    ? id === "ticket"
                      ? "You hold the maximum 10"
                      : "Bag stack is full"
                    : !remaining
                      ? "Exchange limit reached"
                      : null;
                const quantity = Math.min(requested, Math.max(1, max));
                const cannotBuy =
                  p.research < e.cost * quantity ||
                  remaining < quantity ||
                  count + quantity > cap;
                return (
                  <React.Fragment key={id}>
                  <section className="panel lab-exchange" key={id} data-item-id={id}>
                    {fresh.includes(id) && (
                      <span
                        className="exchange-new-dot"
                        role="img"
                        aria-label={`New: ${name}`}
                      />
                    )}
                    <ItemIcon id={id} />
                    <div className="exchange-description">
                      <strong>{name}</strong>
                      <small>{e.cost * quantity} pts</small>
                      {reason && <small>{reason}</small>}
                      <div
                        className="quantity-stepper"
                        role="group"
                        aria-label={`${name} quantity`}
                      >
                        <button
                          className="icon-button"
                          aria-label={`Decrease ${name} quantity`}
                          disabled={busy || quantity <= 1}
                          onClick={() =>
                            setQuantities((q) => ({ ...q, [id]: quantity - 1 }))
                          }
                        >
                          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                            <path d="M2 6h8" />
                          </svg>
                        </button>
                        <output aria-label={`${name} quantity`}>
                          ×{quantity}
                        </output>
                        <button
                          className="icon-button"
                          aria-label={`Increase ${name} quantity`}
                          disabled={busy || quantity >= max}
                          onClick={() =>
                            setQuantities((q) => ({ ...q, [id]: quantity + 1 }))
                          }
                        >
                          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                            <path d="M2 6h8M6 2v8" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <button
                      className={`btn secondary${cannotBuy ? " cannot-buy" : ""}`}
                      disabled={busy || cannotBuy}
                      aria-label={`Buy ${name === "Ultra Ball" ? "Ultra Balls" : name}`}
                      onClick={() =>
                        blocked
                          ? onBlocked?.()
                          : setConfirmBuy({ id, quantity, name, cost: e.cost * quantity })
                      }
                    >
                      Buy
                    </button>
                  </section>
                  {/* A line between the two daily exchanges and everything else */}
                  {["ticket", "rarecandy"].includes(id) &&
                    !["ticket", "rarecandy"].includes(list[index + 1]?.[0]) && (
                      <div className="lab-exchange-divider" role="separator" />
                    )}
                  </React.Fragment>
                );
              })}
          </div>
        </>
      )}
      {confirmBuy &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmBuy(null);
            }}
          >
            <SwipePage
              back={() => setConfirmBuy(null)}
              className="panel modal buy-confirm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="buy-confirm-title"
            >
              <span className="eyebrow">CONFIRM EXCHANGE</span>
              <div className="buy-confirm-item">
                <ItemIcon id={confirmBuy.id} size={52} />
                <div>
                  <h2 id="buy-confirm-title">
                    {confirmBuy.name}
                    {confirmBuy.quantity > 1 ? ` ×${confirmBuy.quantity}` : ""}
                  </h2>
                  <p className="muted">
                    {p.simulated ? "Free in simulated accounts" : `${confirmBuy.cost} research points`}
                  </p>
                </div>
              </div>
              {!p.simulated && (
                <dl className="buy-confirm-balance">
                  <div>
                    <dt>Your research points</dt>
                    <dd>{(p.research || 0).toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>After this exchange</dt>
                    <dd>{Math.max(0, (p.research || 0) - confirmBuy.cost).toLocaleString()}</dd>
                  </div>
                </dl>
              )}
              <div className="button-row">
                <button
                  className="btn secondary"
                  autoFocus
                  onClick={() => setConfirmBuy(null)}
                >
                  Cancel
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => {
                    const { id, quantity } = confirmBuy;
                    setConfirmBuy(null);
                    onExchange(id, quantity);
                  }}
                >
                  Confirm
                </button>
              </div>
            </SwipePage>
          </div>,
          document.body,
        )}
    </SwipePage>
  );
}
