import { allSpeciesResearch, allAreaMastery, SPECIES_RANK_POINTS, MASTERY_TIERS } from "../shared/field-research.js";
import { draftOf } from "./view-cache.js";
import AreaQuests, { areaQuestList } from "./AreaQuests";
import LabFold from "./LabFold";
import React, { useEffect, useRef, useState } from "react";
import { SwipePage } from "./ui";
import { ObjectiveHeader, ObjIntro, ObjEmpty, ProgressOverview, ProgressTabs, ProgressSection } from "./Objectives";
import { FitSprite, Icon } from "./art";
import { speciesLabel } from "../shared/game-data.js";
import { areaFor } from "../shared/expeditions.js";
import { chainViews, CHAINS, eligibleChainSteps } from "../shared/research-quests.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import { QuestCard } from "./ResearchJournal";
import QuestArt from "./QuestArt";
import { FieldResearchSummary } from "./FieldResearch";

// Each tab has its own compact, read-only completion archive.
function CompletedGoals({count,label,forceOpen=false,children}) {
  const [open,setOpen]=useState(forceOpen);
  return <section className="goals-completed-fold" aria-label={label}>
    <button type="button" className="goals-completed-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
      <Icon name="check" size={17}/><span>Completed</span><small>{count}</small><Icon name="chevron" size={15} className="goals-completed-chevron"/>
    </button>
    {open&&<div className="goals-completed-list">{count?children:<p className="small muted">Nothing completed yet.</p>}</div>}
  </section>;
}
function CompletedRow({id,title,detail,art}) {
  return <article id={id} className="goals-completed-row">
    {art&&<span className="completed-goal-art">{art}</span>}
    <div><strong>{title}</strong><small>{detail}</small></div>
    <Icon name="check" size={18}/>
  </article>;
}

// Long-term goals that never reset: Oak's chains and the one-time milestones.
export default function Goals({ focusId, player, back, busy, blocked, onBlocked, onClaim, onClaimAll, onAreaQuest, onSimulate, onField, freshQuests = [], onQuestsSeen }) {
  const freshNow = useRef(freshQuests);
  const [tab,setTab] = useState("active");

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
    return n + eligibleChainSteps(p,def).filter((st, i) => i >= c.claimed && c.value >= st.target).length;
  }, 0);
  const fieldReady = [...allSpeciesResearch(p), ...allAreaMastery(p)].reduce((n, v) => n + v.ready, 0);
  const art = (c) => <QuestArt id={c.id} />;
  const claimField = (path) => onField?.(path, {});
  const claimBlocked = !!p.gymRun?.active || !!p.leagueRun?.active;
  const completedMilestones=MILESTONES.filter(m=>milestoneReached(p,m.id));
  const pendingMilestones=MILESTONES.filter(m=>!milestoneReached(p,m.id));
  const done=completedMilestones.length;
  // Every goal sits in one of these sections. Anything with a reward to claim is lifted into "Ready to claim"; finished
  // chains wait in the Active tab’s completed archive. Each section can be tapped shut, and Research's fold memory keeps what you closed.
  const completed = chains.filter((c) => c.done);
  const live = chains.filter((c) => !c.done);
  const readyChains = live.filter((c) => c.ready);
  const waiting = live.filter((c) => !c.ready);
  const sections = [
    { id: "goals-kanto", title: "Kanto chains", list: waiting.filter((c) => !c.long && !c.shiny && (!c.region || c.region === "kanto")) },
    { id: "goals-johto", title: "Johto chains", list: waiting.filter((c) => !c.long && !c.shiny && c.region === "johto") },
    { id: "goals-hoenn", title: "Hoenn chains", list: waiting.filter((c) => !c.long && !c.shiny && c.region === "hoenn") },
    { id: "goals-sinnoh", title: "Sinnoh chains", list: waiting.filter((c) => !c.long && !c.shiny && c.region === "sinnoh") },
    { id: "goals-shiny", title: "Shiny chains", list: waiting.filter((c) => !c.long && c.shiny) },
    { id: "goals-long", title: "Long haul", list: waiting.filter((c) => c.long), blurb: "For the long run: these take one or two regions. More appear as new regions open." },
  ];
  const {quests:fieldQuests,completed:completedFieldQuests}=areaQuestList(p,undefined,{skipTickets:true});
  // Use actual claimed receipts; older completed families remain visible even
  // if the Pokémon that earned the rank is no longer in the collection.
  const finishedFamilies=Object.entries(p.speciesResearch||{}).filter(([,rank])=>rank>=SPECIES_RANK_POINTS.length).map(([family])=>family).sort((a,b)=>speciesLabel(a).localeCompare(speciesLabel(b)));
  const finishedAreas=Object.entries(p.areaMastery||{}).filter(([,tier])=>tier>=MASTERY_TIERS.length).map(([id])=>({id,area:areaFor(id)})).filter(v=>v.area).sort((a,b)=>a.area.name.localeCompare(b.area.name));
  const completedFieldCount=completedFieldQuests.length+finishedFamilies.length+finishedAreas.length;
  const fieldQuestsReady = fieldQuests.filter((q) => q.ready).length;
  useEffect(() => {
    if (!focusId) return;
    if ([...fieldQuests,...completedFieldQuests].some(q=>q.id===focusId) || ["species-research","area-mastery"].includes(focusId)) setTab("field");
    else if (completed.some(c=>c.id===focusId)) setTab("active");
  }, [focusId]);
  const chainCard = (c) => (
    <QuestCard
      key={c.id}
      elementId={`goal-${c.id}`}
      ariaLabel={`${c.title} chain`}
      art={art(c)}
      title={c.title}
      fresh={freshNow.current.includes(`chain:${c.id}`)}
      extra={
        <>
          <span className="progress-stage-label">Stage {Math.min(c.claimed + 1,c.total)} of {c.total}</span>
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
          <button className="btn primary claim-ready" disabled={busy} onClick={() => onClaim({ period: "chain", id: c.id })}>
            Claim reward
          </button>
        )
      }
    />
  );
  // Arriving from a goal on Home opens the section that holds it, even if it was closed.
  const holds = (ids) => !!focusId && ids.includes(focusId);
  const currentReady=readyChains;
  const readyCount = currentReady.length;
  return (
    <SwipePage back={back} className="goals-page objectives-page objective-redesign">
      <ObjectiveHeader
        icon="check"
        title="Goals"
        back={back}
        action={
          readySteps + fieldReady > 0 && (
            <button className="btn primary journal-claim-all" disabled={busy} onClick={() => onClaimAll?.()}>
              Claim All ({readySteps + fieldReady})
            </button>
          )
        }
      />
      <ProgressTabs label="Goal categories" value={tab} onChange={setTab} options={[["active","Active",readySteps],["field","Field",fieldReady+fieldQuestsReady],["milestones","Milestones"]]}/>
      <ProgressOverview metrics={tab==="field"?[["Ready to claim",fieldReady+fieldQuestsReady,true],["Location goals",fieldQuests.length],["Research rewards",fieldReady]]:tab==="milestones"?[["Reached",done,true],["Remaining",MILESTONES.length-done],["Total",MILESTONES.length]]:[["Ready to claim", readySteps + fieldReady + fieldQuestsReady,true],["Active chains",live.length],["Completed chains",completed.length]]} note="Permanent goals · Progress never resets"/>
      {p.simulated && tab==="active" && (
        <button className="btn secondary" disabled={busy} onClick={() => (blocked ? onBlocked?.() : onSimulate({ period: "chain" }))}>
          Complete chain steps (test)
        </button>
      )}
      {tab==="active" && currentReady.length > 0 && (
        <LabFold id="goals-ready" title="Ready to claim" label="Ready chains" count={`${readyCount}`} className="obj-section" forceOpen>
          {currentReady.map(chainCard)}
        </LabFold>
      )}
      {tab==="field" && <>
        <ProgressSection title="Species & area progress" count={fieldReady?fieldReady+" ready":null}>
          <FieldResearchSummary player={p} busy={busy} onSpecies={() => claimField("species-research/claim")} onAreas={() => claimField("area-mastery/claim")} />
        </ProgressSection>
        <LabFold id="redesign-goals-field" title="Location assignments" label="Field Research and species goals" count={fieldQuestsReady?fieldQuestsReady+" ready":fieldQuests.length} className="obj-section" forceOpen>
          <AreaQuests player={p} skipTickets busy={busy} blocked={claimBlocked} inBattle={blocked} onClaim={onAreaQuest} />
        </LabFold>
        <CompletedGoals key="field" count={completedFieldCount} label="Completed field assignments" forceOpen={holds(completedFieldQuests.map(q=>q.id))}>
          {completedFieldQuests.length>0&&<><h4>Location assignments</h4>{completedFieldQuests.map(q=><CompletedRow key={q.id} id={`goal-${q.id}`} title={q.title} detail={`${q.location} · ${q.reward} received`}/>)}</>}
          {finishedFamilies.length>0&&<><h4>Species research</h4>{finishedFamilies.map(family=><CompletedRow key={family} title={`${speciesLabel(family)} family`} detail="All research ranks claimed" art={<FitSprite species={family} size={30} pad={3}/>}/>)}</>}
          {finishedAreas.length>0&&<><h4>Area mastery</h4>{finishedAreas.map(({id,area})=><CompletedRow key={id} title={area.name} detail={`${(area.region||"kanto")[0].toUpperCase()+(area.region||"kanto").slice(1)} · All mastery rewards claimed`}/>)}</>}
        </CompletedGoals>
      </>}
      {tab==="active"&&!live.length&&<ObjEmpty title="All active goals complete">Review your completed chains below.</ObjEmpty>}
      {tab==="active" && sections.filter((x) => x.list.length).map((x) => (
        <LabFold id={x.id} title={x.title} count={`${x.list.length}`} className="obj-section" key={x.id} closed={x.id!=="goals-"+(p.currentRegion||"kanto")} forceOpen={holds(x.list.map((c) => c.id))}>
          {x.blurb && <p className="obj-note">{x.blurb}</p>}
          {x.list.map(chainCard)}
        </LabFold>
      ))}
      {tab==="active"&&<CompletedGoals key="active" count={completed.length} label="Completed goal chains" forceOpen={holds(completed.map(c=>c.id))}>
        {completed.map(c=><CompletedRow key={c.id} id={`goal-${c.id}`} title={c.title} detail={`${c.total} of ${c.total} stages complete`} art={<QuestArt id={c.id} size={36} pad={3}/>}/>)}
      </CompletedGoals>}
      {tab==="milestones" && <>
        {pendingMilestones.length?<LabFold id="goals-milestones" title="Milestones" count={`${pendingMilestones.length} remaining`} className="obj-section" forceOpen>
          <div className="goals-milestones">
            {pendingMilestones.map(m=><div className="goals-milestone" data-done={false} key={m.id}>
              <span className="goals-milestone-mark"><Icon name="lock" size={16}/></span>
              <span><strong>{m.title}</strong><small>{m.text}</small></span>
            </div>)}
          </div>
        </LabFold>:<ObjEmpty title="All milestones completed">Your completed milestones are listed below.</ObjEmpty>}
        <CompletedGoals key="milestones" count={done} label="Completed milestones">
          {completedMilestones.map(m=><CompletedRow key={m.id} title={m.title} detail={m.text}/>)}
        </CompletedGoals>
      </>}
    </SwipePage>
  );
}
