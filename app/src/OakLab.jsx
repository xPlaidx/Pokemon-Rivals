import { draftOf } from "./view-cache.js";
import { TMS, TM_LEVELS, tmId } from "../shared/mart-data.js";
import { InfoButton, TipPopup, useTip } from "./Tips";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  PROJECTS,
  PROJECT_TRACKS,
  PROJECT_BONUS,
  ITEMS,
  projectReady,
  projectAvailable,
  projectsFor,
} from "../shared/items.js";
import { MART, martLock } from "../shared/mart.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import { oakRequestViews } from "../shared/oak-requests.js";
import { shownRewards } from "../shared/rewards.js";
import { trainerLevel, badgeCount, badgeCountIn } from "../shared/trainer-progress.js";
import { SwipePage } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { IncubatorArt } from "./Eggs";
import RewardChips from "./RewardChips";
import { QuestCard } from "./ResearchJournal";
import FossilRevival from "./FossilRevival";
import LabFold from "./LabFold";
import { readHidden, setHidden } from "./lab-hidden";
const SEEN_KEY = "rivals.exchangeSeen";
// Poké Mart items the player can buy now (the rest are locked behind badges, level or a project).
export function unlockedExchanges(p) {
  return Object.keys(MART).filter((id) => !martLock(p, id) && !(id === "ticket" && p.simulated));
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
    g.badges && { label: `${g.badges} ${g.region ? `${g.region[0].toUpperCase()+g.region.slice(1)} ` : ""}badge${g.badges > 1 ? "s" : ""}`, met: p.simulated || (g.region ? badgeCountIn(p, g.region) : badgeCount(p)) >= g.badges },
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
function TMStock({project: g, player: p, named = false}) {
  if (!/^s?tm[123]$/.test(g.id)) return null;
  return <details className="tm-research-stock"><summary>{named ? `${g.name}: stock and Trainer levels` : "TM stock and Trainer levels"}</summary><ul>{TMS.filter(t => t[3] === g.id).sort((a,b) => TM_LEVELS[tmId(a[0])] - TM_LEVELS[tmId(b[0])]).map(([n]) => <li key={n}><span>{ITEMS[tmId(n)].name}</span><strong>{projectReady(p,g.id) && (p.simulated || trainerLevel(p) >= TM_LEVELS[tmId(n)]) ? "Available · " : ""}Lv. {TM_LEVELS[tmId(n)]}</strong></li>)}</ul></details>;
}
// A project's picture: the incubator or the Day Care Lady where that is what it unlocks.
function ProjectIcon({ g, size }) {
  if (g.art === "birch") return <img src={`${import.meta.env.BASE_URL}emerald/hoenn/birch.png`} alt="" width={size} height={size} style={{imageRendering:"pixelated",objectFit:"contain"}} />;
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
  const copy = draftOf(p);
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
  fieldContent,
  researchContent,
  busy,
  blocked,
  onBlocked,
  onDonate,
  onRequest,
  onOpenMart,
  newExchanges = 0,
  freshProjects = [],
  onProjectsSeen,
}) {
  // Projects that opened since the player last looked keep a "New" badge for
  // this visit.
  const freshNow = useRef(freshProjects);
  useEffect(() => {
    onProjectsSeen?.();
  }, []);
  const labTip = useTip("oak-lab");
  const visible = projectsFor(p);
  const [hidden, setHiddenIds] = useState(readHidden);
  const hide = (id, away) => setHiddenIds(setHidden(id, away));
  const open = visible.filter(
    (g) => projectAvailable(p, g) && !projectReady(p, g.id) && !hidden.includes(g.id),
  );
  const putAway = visible.filter((g) => hidden.includes(g.id) && !projectReady(p, g.id));
  const locked = visible.filter((g) => !projectAvailable(p, g));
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
  // Projects with points already in them are listed first, so what you're working on is never buried in its group.
  const working = open.filter((g) => (p.oak?.projects[g.id] || 0) > 0);
  const projectCard = (g) => {
    const funded = p.oak?.projects[g.id] || 0;
    return (
      <section className={`panel lab-project${freshNow.current.includes(g.id) ? " has-new-chip" : ""}`} key={g.id}>
        <div className="lab-project-head">
          <ProjectIcon g={g} size={34} />
          <div>
            <h4>{g.name}</h4>
            <p className="muted">{g.text}</p>
            <TMStock project={g} player={p} />
          </div>
          {freshNow.current.includes(g.id) && (
            <span className="new-quest-badge card-new-chip" role="status">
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
        <button type="button" className="lab-hide" aria-label={`Hide ${g.name}`} onClick={() => hide(g.id, true)}>
          Hide
        </button>
      </section>
    );
  };
  // A fossil to revive or collect keeps that section near the top; otherwise it waits below the projects.
  const fossilFirst = !!(p.fossils?.project || p.fossils?.held?.length);
  const fossils = <FossilRevival player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onRequest={onRequest} />;
  const researchedTMs = visible.filter((g) => /^s?tm[123]$/.test(g.id) && projectReady(p, g.id));
  return (
    <SwipePage back={null} className="oak-lab">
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
              "Research points fund projects. Finishing one puts new items on sale in the Poké Mart.",
              "You buy with Pokédollars, earned from battles, Oak's requests and battle goals.",
            ]}
          />
          {researchContent}
          {working.length > 0 && (
            <section className="lab-track lab-working" aria-label="Working on">
              <header>
                <h3>Working on</h3>
                <small>{working.length} {working.length === 1 ? "project" : "projects"}</small>
              </header>
              {working.map(projectCard)}
            </section>
          )}
          <OakRequests player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onRequest={onRequest} />
          {fossilFirst && fossils}
          <h2 className="lab-section-title illustrated-objective"><Icon name="research" size={36} />Research projects</h2>
          <div className="lab-projects">
            {PROJECT_TRACKS.map((t) => {
              const list = t.ids.map((id) => visible.find((g) => g.id === id)).filter(Boolean),
                finished = list.filter((g) => projectReady(p, g.id)),
                openHere = list.filter((g) => open.includes(g) && !working.includes(g)),
                lockedHere = list.filter((g) => !projectAvailable(p, g) && !hidden.includes(g.id));
              if (!list.length) return null; // Johto's track exists only once Johto is open
              if (!openHere.length && !lockedHere.length) return null; // a finished track moves to Completed projects below
              return (
                <LabFold
                  key={t.id}
                  id={t.id}
                  title={t.name}
                  count={`${finished.length} of ${list.length} done`}
                  isNew={openHere.some((g) => freshNow.current.includes(g.id))}
                  className="lab-track"
                >
                  {openHere.map(projectCard)}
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
                </LabFold>
              );
            })}
          </div>
          {putAway.length > 0 && (
            <LabFold id="hidden-projects" title="Hidden projects" count={`${putAway.length}`} closed className="panel lab-hidden">
              {putAway.map((g) => (
                <div className="lab-project-locked" key={g.id}>
                  <ProjectIcon g={g} size={26} />
                  <div>
                    <strong>{g.name}</strong>
                    <small className="muted">{(p.oak?.projects[g.id] || 0).toLocaleString()} / {g.cost.toLocaleString()} points</small>
                  </div>
                  <button type="button" className="btn secondary" aria-label={`Show ${g.name}`} onClick={() => hide(g.id, false)}>
                    Show
                  </button>
                </div>
              ))}
            </LabFold>
          )}
          {!fossilFirst && fossils}
          {researchedTMs.length > 0 && (
            <LabFold id="researched-tms" title="Researched TMs" closed className="panel researched-tms" label="Researched TM availability">
              <p className="muted">Research opens a batch. Individual TMs appear in the Pokémart as you reach their Trainer levels.</p>
              {researchedTMs.map((g) => <TMStock key={g.id} project={g} player={p} named />)}
            </LabFold>
          )}
          {fieldContent}
          {PROJECT_TRACKS.some((t) => t.ids.some((id) => visible.some((g) => g.id === id && projectReady(p, g.id)))) && (
            <LabFold
              id="completed"
              title="Completed projects"
              count={`${visible.filter((g) => projectReady(p, g.id)).length}`}
              closed
              className="panel lab-completed"
            >
              {PROJECT_TRACKS.map((t) => {
                const done = t.ids.map((id) => visible.find((g) => g.id === id)).filter((g) => g && projectReady(p, g.id));
                return done.length ? (
                  <div key={t.id}>
                    <small>{t.name}</small>
                    <ul className="lab-done">
                      {done.map((g) => (
                        <li key={g.id}>
                          <Icon name="check" size={12} /> {g.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })}
            </LabFold>
          )}
        </>
    </SwipePage>
  );
}
