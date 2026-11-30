import { draftOf } from "./view-cache.js";
import { nextReset, nextWeekReset } from "../shared/reset-clock.js";
import TabDot from "./TabDot";
import { QUEST_SPECIES } from "./quest-ready";
import { BackButton, SwipePage } from "./ui";
import React, { useEffect, useRef, useState } from "react";
import { ITEMS } from "../shared/items.js";
import { Sprite, FitSprite, Icon } from "./art";
import RewardChips from "./RewardChips";
import QuestArt from "./QuestArt";
import {
  legendaryQuestsFor,
  questGoals,
  legendaryGoals,
  permitStatus,
  hasCaughtLegend,
  cluesFound,
  cluesNeeded,
  chainViews,
  CHAINS,
} from "../shared/research-quests.js";
// Resets happen at midnight Central (Mondays for weekly); show that moment in the
// player's own timezone.
function resetLabel(period) {
  const next = new Date(period === "weekly" ? nextWeekReset() : nextReset());
  const time = next.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  if (period === "daily") return `at ${time}`;
  return `${next.toLocaleDateString([], { weekday: "long" })} at ${time}`;
}
// One quest: picture, title, task and count on top, a progress bar, then the reward as chips.
export function QuestCard({ elementId, art, title, task, value, target, reward, ready, extra, fresh, ariaLabel, action, tab }) {
  const shown = Math.min(value, target),
    pct = target ? Math.round((100 * shown) / target) : 0;
  return (
    <article className={`panel quest-card${fresh ? " has-new-chip" : ""}`} id={elementId} data-ready={ready} aria-label={ariaLabel}>
      {fresh && <span className="new-quest-badge card-new-chip" role="status">New</span>}
      <header className="quest-head">
        <span className="quest-art">{art}</span>
        <div className="quest-titles">
          <h2>
            {title}

          </h2>
          <p className="quest-task">{task}</p>
        </div>
        <span className="quest-count" aria-label={`${shown} of ${target}`}>
          <b>{shown}</b>/{target}
        </span>
      </header>
      {extra && <div className="quest-extra">{extra}</div>}
      <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={shown} aria-label={task}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="quest-reward">
        <span className="quest-reward-label">Reward</span>
        <RewardChips reward={reward} />
      </div>
      {action}
    </article>
  );
}
function Progress({ value, target, text }) {
  return (
    <div className="research-objective">
      <div>
        <span>{text}</span>
        <strong>
          {Math.min(value, target)}/{target}
        </strong>
      </div>
      <progress
        value={Math.min(value, target)}
        max={target}
        aria-label={text}
      />
    </div>
  );
}
export default function ResearchJournal({
  player,
  back,
  busy,
  blocked,
  onBlocked,
  onClaim,
  onClaimAll,
  onEncounter,
  onReroll,
  onSimulate,
  freshQuests = [],
  onQuestsSeen,
  initialTab = "daily",
  focusTarget = null,
  onFocusHandled,
}) {
  const [tab, setTab] = useState(initialTab);
  useEffect(() => {
    if (focusTarget) setTab(focusTarget.period);
  }, [focusTarget]);
  useEffect(() => {
    if (!focusTarget?.goal || tab !== focusTarget.period) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        document.getElementById(`journal-goal-${tab}-${focusTarget.goal}`)?.scrollIntoView({ block: "center", behavior: "instant" });
        onFocusHandled?.();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusTarget, tab]);
  // Quests that opened since the player last looked keep a "New" badge for
  // this visit.
  const freshNow = useRef(freshQuests);
  useEffect(() => {
    onQuestsSeen?.();
  }, []);
  // A category you have not opened this visit shows a green dot when it holds New objectives.
  const [visited, setVisited] = useState(() => new Set([initialTab]));
  useEffect(() => setVisited((v) => (v.has(tab) ? v : new Set(v).add(tab))), [tab]);
  const hasFresh = (id) => !visited.has(id) && freshNow.current.some((k) => k.startsWith(`${id}:`));
  const p = draftOf(player); // Rendering never mutates the saved player while calculating period views.
  const q = p.quests;
  if (!q) return null;
  const claimable = {
    daily: questGoals(p, "daily").filter(
      (g) => g.value >= g.target && !q.daily.claimed.includes(g.id),
    ).length,
    weekly: questGoals(p, "weekly").filter(
      (g) => g.value >= g.target && !q.weekly.claimed.includes(g.id),
    ).length,
    legendary: legendaryQuestsFor(p).filter(
      (l) =>
        q.legends[l.id].discovered &&
        q.legends[l.id].firstClaimed &&
        !hasCaughtLegend(p, l.id) &&
        !permitStatus(p, l.id),
    ).length,
  };
  // Everything Claim All will collect (legendary challenges are separate).
  // A chain can have several steps ready at once (they are claimed in order).
  const readyTotal = claimable.daily + claimable.weekly;
  return (
    <SwipePage
      back={back}
      className="research-journal"
    >
      <header className="subpage-heading">
        <BackButton label="Back to Home" onClick={back} />
        <h1 className="page-title">
          <Icon name="journal" size={26} />
          Journal
        </h1>
        {readyTotal > 0 && (
        <button
          className="btn primary journal-claim-all"
          disabled={busy || readyTotal === 0}
          onClick={() => (blocked ? onBlocked?.() : onClaimAll?.())}
        >
          Claim All ({readyTotal})
        </button>
        )}
      </header>
      {(tab === "daily" || tab === "weekly") && (
        <p className="research-reset">
          {tab === "daily" ? "Daily" : "Weekly"} objectives reset{" "}
          {resetLabel(tab)}.
          <br />
          Idle Expeditions count when results resolve.
        </p>
      )}
      {tab === "legendary" && (
        <p className="research-reset">
          Finish an investigation, then its research, and you can challenge
          the legendary. Once you have caught one, you can challenge it again
          for 1 ticket. Each catch slowly raises its own shiny chain.
        </p>
      )}
      <div className="segmented" role="group" aria-label="Research category">
        {["daily", "weekly", "legendary"].map((id) => (
          <button
            key={id}
            className={id === tab ? "active" : ""}
            aria-pressed={id === tab}
            onClick={() => setTab(id)}
          >
            <span className="tab-label">
              {id[0].toUpperCase() + id.slice(1)}
              {claimable[id] > 0 && (
                <span
                  className="claim-count"
                  aria-label={`${claimable[id]} ready to claim`}
                >
                  {claimable[id]}
                </span>
              )}
            </span>
            <TabDot show={id !== tab && hasFresh(id)} label="new objectives" />
          </button>
        ))}
      </div>
      {tab !== "legendary" ? (
        <>
          {p.simulated && (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() =>
                blocked ? onBlocked?.() : onSimulate({ period: tab })
              }
            >
              Complete objectives (test)
            </button>
          )}
          {questGoals(p, tab).every((goal) =>
            q[tab].claimed.includes(goal.id),
          ) && <p>All objectives claimed for this period.</p>}
          {questGoals(p, tab)
            .filter((goal) => !q[tab].claimed.includes(goal.id))
            .map((goal) => {
              const ready = goal.value >= goal.target;
              return (
                <QuestCard
                  key={`${q[tab].key}-${goal.id}`}
                  elementId={`journal-goal-${tab}-${goal.id}`}
                  art={<QuestArt id={goal.id} seed={`${tab}:${q[tab].key}`} />}
                  title={goal.title}
                  fresh={freshNow.current.includes(`${tab}:${goal.id}`)}
                  task={goal.text}
                  value={goal.value}
                  target={goal.target}
                  reward={goal.rewards}
                  ready={ready}
                  action={
                    !ready && tab === "daily" && !q.daily.rerolled ? (
                      <button
                        className="btn secondary quest-swap"
                        disabled={busy}
                        onClick={() => (blocked ? onBlocked?.() : onReroll?.({ key: q.daily.key, id: goal.id }))}
                      >
                        Swap objective · 1 free a day
                      </button>
                    ) : ready && (
                      <button
                        className="btn primary claim-ready"
                        disabled={busy}
                        onClick={() =>
                          blocked ? onBlocked?.() : onClaim({ period: tab, key: q[tab].key, id: goal.id })
                        }
                      >
                        Claim reward
                      </button>
                    )
                  }
                />
              );
            })}
        </>
      ) : (
        <>
          {legendaryQuestsFor(p).map((l) => {
            const s = q.legends[l.id],
              caught = hasCaughtLegend(p, l.id),
              status = permitStatus(p, l.id),
              goals = legendaryGoals(p, l.id);
            return (
              <article
                key={l.id}
                className="panel legendary-research"
                aria-label={`${l.species} research`}
              >
                <div className="legendary-heading">
                  <Sprite species={l.species} form={l.form} gender={l.gender} size={72} />
                  <div>
                    <h2>{l.species}</h2>
                    <p>{l.title}</p>
                    {l.region && <small>{{ johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" }[l.region]}{l.eventOnly ? " · Rivals event research" : ""}</small>}
                    <small>
                      {l.location} · Lv. {l.level}
                    </small>
                  </div>
                </div>
                {caught ? (
                  <div className="legendary-rematch">
                    <h3>Rematch</h3>
                    <p className="small">
                      Caught {s.caughtCount || 1} time{(s.caughtCount || 1) === 1 ? "" : "s"}. Challenge it again any time for 1 ticket.
                    </p>
                    <p className="small" data-testid={`legend-chain-${l.id}`}>
                      Shiny chain: {s.chain || 0} catch{(s.chain || 0) === 1 ? "" : "es"}
                    </p>
                    <p className="small muted">
                      Only catching {l.species} adds to the chain, and only catching its shiny resets it. Defeating it or hunting other Pokémon never does.
                    </p>
                    {status && <p className="small muted">{status}</p>}
                  </div>
                ) : !cluesFound(p, l, s) ? (
                  <>
                    <Progress text={`Clues found on idle expeditions in ${l.region ? l.region[0].toUpperCase() + l.region.slice(1) : "Kanto"}`} value={s.clues || 0} target={cluesNeeded(l)} />
                    <p className="small muted">An expedition that gets through 12 encounters brings back one clue, for one legendary at a time.</p>
                  </>
                ) : !s.discovered ? (
                  <p className="small muted">
                    {l.id === "mew"
                      ? "Explore 5 different Kanto locations to discover this."
                      : `Win or catch in a wild encounter at ${l.location} to discover this.`}
                  </p>
                ) : (
                  <>
                    <h3>
                      {s.firstClaimed
                        ? "Research objectives"
                        : "Investigation objectives"}
                    </h3>
                    {goals.map((g, i) => (
                      <Progress key={i} {...g} />
                    ))}
                    {s.firstClaimed && s.attempts > 0 && !s.caughtCount && (
                      <p className="small muted">
                        Retries open 24h after a failed attempt.
                      </p>
                    )}
                    {s.firstClaimed && status && (
                      <p className="small muted">{status}</p>
                    )}
                  </>
                )}
                {caught && (
                  <div className="legendary-permit">
                    <span>Caught</span>
                  </div>
                )}
                {p.simulated && (
                  <button
                    className="btn secondary"
                    disabled={busy}
                    onClick={() =>
                      blocked ? onBlocked?.() : onSimulate({ id: l.id })
                    }
                  >
                    Complete objectives (test)
                  </button>
                )}
                <button
                  className="btn primary"
                  disabled={busy || !!status || !p.tickets}
                  onClick={() => (blocked ? onBlocked?.() : onEncounter(l.id))}
                >
                  {caught ? "Rematch" : "Challenge"} {l.species} · 1 ticket
                </button>
              </article>
            );
          })}
        </>
      )}
    </SwipePage>
  );
}
