import { allSpeciesResearch, allAreaMastery } from "../shared/field-research.js";
import { draftOf } from "./view-cache.js";
import AreaQuests from "./AreaQuests";
import React, { useEffect, useRef } from "react";
import { BackButton, SwipePage } from "./ui";
import { FitSprite, Icon } from "./art";
import { chainViews, CHAINS } from "../shared/research-quests.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import { QuestCard } from "./ResearchJournal";
import QuestArt from "./QuestArt";
import { FieldResearchSummary } from "./FieldResearch";

// Long-term goals that never reset: Oak's chains and the one-time milestones.
export default function Goals({ focusId, player, back, busy, blocked, onBlocked, onClaim, onClaimAll, onAreaQuest, onSimulate, onField, freshQuests = [], onQuestsSeen }) {
  const freshNow = useRef(freshQuests);
  useEffect(() => {
    onQuestsSeen?.();
    // Arriving from a goal on Home: scroll to that goal and flash it.
    if (!focusId) return;
    // The page scrolls itself to the top when it opens, so scroll after that. The goal is placed just
    // below whatever sticks to the top of the screen (the app bar and the page heading), measured on the
    // device, so its top edge is never hidden.
    const go = (flash) => {
      const el = document.getElementById(`goal-${focusId}`);
      if (!el) return;
      const covered = [...document.querySelectorAll("header, .subpage-heading")]
        .filter((h) => ["sticky", "fixed"].includes(getComputedStyle(h).position))
        .reduce((low, h) => Math.max(low, h.getBoundingClientRect().bottom), 0);
      window.scrollBy(0, el.getBoundingClientRect().top - covered - 14);
      if (flash) {
        el.classList.add("quest-flash");
        setTimeout(() => el.classList.remove("quest-flash"), 1800);
      }
    };
    const t1 = setTimeout(() => go(false), 120),
      t2 = setTimeout(() => go(true), 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);
  const p = draftOf(player);
  const chains = chainViews(p);
  // A chain can have several steps ready at once (they are claimed in order).
  const readySteps = chains.reduce((n, c) => {
    const def = CHAINS.find((x) => x.id === c.id);
    return n + def.steps.filter((st, i) => i >= c.claimed && c.value >= st.target).length;
  }, 0);
  const fieldReady = [...allSpeciesResearch(p), ...allAreaMastery(p)].reduce((n, v) => n + v.ready, 0);
  const art = (c) => <QuestArt id={c.id} />;
  const claimField = (path) => (blocked ? onBlocked?.() : onField?.(path, {}));
  // Ordinary chains first, then the long-haul goals under their own heading.
  const ordered = [...chains.filter((c) => !c.long), ...chains.filter((c) => c.long)];
  const firstLong = ordered.find((c) => c.long)?.id;
  const done = MILESTONES.filter((m) => milestoneReached(p, m.id)).length;
  return (
    <SwipePage back={back} className="goals-page">
      <header className="subpage-heading">
        <BackButton label="Back to Home" onClick={back} />
        <h1 className="page-title">
          <Icon name="check" size={26} />
          Goals
        </h1>
        {readySteps + fieldReady > 0 && (
          <button className="btn primary journal-claim-all" disabled={busy} onClick={() => (blocked ? onBlocked?.() : onClaimAll?.())}>
            Claim All ({readySteps + fieldReady})
          </button>
        )}
      </header>
      <p className="research-reset">Long-term goals. They never reset.</p>
      <AreaQuests player={p} busy={busy} blocked={blocked || !!p.gymRun?.active || !!p.leagueRun?.active} onClaim={onAreaQuest} />
      <FieldResearchSummary player={p} busy={busy} onSpecies={() => claimField("species-research/claim")} onAreas={() => claimField("area-mastery/claim")} />
      <h2 className="goals-section">Chains</h2>
      {p.simulated && (
        <button className="btn secondary" disabled={busy} onClick={() => (blocked ? onBlocked?.() : onSimulate({ period: "chain" }))}>
          Complete chain steps (test)
        </button>
      )}
      {ordered.map((c) => (
        <React.Fragment key={c.id}>
        {c.id === firstLong && (
          <>
            <h2 className="goals-section">Long haul</h2>
            <p className="research-reset">For the long run: these take one or two regions. More appear as new regions open.</p>
          </>
        )}
        {c.done ? (
          <article className="panel quest-card quest-done" id={`goal-${c.id}`} key={c.id} aria-label={`${c.title} chain`}>
            <header className="quest-head">
              <span className="quest-art">{art(c)}</span>
              <div className="quest-titles">
                <h2>{c.title}</h2>
                <p className="quest-task">Chain complete.</p>
              </div>
            </header>
          </article>
        ) : (
          <QuestCard
            key={c.id}
            elementId={`goal-${c.id}`}
            ariaLabel={`${c.title} chain`}
            art={art(c)}
            title={c.title}
            fresh={freshNow.current.includes(`chain:${c.id}`)}
            extra={
              <>
                <p className="quest-blurb">{c.blurb}</p>
                <span className="chain-steps" aria-label={`Step ${Math.min(c.claimed + 1, c.total)} of ${c.total}`}>
                  {Array.from({ length: c.total }, (_, i) => (
                    <i key={i} data-done={i < c.claimed} />
                  ))}
                </span>
              </>
            }
            task={c.text}
            value={c.value}
            target={c.target}
            reward={c.rewards}
            ready={c.ready}
            action={
              c.ready && (
                <button className="btn primary claim-ready" disabled={busy} onClick={() => (blocked ? onBlocked?.() : onClaim({ period: "chain", id: c.id }))}>
                  Claim reward
                </button>
              )
            }
          />
        )}
        </React.Fragment>
      ))}
      {(
        <>
          <h2 className="goals-section">
            Milestones <small>{done} of {MILESTONES.length}</small>
          </h2>
          <div className="goals-milestones">
            {MILESTONES.map((m) => {
              const reached = milestoneReached(p, m.id);
              return (
                <div className="goals-milestone" data-done={reached} key={m.id}>
                  <span className="goals-milestone-mark">
                    <Icon name={reached ? "check" : "lock"} size={16} />
                  </span>
                  <span>
                    <strong>{m.title}</strong>
                    <small>{m.text}</small>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </SwipePage>
  );
}
