import React,{useEffect,useState,useSyncExternalStore} from "react";
import {createPortal} from "react-dom";
import {Icon,FitSprite} from "./art";
import {FriendAvatar} from "./Friends";
import RewardChips from "./RewardChips";
import {nextWeekReset} from "../shared/reset-clock.js";

import {SwipePage} from "./ui";
import {InfoButton,TipPopup,useTip} from "./Tips";
import "./cooperative-research-preview.css";

// The server owns membership, weekly rolls, progress and claims.
function Countdown(){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
 const secs=Math.max(0,Math.ceil((nextWeekReset(now)-now)/1000));
 const days=Math.floor(secs/86400), time=[Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60].map(n=>String(n).padStart(2,"0")).join(":");
 return <span role="timer" aria-live="off" className="coop-countdown">Resets in <strong>{days?days+"d ":""}{time}</strong></span>;
}
const joinDate=at=>new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(at);
const startDate=week=>new Intl.DateTimeFormat("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric"}).format(Date.parse(week+"T12:00:00Z"));
function StatusPill({children,kind="muted",icon}) {
 return <span className="coop-pill" data-kind={kind}>{icon&&<Icon name={icon} size={13}/>}<span>{children}</span></span>;
}
function SharedBar({members,total,goal,unit}){
 return <div className="coop-progressbar" role="progressbar" aria-label={"Group "+unit} aria-valuenow={Math.min(goal,total)} aria-valuemin={0} aria-valuemax={goal}>
   {members.map(m=><i key={m.id} style={{width:Math.min(1,m.value/goal)*100+"%",background:m.color}}/>)}
 </div>;
}
function Difficulty({tier}){
 return <span className="coop-difficulty" data-tier={tier.id}>{tier.label}</span>;
}
function ObjectiveArt({objective,size=67,detail=false}){
 return objective.art?<FitSprite species={objective.art} size={size} pad={5}/>:
  <span className={"coop-objective-icon"+(detail?" coop-objective-icon-detail":"")}><Icon name={objective.icon} size={detail?27:35}/></span>;
}
function ResearchSheet({title,children,onClose,className=""}){
 return createPortal(<div className="modal-backdrop coop-overlay" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
   <SwipePage back={onClose} className={"panel modal coop-sheet "+className} role="dialog" aria-modal="true" aria-label={title}>
    <header className="coop-sheet-header"><div><span className="eyebrow">COOPERATIVE RESEARCH</span><h2>{title}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label={"Close "+title}><Icon name="close" size={22}/></button></header>
    {children}
   </SwipePage>
  </div>,document.body);
}
function ResearchPlaceholder(){
 return <section className="coop-research coop-placeholder" aria-label="Cooperative research" aria-busy="true">
  <div className="panel coop-group" aria-hidden="true"><div className="coop-group-top"><i className="coop-skeleton coop-skeleton-icon"/><div className="coop-skeleton-lines"><i className="coop-skeleton"/><i className="coop-skeleton"/></div><i className="coop-skeleton coop-skeleton-small"/></div></div>
  <div className="coop-week-row" aria-hidden="true"><h2>Weekly project</h2></div>
  <div className="panel coop-objective coop-skeleton-project" aria-hidden="true"><i className="coop-skeleton coop-skeleton-title"/><i className="coop-skeleton"/><i className="coop-skeleton coop-skeleton-block"/><i className="coop-skeleton coop-skeleton-block"/></div>
 </section>;
}
const offlineView={data:null,error:"",refreshing:false,saving:false};
const offlineResearch={subscribe:()=>()=>{},getSnapshot:()=>offlineView,refresh:()=>{},action:null};
export default function CooperativeResearch({online,research,busy,blocked}){
 const [sheet,setSheet]=useState(null),[actionError,setActionError]=useState(""),[groupName,setGroupName]=useState(""),[history,setHistory]=useState(false),[receipt,setReceipt]=useState([]);
 const cache=research||offlineResearch;
 const {data,error,saving}=useSyncExternalStore(cache.subscribe,cache.getSnapshot,cache.getSnapshot);
 const rulesTip=useTip("cooperative-research",{ready:online&&!!data});
 const {refresh,action}=cache;
 useEffect(()=>{
  if(!online)return;
  void refresh();
  const timer=setInterval(()=>{if(!document.hidden)void refresh()},30000);
  const resume=()=>{if(!document.hidden)void refresh()};
  document.addEventListener("visibilitychange",resume);
  return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",resume)};
 },[online,refresh]);
 const act=async body=>{if(saving||busy||!action)return false;setActionError("");try{const result=await action(body);if(!result?.ok)throw Error(result?.error);if(body.action==="claim")setReceipt(result.claimed||[]);return true}catch(e){setActionError(e.message||"Could not save. Try again.");return false}};
 const membershipPolicy=data?.membershipPolicy,canJoin=membershipPolicy?.canJoin!==false, immediateMembership=membershipPolicy?.version===2;
 const rulePoints=[
  "Private groups of 3–4 friends work on a rotating weekly project. Only group members see names and contributions, not collections or builds.",
  immediateMembership?"Eligible trainers may join midweek. Only new contributions count. Participation changes and departures take effect at the Monday reset (Central).":"Three enrolled trainers are needed at the Monday reset (Central). Accepted invitations, participation changes and departures take effect next week.",
  "Contribute at least 10% of the group goal to qualify for unlocked milestones. Qualified rewards stay claimable through the following week.",
  immediateMembership?"Each weekly reward tier can be claimed only once across groups. After leaving, spend seven full days outside a group before creating or joining another.":"Each unlocked reward tier can be claimed once. Progress resets weekly.",
 ];
 const g=data?.group,project=history&&data?.previous?data.previous:data?.project;
 const {tier,objective,goal=1,need=1,milestones=[],members=[],total=0,mine=0}=project||{};
 const eligible=mine>=need, remaining=Math.max(0,need-mine), reached=milestones.filter(m=>m.target<=total);
 const ready=reached.filter(m=>eligible&&!m.claimed);
 const err=(actionError||error)&&<div role="alert" className="coop-sheet-note"><p>{actionError||error}</p>{error&&!actionError&&<button className="btn secondary" type="button" onClick={refresh}>Retry</button>}</div>;
 if(!online)return <section className="panel coop-objective"><h3>Cooperative research</h3><p>Sign in to an online trainer account to join a private group and earn weekly rewards. Guest and simulation saves cannot contribute.</p></section>;
 if(!data)return error?<section className="panel coop-objective" aria-label="Cooperative research"><h3>Research unavailable</h3>{err}</section>:<ResearchPlaceholder/>;
 return <section className="coop-research" aria-label="Cooperative research">
   <TipPopup tip={rulesTip} title="Co-op Research rules" points={rulePoints} icon="friends"/>
   {err}
   {g?<div className="coop-group panel">
    <div className="coop-group-top"><div className="coop-group-icon"><Icon name="friends" size={24}/></div><div className="coop-group-title"><small>YOUR RESEARCH GROUP</small><h2>{g.name}</h2><span className="coop-group-subtitle"><strong>{g.nextSize}/4 trainers</strong><i/> <Icon name="lock" size={12}/> Private</span></div><button className="btn secondary coop-manage" type="button" onClick={()=>setSheet("group")}>Manage</button></div>
   </div>:<div className="panel coop-objective"><div className="coop-rules-heading"><h3>Start a research group</h3><InfoButton onClick={rulesTip.show} label="Co-op Research rules"/></div>{immediateMembership&&<div className="coop-eligibility" data-qualified={canJoin}><Icon name={canJoin?"check":"lock"} size={20}/><div><strong>{canJoin?"Eligible to join now":"Group cooldown"}</strong>{!canJoin&&<small>{"Eligible "+joinDate(membershipPolicy.eligibleAt)}</small>}</div></div>}<label>Group name<input type="text" maxLength={24} value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Fieldwork Crew"/></label><button className="btn primary" disabled={saving||busy||!groupName.trim()||!canJoin} onClick={()=>act({action:"create",name:groupName})}>Create group</button></div>}
   {data.incoming.length>0&&<section className="panel coop-objective"><h3>Group invitations</h3>{data.incoming.map(i=><div className="coop-group-member" key={i.groupId}><FriendAvatar name={i.inviter} avatar={i.avatar} size={36}/><div><strong>{i.name}</strong><small>Invited by {i.inviter}</small>{immediateMembership&&<small>{!canJoin?"Eligible "+joinDate(membershipPolicy.eligibleAt):i.starts===data.week?"Join this week":"Starts "+startDate(i.starts)}</small>}</div><div><button className="btn primary" disabled={saving||busy||!!g||!canJoin} onClick={()=>act({action:"accept",groupId:i.groupId})}>Join</button><button className="btn secondary" disabled={saving||busy} onClick={()=>act({action:"decline",groupId:i.groupId})}>Decline</button></div></div>)}</section>}
   {data.previous&&<button className="btn secondary" onClick={()=>setHistory(v=>!v)}>{history&&data?.previous?"View current week":"View last week's rewards"}</button>}
   <div className="coop-week-row"><div className="coop-rules-heading"><h2>{history&&data?.previous?"Last week's project":"Weekly project"}</h2>{g&&<InfoButton onClick={rulesTip.show} label="Co-op Research rules"/>}</div><Countdown/></div>
   {!project&&g&&<div className="panel coop-objective"><h3>{immediateMembership&&g.starts===data.week?"Waiting for trainers":"Waiting for the next project"}</h3><p>{immediateMembership?(g.starts===data.week?"Three enrolled trainers needed to start.":"Your membership begins "+startDate(g.starts)+"."):"Three enrolled trainers needed at the Monday reset."}</p></div>}
   {project&&<div className="coop-body-grid">
    <article className="panel coop-objective">
      <div className="coop-hero">
       <div className="coop-hero-copy"><div className="coop-hero-title"><h3>{objective.label}</h3><Difficulty tier={tier}/></div><p>{objective.task}</p></div>
       <div className="coop-hero-art"><ObjectiveArt objective={objective}/><span className={objective.art?"type "+objective.tag.toLowerCase():"coop-mode-tag"}>{objective.tag}</span></div>
      </div>
      <div className="coop-progress-label"><div><span>Shared progress</span><small>{Math.max(0,goal-total)} {objective.unit} to finish</small></div><strong><b>{total}</b><small> / {goal}</small></strong></div>
      <SharedBar members={members} total={total} goal={goal} unit={objective.unit}/>
      <div className="coop-personal">
       <div><small>Your contribution</small><strong>{mine} <span>/ {need} required</span></strong></div>
       <StatusPill kind={eligible?"good":"warning"} icon={eligible?"check":"lock"}>{eligible?"Rewards eligible":`${remaining} more to qualify`}</StatusPill>
      </div>
      <div className="coop-milestone-strip" aria-label="Reward milestones">
       {milestones.map(m=>{
        const done=m.claimed, reached=m.target<=total;
        return <div key={m.target} data-reached={reached}><span className="coop-milestone-mark"><Icon name={done||reached?"check":"lock"} size={14}/></span><strong>{m.target}</strong><small>{done?"Claimed":reached?"Unlocked":"Locked"}</small></div>
       })}
      </div>
      <button className="btn primary coop-rewards-link" type="button" onClick={()=>{setReceipt([]);setSheet("milestones")}}><Icon name="gift" size={19}/><span>View rewards</span>{ready.length>0?<span className="coop-ready-badge">{ready.length} ready</span>:reached.some(m=>!m.claimed)&&<span className="coop-ready-badge">{reached.filter(m=>!m.claimed).length} unlocked</span>}<Icon name="chevron" size={17}/></button>
    </article>
    <section className="coop-contributions" aria-label="Group contributions">
     <div className="coop-week-row"><h2>Team contributions</h2><span className="coop-section-caption">Members only</span></div>
     <div className="panel coop-members">
      {members.map(m=><div key={m.id} className="coop-member">
        <FriendAvatar name={m.name} avatar={m.avatar} size={30}/>
        <div className="coop-member-text"><strong>{m.you?"You":m.name}</strong><div className="coop-mini-track"><i style={{width:Math.min(1,m.value/goal)*100+"%",background:m.color}}/></div></div>
        <div className="coop-member-score"><strong>{m.value}</strong><small>{objective.unit}</small></div>
      </div>)}
      <p className="coop-auto-note"><Icon name="info" size={15}/> {objective.note}</p>
     </div>
    </section>
   </div>}
   {sheet==="milestones"&&project&&<ResearchSheet title="Weekly rewards" onClose={()=>setSheet(null)}>
     <div className="coop-detail-goal"><ObjectiveArt objective={objective} size={52} detail/><div><strong>{objective.label}</strong><small>{total}/{goal} {objective.unit} together</small></div><Difficulty tier={tier}/></div>
     <SharedBar members={members} total={total} goal={goal} unit={objective.unit}/>
     <div className="coop-eligibility" data-qualified={eligible}><Icon name={eligible?"check":"lock"} size={20}/><div><strong>{eligible?"You are eligible":`${remaining} more ${remaining===1?objective.singular:objective.unit} to qualify`}</strong><small>{mine} personal {objective.unit} · {need} required this week</small></div></div>
     <div className="coop-reward-tiers">
     {milestones.map(m=>{const reached=m.target<=total, done=m.claimed;return <article key={m.target} className="coop-reward-tier" data-done={done} data-locked={!reached}>
       <span className="coop-tier-icon"><Icon name={done?"check":reached?"gift":"lock"} size={21}/></span>
       <div className="coop-tier-content"><div className="coop-tier-head"><strong>{m.target} {objective.unit}</strong><StatusPill kind={done?"muted":reached?(eligible?"good":"warning"):"muted"}>{done?"Claimed":reached?(eligible?"Ready":"Unlocked"):"Locked"}</StatusPill></div><small>{m.title}</small><RewardChips reward={m.reward}/></div>
     </article>})}
     </div>
     {receipt.length>0&&<div role="status" className="coop-eligibility"><Icon name="check" size={20}/><div><strong>Rewards collected</strong>{receipt.map((r,i)=><RewardChips key={i} reward={r}/>)}</div></div>}{err}
     <div className="coop-sheet-footer"><button className="btn primary" disabled={!ready.length||busy||saving||blocked} type="button" onClick={()=>act({action:"claim",week:project.week})}>{ready.length?"Claim "+ready.length+(ready.length===1?" reward":" rewards"):!eligible?`Need ${remaining} more ${remaining===1?objective.singular:objective.unit}`:reached.length?"Rewards claimed":"No unlocked rewards"}</button><Countdown/></div>
   </ResearchSheet>}
   {sheet==="group"&&g&&<ResearchSheet title="Research group" onClose={()=>setSheet(null)}>
    <div className="coop-detail-goal"><div className="coop-group-icon"><Icon name="friends" size={24}/></div><div><strong>{g.name}</strong><small>{g.nextSize} trainers · {Math.max(0,4-g.nextSize)} open spots</small></div><StatusPill icon="lock">Private</StatusPill></div>
    <div className="coop-group-member-list">
     {g.members.map(m=><div className="coop-group-member" key={m.id}><FriendAvatar name={m.name} avatar={m.avatar} size={39}/><div><strong>{m.you?"You":m.name}</strong><small>{m.leader?"Group leader":"Member"}</small></div><StatusPill kind={m.active?"good":"muted"}>{m.active?(m.next?"Enrolled":"Not enrolled next week"):(immediateMembership?"Starts "+startDate(g.starts>data.week?g.starts:new Date(data.resetAt).toISOString().slice(0,10)):"Starts next week")}</StatusPill></div>)}
     {g.invites.map(i=><div className="coop-group-member" key={i.name}><FriendAvatar name={i.name} avatar={i.avatar} size={39}/><div><strong>{i.name}</strong><small>Invitation pending</small></div><button className="btn secondary" disabled={saving||busy} onClick={()=>act({action:"revoke",name:i.name})}>Revoke</button></div>)}
     {g.canManage&&g.nextSize+g.invites.length<4&&<div className="coop-group-member"><span className="coop-empty-seat"><Icon name="plus" size={19}/></span><div><strong>Open spot</strong><small>Invite an accepted friend</small></div><button className="btn secondary" onClick={()=>setSheet("invite")}>Invite</button></div>}
    </div>
    {!g.leaving&&<div className="coop-settings-row"><div><strong>Join next week’s project</strong><small>Participation changes take effect on Monday.</small></div><button type="button" role="switch" aria-label="Join next week's project" aria-checked={g.nextOptIn} disabled={saving||busy} className="coop-toggle" onClick={()=>act({action:"optIn",enabled:!g.nextOptIn})}><span/></button></div>}
    {err}{immediateMembership&&!g.leaving&&<p className="coop-sheet-note">Leaving begins a seven-day cooldown after the weekly reset.</p>}<button className="btn secondary" disabled={saving||busy} onClick={()=>act({action:g.leaving?"stay":"leave"}).then(ok=>{if(ok&&!g.leaving)setSheet(null)})}>{g.leaving?"Stay in group":"Leave after this week"}</button>
    {g.leaving&&<p role="status" className="coop-sheet-note">You will leave at the next weekly reset. Eligible rewards can be claimed through the following week.{immediateMembership&&g.departureEligibleAt&&<><br/>Eligible to join another group {joinDate(g.departureEligibleAt)}.</>}</p>}
   </ResearchSheet>}
   {sheet==="invite"&&g&&<ResearchSheet title="Invite a friend" onClose={()=>setSheet("group")}>
    <p className="coop-sheet-note">Invite an existing friend to {g.name}. {immediateMembership?"Eligible trainers may join this week if there is an open seat.":"Accepted invitations take effect next Monday."}</p>
    {err}<div className="coop-group-member-list">{g.candidates.length?g.candidates.map(f=><div className="coop-group-member" key={f.name}><FriendAvatar name={f.name} avatar={f.avatar} size={42}/><div><strong>{f.name}</strong><small>Friend</small></div><button className="btn primary" disabled={saving||busy||g.nextSize+g.invites.length>=4} onClick={()=>act({action:"invite",name:f.name})}>Invite</button></div>):<p>No eligible friends to invite.</p>}</div>
    <button type="button" className="btn secondary" onClick={()=>setSheet("group")}>Back to group</button>
   </ResearchSheet>}
 </section>
}
