import { gameDay, nextReset } from "../shared/reset-clock.js";
import CooperativeResearch from "./CooperativeResearch";
import ResearchExchange from "./ResearchExchange";
import { bikeRides } from "../shared/bike.js";
import { draftOf } from "./view-cache.js";
import { TMS, TM_LEVELS, tmId } from "../shared/mart-data.js";
import { InfoButton, TipPopup, useTip } from "./Tips";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  PROJECTS,
  ELITE_EXPEDITIONS_PROJECT,
  PROJECT_TRACKS,
  PROJECT_BONUS,
  ITEMS,
  projectReady,
  projectAvailable,
  projectLock,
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
import { ObjIntro, ObjSection, ObjEmpty, ProgressOverview, ProgressTabs, ProgressSearch, ProgressSection } from "./Objectives";
const SEEN_KEY = "rivals.exchangeSeen";
const specialStockCopy = {
  curios: "Charcoal, Mystic Water and Miracle Seed in the Pokémart. Leftovers can appear in Rare Special Orders.",
  center: "Pokémon Center Vouchers can appear in Common Special Orders. A voucher pays for one Center visit.",
  mastery: "Choice Band can appear in Rare Special Orders.",
  jlucky: "Lucky Egg can appear in Rare Special Orders; Amulet Coin in Uncommon Special Orders.",
  revival: "Max Revives and Revival Herbs in the Pokémart. Max Elixirs and Sacred Ash can appear in Rare Special Orders.",
  knot: "Destiny Knot can appear in Rare Special Orders. A Day Care parent holding it passes on more of its IVs.",
};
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
    g.level && { label: `Lv. ${g.level}`, met: level >= g.level },
    g.champion && { label: "Win a Pokémon League", met: projectLock(p, g) !== "Win a Pokémon League" },
    g.badges && { label: `${g.badges} ${g.region ? `${g.region[0].toUpperCase()+g.region.slice(1)} ` : ""}badge${g.badges > 1 ? "s" : ""}`, met: p.simulated || (g.region ? badgeCountIn(p, g.region) : badgeCount(p)) >= g.badges },
    // Rydel’s Mach Tuning also needs rides on the Acro Bike, which used to be a hidden requirement.
    g.bikeRides && { label: `Ride the Acro Bike ${g.bikeRides} times: ${Math.min(bikeRides(p), g.bikeRides)}/${g.bikeRides}`, met: p.simulated || bikeRides(p) >= g.bikeRides },
    g.shinyDex && {label:`${g.shinyDex} different shinies`,met:p.simulated||new Set(p.pokedex?.shiny||[]).size>=g.shinyDex},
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
function RequestCountdown({ expiresAt, prefix="Expires in", className="" }) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
  const secs=Math.max(0,Math.ceil(((expiresAt??nextReset(now))-now)/1000)), days=Math.floor(secs/86400);
  const time=[Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60].map(n=>String(n).padStart(2,"0")).join(":");
  return <span className={"oak-request-countdown "+className} role="timer" aria-live="off">{prefix} <strong>{days?days+"d ":""}{time}</strong></span>;
}
function CompletedResearch({title,count,children}) {
  return <details className="progress-claimed combined-completed">
    <summary><span><Icon name="check" size={16}/>{title}</span><b>{count}</b><Icon name="chevron" size={15}/></summary>
    {count?children:<p className="small muted">Nothing completed yet.</p>}
  </details>;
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
  const list=oakRequestViews(copy).filter(r=>!r.claimed);
  if (!onRequest) return null;
  const act = (path, id) => (blocked ? onBlocked?.() : onRequest(path, id));
  return (
    <section className="obj-section obj-static oak-requests combined-requests" aria-label="Oak's requests">
      <div className="combined-research-title"><h2>Requests</h2><RequestCountdown prefix="Skip resets in"/></div>
      <p className="combined-request-note">{copy.oakRequests?.skipDay===gameDay()?"Free skip used":"1 free skip available"} · Requests last 3 days</p>
      {p.simulated && list.some((r) => !r.done) && (
        <button className="btn secondary" disabled={busy} onClick={() => act("oak/simulate")}>
          Complete requests (test)
        </button>
      )}
      {list.map(r=><QuestCard key={r.id}
          art={<img className="chain-art" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="40" height="40" />}
          title={r.title} task={r.text} value={r.value} target={r.target} reward={r.reward} ready={r.done}
          action={<div className="oak-request-actions">
            <RequestCountdown expiresAt={r.expiresAt} className="oak-time"/>
            {r.canSkip&&!r.done&&<button className="btn secondary" disabled={busy} onClick={()=>act("oak/skip",r.id)}>Skip</button>}
            {r.done&&<button className="btn primary claim-ready" disabled={busy} onClick={()=>act("oak/claim",r.id)}>Claim</button>}
          </div>}
      />)}
      {!list.length&&<ObjEmpty title="All requests completed">New requests appear as their timers expire.</ObjEmpty>}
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
  onExchange,
  onContract,
  onOpenMart,
  newExchanges = 0,
  freshProjects = [],
  onProjectsSeen,
  focusedProject,cooperativeOnline,cooperativeOwner,cooperativeResearch,
}) {
  // Projects that opened since the player last looked keep a "New" badge for
  // this visit.
  const freshNow = useRef(freshProjects);
  useEffect(() => {
    onProjectsSeen?.();
  }, []);
  const labTip = useTip("oak-lab");
  const [tab,setTab]=useState("projects"), [query,setQuery]=useState(""), [status,setStatus]=useState("available");
  const projectCopy=g=>g.id===ELITE_EXPEDITIONS_PROJECT&&p.eliteExpeditionLocationsVersion>=1
    ? "Unlock Elite and Master at every available ordinary idle expedition destination. Longer trips give more encounters, boosted catch rates and a choice of completion cache rewards."
    : ((p.martOrderPolicy===1&&specialStockCopy[g.id])||g.text);
  const matches=g=>!query.trim()||[g.name,g.id===ELITE_EXPEDITIONS_PROJECT?projectCopy(g):g.text].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const visible = projectsFor(p);
  // Projects used to be hideable; every project now shows, whatever an older version stored on this device.
  const open = visible.filter((g) => projectAvailable(p, g) && !projectReady(p, g.id));
  const locked = visible.filter((g) => !projectAvailable(p, g));
  const finished = visible.filter(g=>projectReady(p,g.id));
  const requests=oakRequestViews(draftOf(p)).filter(r=>!r.claimed);
  const requestsReady=requests.filter(r=>r.done).length;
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
        <button
          className="btn secondary"
          aria-label={`Contribute all available points to ${g.name}`}
          disabled={busy || !(p.research > 0)}
          onClick={async () => {
            if (blocked) return onBlocked?.();
            await onDonate({ id: g.id, amount: "max" });
          }}
        >
          Max
        </button>
      </div>
    ) : null;
  };
  // Projects with points already in them are listed first, so what you're working on is never buried in its group.
  // The list is fixed when the screen opens: points added during this visit don't move a project; it joins on the next visit.
  const workingIds = useRef(null);
  workingIds.current ??= open.filter((g) => (p.oak?.projects[g.id] || 0) > 0).map((g) => g.id);
  const working = open.filter((g) => workingIds.current.includes(g.id));
  const projectCard = (g) => {
    const funded = p.oak?.projects[g.id] || 0;
    return (
      <section className="panel quest-card lab-project" key={g.id}>
        <div className="lab-project-head">
          <ProjectIcon g={g} size={34} />
          <div>
            <div className="lab-project-title">
              <h4>{g.name}</h4>
              {freshNow.current.includes(g.id) && <span className="new-quest-badge" role="status">New</span>}
            </div>
            <p className="muted">{projectCopy(g)}</p>
            <TMStock project={g} player={p} />
          </div>
        </div>
        <p className="lab-next-count"><span>{funded>0?"Funded":"Cost"}</span><span><b>{funded.toLocaleString()}</b> / {g.cost.toLocaleString()} RP</span></p>
        <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={g.cost} aria-valuenow={funded}>
          <i style={{ width: `${Math.min(100, Math.round((100 * funded) / g.cost))}%` }} />
        </div>
        {needChips(p, g).some((c) => !c.met) && <NeedChips p={p} g={g} />}
        {(!focusedProject || projectAvailable(p, g)) && contributions(g)}
      </section>
    );
  };
  if (focusedProject) {
    const chain = [];
    for (let id = focusedProject; id && !chain.some(g => g.id === id);) {
      const project = visible.find(g => g.id === id);
      if (!project) break;
      chain.unshift(project);
      id = project.requires && !projectReady(p, project.requires) ? project.requires : null;
    }
    return <section className="oak-lab" aria-label="Required research">
      <ObjIntro className="lab-intro"><span>Research points: {(p.research || 0).toLocaleString()}</span></ObjIntro>
      {chain.map(projectCard)}
    </section>;
  }
  const fossils = <FossilRevival player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onRequest={onRequest} />;
  const researchedTMs = finished.filter(g=>/^s?tm[123]$/.test(g.id));
  const compactAvailable=g=><details key={g.id} className="panel progress-project-detail">
      <summary><span className="quest-art"><ProjectIcon g={g} size={30}/></span><span className="progress-project-title"><strong>{g.name}</strong><small>{g.cost.toLocaleString()} RP</small></span><Icon name="chevron" size={17}/></summary>
      {projectCard(g)}
    </details>;
  const projectList=status==="completed"?finished:status==="locked"?locked:open;
  const filtered=projectList.filter(matches);
  const filteredWorking=status==="available"?working.filter(matches):[];
  const row=(g,completed=false)=><article key={g.id} className={`panel quest-card compact-project ${completed?"quest-done":""}`}>
      <div className="lab-project-head"><span className="quest-art"><ProjectIcon g={g} size={34}/></span><div>
      <div className="lab-project-title"><h4>{g.name}</h4><Icon name={completed?"check":"lock"} size={18}/></div>
      <p className="muted">{g.id===ELITE_EXPEDITIONS_PROJECT?projectCopy(g):g.text}</p>{completed?<TMStock project={g} player={p}/>:<NeedChips p={p} g={g}/>}</div></div>
      {!completed&&<small className="muted">{g.cost.toLocaleString()} RP required</small>}
    </article>;
  return <SwipePage back={null} className="oak-lab objectives-lab-redesign">
      <ProgressTabs label="Research sections" value={tab} onChange={v=>{setTab(v);setQuery("");setStatus("available")}} options={[["projects","Projects",requestsReady],["coop","Co-op"],["exchange","Exchange"],["services","Services"]]}/>
      <TipPopup tip={labTip} title="Professor Oak's Lab" points={["Oak’s requests last 3 days, with one free skip a day.","Research points fund projects and unlock new items.","The Research Exchange offers repeatable rewards once unlocked."]}/>
      {tab==="projects"&&<>
        <ProgressOverview metrics={[[ "Not started",open.length-working.length,true],["In progress",working.length],["Completed",`${finished.length}/${visible.length}`]]} note="Professor Oak’s Lab"><InfoButton onClick={labTip.show} label="How Oak's Lab works"/></ProgressOverview>
        <OakRequests player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onRequest={onRequest}/>
        <div className="combined-research-title combined-project-break"><h2>Projects</h2><span aria-hidden="true"/></div>
        <ProgressSearch placeholder="Search projects" value={query} onChange={setQuery} filter={status} onFilter={setStatus} filterLabel="Project status" options={[["available","Available"],["locked","Locked"]]}/>
        {filteredWorking.length>0&&<ProgressSection title="Working on" count={filteredWorking.length}>{filteredWorking.map(projectCard)}</ProgressSection>}
        {PROJECT_TRACKS.map(t=>{
          const list=t.ids.map(id=>filtered.find(g=>g.id===id)).filter(g=>g&&!filteredWorking.includes(g));
          if(!list.length)return null;
          const trackTotal=t.ids.filter(id=>visible.some(g=>g.id===id)).length;
          const trackDone=t.ids.filter(id=>finished.some(g=>g.id===id)).length;
          return <LabFold key={t.id+status+query} id={"redesign-"+t.id+"-"+status} title={t.name} count={`${list.length} ${status==="available"?"available":status}`} className="obj-section lab-track" forceOpen={!!query||t.id===p.currentRegion} closed={t.id!==p.currentRegion}>
            {list.map(g=>status==="available"?compactAvailable(g):row(g,status==="completed"))}
          </LabFold>;
        })}
        {filtered.length===0&&<ObjEmpty icon="search" title="No matching projects">Try a different search or project status.</ObjEmpty>}
        <CompletedResearch title="Completed projects" count={finished.filter(matches).length}>
          {finished.filter(matches).map(g=>row(g,true))}
        </CompletedResearch>
      </>}
      {tab==="coop"&&<CooperativeResearch key={cooperativeOwner||"offline"} online={cooperativeOnline} research={cooperativeResearch} busy={busy} blocked={blocked}/>}
      {tab==="exchange"&&<>{p.researchExchangeVersion===1&&onExchange?<ResearchExchange standalone player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onExchange={onExchange} onContract={onContract}/>:<ObjEmpty icon="lock" title="Research Exchange unavailable">Complete Oak’s research to unlock repeatable exchanges.</ObjEmpty>}</>}
      {tab==="services"&&<>
        {fossils}{fieldContent}{researchContent}{researchedTMs.length>0&&<LabFold id="redesign-researched-tms" title="Researched TMs" count={researchedTMs.length} className="obj-section researched-tms"><p className="muted">Research opens a batch. Individual TMs unlock at their Trainer levels.</p>{researchedTMs.map(g=><TMStock key={g.id} project={g} player={p} named/>)}</LabFold>}{onOpenMart&&<button className="btn secondary" onClick={onOpenMart}>Open Pokémart</button>}</>}
    </SwipePage>;
}
