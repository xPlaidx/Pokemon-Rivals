import { draftOf } from "./view-cache.js";
import { nextReset, nextWeekReset } from "../shared/reset-clock.js";
import TabDot from "./TabDot";
import { QUEST_SPECIES } from "./quest-ready";
import { SwipePage } from "./ui";
import { ObjectiveHeader, ObjIntro, ObjEmpty, ProgressOverview, ProgressTabs, ProgressSearch, ProgressSection } from "./Objectives";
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
// Match the live reset countdown used by Special Orders. Weekly periods
// include days; a long DST day retains all 25 hours.
function JournalResetCountdown({period,onReset}) {
  const [now,setNow]=useState(()=>Date.now());
  const resetRef=useRef(onReset);
  resetRef.current=onReset;
  useEffect(()=>{
    const deadline=period==="weekly"?nextWeekReset:nextReset;
    let previous=deadline(Date.now());
    const refresh=()=>{
      const current=Date.now(), next=deadline(current);
      if(next!==previous){previous=next;resetRef.current?.();}
      setNow(current);
    };
    refresh();
    const timer=setInterval(refresh,1000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[period]);
  const reset=period==="weekly"?nextWeekReset(now):nextReset(now);
  const seconds=Math.max(0,Math.ceil((reset-now)/1000));
  const days=period==="weekly"?Math.floor(seconds/86400):0;
  const remaining=[Math.floor(seconds/3600)-days*24,Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
  return <span className="journal-reset-countdown" role="timer" aria-live="off">Resets in <strong>{days?`${days}d `:""}{remaining}</strong></span>;
}
// One quest: picture, title, task and count on top, a progress bar, then the reward as chips.
export function QuestCard({ elementId, art, title, task, value, target, reward, ready, extra, fresh, ariaLabel, action, tab }) {
  const shown = Math.min(value, target),
    pct = target ? Math.round((100 * shown) / target) : 0;
  return (
    <article className={`panel quest-card${fresh ? " has-new-chip" : ""}`} id={elementId} data-ready={ready} data-large-goal={target >= 1000 || undefined} aria-label={ariaLabel}>
      {fresh && <span className="new-quest-badge card-new-chip" role="status">New</span>}
      <header className="quest-head">
        <span className="quest-art">{art}</span>
        <div className="quest-titles">
          <h2>
            {title}{fresh&&<span className="progress-inline-new new-quest-badge">New</span>}
          </h2>
          <p className="quest-task">{task}</p>
        </div>
        <span className="quest-count" aria-label={`${shown} of ${target}`}>
          <b>{shown.toLocaleString()}</b>/{target.toLocaleString()}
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
// The one-time explainer for legendary shiny chains. Remembered on this device (like the Hunt Mode intro), and the
// info button on the Legendary tab opens it again.
export const LEGEND_INTRO_KEY = "rivals.legendChainIntroSeen";
function LegendChainIntro({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} className="panel modal" role="dialog" aria-modal="true" aria-labelledby="legend-intro-title">
        <span className="eyebrow">SHINY LEGENDARIES</span>
        <h2 id="legend-intro-title">How legendary shiny chains work</h2>
        <ul className="hunt-intro-list">
          <li>Every legendary has its own chain, shown on its card once you have caught it.</li>
          <li>Each catch adds one to that chain. Defeating it, running, or hunting other Pokémon never changes it.</li>
          <li>The longer the chain, the better your shiny chances. A Shiny Charm boosts them further.</li>
          <li>Catching its shiny resets the chain to 0.</li>
          <li>Rematch any caught legendary for 1 ticket.</li>
        </ul>
        <div className="button-row">
          <button className="btn primary" autoFocus onClick={onClose}>Got it</button>
        </div>
      </SwipePage>
    </div>
  );
}
function Progress({ value, target, text }) {
  const shown = Math.min(value, target);
  return (
    <div className="research-objective">
      <div>
        <span>{text}</span>
        <strong>
          {shown}/{target}
        </strong>
      </div>
      <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={shown} aria-label={text}>
        <i style={{ width: `${target ? Math.round((100 * shown) / target) : 0}%` }} />
      </div>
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
  const [,refreshPeriod]=useState(0);
  const [query,setQuery]=useState(""), [region,setRegion]=useState("all"), [legendFilter,setLegendFilter]=useState("all");
  const changeTab=id=>{setTab(id);setQuery("");setRegion("all");setLegendFilter("all")};

  const [legendIntro, setLegendIntro] = useState(false);
  const closeLegendIntro = () => {
    setLegendIntro(false);
    try {
      localStorage.setItem(LEGEND_INTRO_KEY, "1");
    } catch {}
  };
  // First time the Legendary tab opens, explain the chains once.
  useEffect(() => {
    if (tab !== "legendary") return;
    try {
      if (!localStorage.getItem(LEGEND_INTRO_KEY)) setLegendIntro(true);
    } catch {}
  }, [tab]);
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
  const legendaryList=legendaryQuestsFor(p).filter(l=>(region==="all"||(l.region||"kanto")===region)&&(!query.trim()||l.species.toLowerCase().includes(query.trim().toLowerCase()))&&(legendFilter==="all"||(legendFilter==="caught")===hasCaughtLegend(p,l.id))).sort((a,b)=>Number(hasCaughtLegend(p,a.id))-Number(hasCaughtLegend(p,b.id)));
  return (
    <SwipePage
      back={back}
      className="research-journal objectives-page objective-redesign"
    >
      <ObjectiveHeader
        icon="journal"
        title="Journal"
        back={back}
        action={
          readyTotal > 0 && (
            <button
              className="btn primary journal-claim-all"
              disabled={busy || readyTotal === 0}
              onClick={() => onClaimAll?.()}
            >
              Claim All ({readyTotal})
            </button>
          )
        }
      />
      <ProgressTabs label="Research category" value={tab} onChange={changeTab} options={[["daily","Daily",claimable.daily,tab!=="daily"&&hasFresh("daily")],["weekly","Weekly",claimable.weekly,tab!=="weekly"&&hasFresh("weekly")],["legendary","Legendary",claimable.legendary,tab!=="legendary"&&hasFresh("legendary")]]}/>
      {tab==="legendary" ? <>
        <ProgressOverview metrics={[["Investigations",legendaryQuestsFor(p).filter(l=>!hasCaughtLegend(p,l.id)).length],["Caught",legendaryQuestsFor(p).filter(l=>hasCaughtLegend(p,l.id)).length],["Ready",claimable.legendary,true]]} note="Revisit caught legendaries for shiny chains."><button type="button" className="icon-button journal-chain-info" aria-label="How shiny chains work" onClick={()=>setLegendIntro(true)}><Icon name="info" size={18}/></button></ProgressOverview>
        <ProgressSearch placeholder="Search Pokémon" value={query} onChange={setQuery} filter={region} onFilter={setRegion} filterLabel="Legendary region" options={[["all","All regions"],["kanto","Kanto"],["johto","Johto"],["hoenn","Hoenn"],["sinnoh","Sinnoh"]]}/>
        <ProgressTabs label="Legendary status" value={legendFilter} onChange={setLegendFilter} options={[["all","All"],["uncaught","Investigations"],["caught","Caught"]]}/>
      </> : <ProgressOverview metrics={[["Ready",claimable[tab],true],["In progress",questGoals(p,tab).filter(g=>g.value<g.target&&!q[tab].claimed.includes(g.id)).length],["Claimed",questGoals(p,tab).filter(g=>q[tab].claimed.includes(g.id)).length]]} note={<><JournalResetCountdown period={tab} onReset={()=>refreshPeriod(v=>v+1)}/>{tab==="daily"&&!q.daily.rerolled&&<span>· 1 free swap</span>}</>}/>}
      {legendIntro && <LegendChainIntro onClose={closeLegendIntro} />}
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
          ) && (
            <ObjEmpty title="All objectives claimed">Nice work. New objectives arrive at the next reset.</ObjEmpty>
          )}
          <ProgressSection title="Objectives" count={questGoals(p,tab).filter(g=>!q[tab].claimed.includes(g.id)).length}>
          {questGoals(p, tab)
            .filter((goal) => !q[tab].claimed.includes(goal.id))
            .sort((a,b)=>Number(b.value>=b.target)-Number(a.value>=a.target))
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
                        onClick={() => onReroll?.({ key: q.daily.key, id: goal.id })}
                      >
                        Swap objective
                      </button>
                    ) : ready && (
                      <button
                        className="btn primary claim-ready"
                        disabled={busy}
                        onClick={() => onClaim({ period: tab, key: q[tab].key, id: goal.id })}
                      >
                        Claim reward
                      </button>
                    )
                  }
                />
              );
            })}
          </ProgressSection>
          {questGoals(p,tab).some(g=>q[tab].claimed.includes(g.id))&&<details className="progress-claimed"><summary>Claimed objectives <b>{questGoals(p,tab).filter(g=>q[tab].claimed.includes(g.id)).length}</b></summary>{questGoals(p,tab).filter(g=>q[tab].claimed.includes(g.id)).map(g=><article key={g.id} className="panel quest-card quest-done"><header className="quest-head"><span className="quest-art"><QuestArt id={g.id} seed={`${tab}:${q[tab].key}`}/></span><div className="quest-titles"><h2>{g.title}</h2><p className="quest-task">Reward claimed</p></div><Icon name="check" size={20}/></header></article>)}</details>}
        </>
      ) : (
        <>
          {!legendaryList.length&&<ObjEmpty icon="search" title="No matching Pokémon">Try another name or filter.</ObjEmpty>}
          {legendaryList.map((l) => {
            const s = q.legends[l.id],
              caught = hasCaughtLegend(p, l.id),
              status = permitStatus(p, l.id),
              goals = legendaryGoals(p, l.id);
            return (
              <article
                key={l.id}
                className="panel quest-card legendary-research"
                aria-label={`${l.species} research`}
              >
                <div className="legendary-heading">
                  <span className="quest-art"><Sprite species={l.species} form={l.form} gender={l.gender} size={56} /></span>
                  <div className="legendary-name">
                    <h2>{l.species}</h2><small className="legend-region">{(l.region||"kanto")[0].toUpperCase()+(l.region||"kanto").slice(1)} · {caught?"Caught":"Investigation"}</small>
                  </div>
                  {caught && <strong className="legendary-chain legendary-chain-pill" data-testid={`legend-chain-${l.id}`}>Shiny Chain: {s.chain || 0}</strong>}
                </div>
                {!caught && !cluesFound(p, l, s) ? (
                  <Progress text={`Clues from idle expeditions in ${l.region ? l.region[0].toUpperCase() + l.region.slice(1) : "Kanto"}`} value={s.clues || 0} target={cluesNeeded(l)} />
                ) : !caught && !s.discovered ? (
                  <p className="small muted">
                    {l.id === "mew"
                      ? "Explore 5 different Kanto locations to discover this."
                      : `Win or catch in a wild encounter at ${l.location}.`}
                  </p>
                ) : !caught ? (
                  <>
                    {goals.map((g, i) => (
                      <Progress key={i} {...g} />
                    ))}
                  </>
                ) : null}
                {status && (caught || s.firstClaimed) && <p className="small muted">{status}</p>}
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
