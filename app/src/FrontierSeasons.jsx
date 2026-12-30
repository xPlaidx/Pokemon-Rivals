import React,{useEffect,useState} from "react";
import { createPortal } from "react-dom";
import {Icon,TrainerPortrait} from "./art";
import {ItemIcon} from "./item-art";
import FamilyCandy from "./FamilyCandy";
import {AppSelect,BackButton} from "./ui";
import {SEASONS,seasonById,stateFor,goalProgress,seasonFamilies} from "../shared/frontier-seasons.js";
import { pyramidSeasonSideNote } from "../shared/pyramid-seasons.js";
import "./frontier-seasons.css";
const colors=["#efcf85","#b6a7ff","#8edade","#9fe3a0","#f4b7a3","#a9e2f7","#c3b4fa","#f6ba8c","#e1cf96","#8fd9c5","#c6d7fc","#ffd983"];
const rewardName=(id,n)=>({rarecandy:n===1?"Rare Candy":"Rare Candies",family:n===1?"family candy":"family candies",bottlecap:n===1?"Silver Bottle Cap":"Silver Bottle Caps",goldbottlecap:n===1?"Gold Bottle Cap":"Gold Bottle Caps",naturemint:n===1?"Nature Mint":"Nature Mints",abilitypill:n===1?"Ability Pill":"Ability Pills",ticket:n===1?"ticket":"tickets",mastertrainingcandy:"Master Training Candy"})[id]||id;
const motifs={
 "01":"M24 39V23h6v5h6v-5h8v5h6v-5h6v16H24M36 39v-7h8v7",
 "02":"M24 29a8 8 0 1 0 16 0 8 8 0 1 0-16 0m0 0h16m-8-2v4m9-2a8 8 0 1 0 16 0 8 8 0 1 0-16 0m0 0h16m-8-2v4",
 "03":"M36 20h8v5l5 3 5-2 3 6-4 3v5h-8l-1-4h-8l-1 4h-8v-5l-4-3 3-6 5 2 5-3Zm4 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10",
 "04":"M40 19 45 28 55 30 48 36 50 43 40 39 30 43 32 36 25 30 35 28z",
 "05":"M23 40V23h8v4h5v-9h8v9h5v-4h8v17H23m11 0V31h12v9",
 "06":"M26 34c0-8 6-11 12-9 3-8 14-7 17 0 6 0 8 8 2 11H26zm9 5-3 5m10-5-3 5m10-5-3 5",
 "07":"M23 39h34M26 36V25h28v11M23 25l17-10 17 10zm9 10v-8m8 8v-8m8 8v-8",
 "08":"M40 18a13 13 0 1 0 0 26 13 13 0 1 0 0-26m-13 13h26m-13-4a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
 "09":"M24 42 40 18 56 42zM31 33h18M40 18v24",
 "10":"M22 34q9-12 18 0t18 0M22 40q9-12 18 0t18 0M40 17l5 10h-10z",
 "11":"M40 17 55 31 40 45 25 31zM40 17v28M25 31h30",
 "12":"M24 39 20 23l12 7 8-13 8 13 12-7-4 16zM25 43h30",
 "★":"M24 39 20 23l12 7 8-13 8 13 12-7-4 16zM25 43h30",
};
function Seal({num="01",color="#efd185",size=70,kind="season"}){
 return <svg className="season-seal" width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={{color}}>
 <path d="M40 3 74 18v25c0 16-14 28-34 34C20 71 6 59 6 43V18Z" fill="#192c44" stroke="currentColor" strokeWidth="2.5"/>
 <path d="M40 9 68 22v21c0 13-11 23-28 29-17-6-28-16-28-29V22Z" fill="none" stroke="currentColor" opacity=".45"/>
 <path d={motifs[num]||motifs["01"]} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/>
 <text x="40" y="59" fontSize="19" fontWeight="850" textAnchor="middle" fill="currentColor" fontFamily="system-ui">{num}</text></svg>
}
function Bar({value,max}){return <div className="season-progress" role="progressbar" aria-valuemin={0} aria-valuenow={value} aria-valuemax={max}><i style={{width:`${Math.min(1,value/max)*100}%`}}/></div>}
const number=s=>String(s.n).padStart(2,"0");
const daysBetween=(a,b)=>Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000);
function DateLabel({season:s,day}) {
 const until=daysBetween(s.start,day),left=daysBetween(s.end,day);
 return until>0?<>Begins {s.month} 1 · {until}d away</>:left>0?<>{s.dates} · {left}d left</>:<>{s.dates} · Complete</>;
}
function RewardChips({bp,items}) {
 return <div className="season-goal-rewards">
 <span className="season-reward-pill frontier-facility-cost">+{bp} BP</span>
 {items.map(([id,n])=><span className="season-reward-pill" key={id}>{id==="family"?<FamilyCandy species="Eevee" size={20}/>:<ItemIcon id={id} size={20} fitted/>}<span>{n} {rewardName(id,n)}</span></span>)}
 </div>;
}
function totalAwards(s){const items=new Map();let bp=0;for(const r of s.rewards){bp+=r.bp;for(const [id,n] of r.items)items.set(id,(items.get(id)||0)+n);}return {bp,items:[...items]};}
export function SeasonTile({player:p,onOpen}) {
 const view=p.seasonView,s=seasonById(view?.current||view?.next||SEASONS.at(-1).id);
 if(!view||!s)return null;
 const r=stateFor(p,s.id),done=s.targets.filter((n,i)=>goalProgress(r,i)>=n).length;
 return <button className="panel season-tile" onClick={onOpen}><Seal num={number(s)} color={colors[s.n-1]} size={55}/><span><small className="eyebrow">SEASON {s.n} · {view.current?"LIVE":view.next?"UPCOMING":"ARCHIVE"}</small><strong>{s.title}</strong><small><DateLabel season={s} day={view.day}/> · {done}/4 goals</small></span><Icon name="chevron" size={20}/></button>;
}
function Goal({s,i,r,p,claim,busy,readOnly}) {
 const [family,setFamily]=useState("");
 const target=s.targets[i],progress=Math.min(target,goalProgress(r,i)),claimed=!!r.claimed?.[i],reward=s.rewards[i],ready=progress>=target&&!claimed;
 const families=reward.items.some(([id])=>id==="family")?seasonFamilies(p):null;
 return <section className="panel season-goal" data-claimed={claimed}>
  <div className="season-goal-name"><strong>{i===3?s.goals[i].split(":")[0]:["Opening Victory","Frontier Challenger","Frontier Elite"][i]}</strong>
  {claimed?<span className="season-tag done">Claimed</span>:<small>{progress}/{target}</small>}</div>
  <p>{i===3?s.goals[i].split(":").slice(1).join(":").trim():s.goals[i]}</p>{i===3&&p.seasonView?.pyramid?.version===1&&pyramidSeasonSideNote(s)&&<small className="season-side-note"><Icon name="battle" size={14}/>{pyramidSeasonSideNote(s)}</small>}<Bar value={progress} max={target}/>
  <RewardChips {...reward}/>
  {ready&&!readOnly&&families&&<select aria-label="Choose a candy family" value={family} onChange={e=>setFamily(e.target.value)}><option value="">Choose a candy family</option>{families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>}
  {ready&&readOnly&&<small className="muted">Claim in Rivals on iPhone.</small>}{ready&&!readOnly&&<button type="button" className="btn primary" disabled={busy||!!families&&!family} onClick={()=>claim(s.id,i,family||undefined)}>Claim</button>}
 </section>;
}
function Rankings({p,s,api,initialBoard="featured"}) {
 const [board,setBoard]=useState(initialBoard),[scope,setScope]=useState("friends"),[data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{let live=true;setData(null);setError("");api(s.id,board).then(x=>{if(live)setData(x)}).catch(e=>{if(live)setError(e.message||"Couldn't load rankings.")});return()=>{live=false}},[s.id,board]);
 const rows=scope==="friends"?data?.friendRows:data?.rows;
 return <>
 <AppSelect label="Leaderboard" hideLabel value={board} onChange={e=>setBoard(e.target.value)}><option value="featured">Featured challenge</option><option value="annual">Annual standings</option>{p.seasonView?.pyramid?.version===1&&<option value="pyramid">Daily Pyramid</option>}{["tower","factory","castle","arcade","hall"].flatMap(f=>(f==="hall"?["singles"]:["singles","doubles"]).map(format=><option value={f+":"+format} key={f+":"+format}>{f[0].toUpperCase()+f.slice(1)} · {format[0].toUpperCase()+format.slice(1)}</option>))}</AppSelect>
 <section className="panel season-rank"><header><h3>{board==="annual"?"2027 standings":board==="featured"?s.title:board==="pyramid"?"Daily Pyramid":"Ordinary Frontier"}</h3><span className="status-chip">{board==="annual"?"Points":board==="pyramid"?"Best floor":"Best streak"}</span></header>
 <div className="season-scope">{["friends","all"].map(x=><button key={x} className={scope===x?"selected":""} onClick={()=>setScope(x)}>{x==="friends"?"Friends":"All trainers"}</button>)}</div>
 {!data?<p className="muted">{error||"Loading rankings…"}</p>:!rows?.length?<p className="muted">No scores yet.</p>:rows.map(r=><div key={r.name} className={"season-rank-row"+(r.name===p.name?" you":"")}><span className={"season-rank-number r"+r.rank}>{r.rank}</span><span className="season-trainer"><TrainerPortrait avatar={r.avatar}/></span><div><strong>{r.name}{r.name===p.name?" (you)":""}</strong></div><span className="season-score"><strong>{r.score}</strong><small>{board==="annual"?"points":board==="pyramid"?"floors":"wins"}</small></span></div>)}
 </section>
 {board==="pyramid"?<p className="muted small season-center">Best floors cleared on your BP-eligible daily attempts. Practice never ranks. Featured Season crowns and annual standings stay separate.</p>:<section className="panel season-crown"><Seal num="★" size={54}/><div><strong>Season Champion</strong><p>{data?.crowns?.length?data.crowns.map(x=>x.name).join(", "):"Highest featured streak wins if at least two trainers reach Bronze. Ties share the crown."}</p></div></section>}<p className="muted small season-center">Only trainer names, ranks and scores are visible. Teams stay private.</p></>;
}
function Ribbon({p,s,r,onRibbon,busy}){
 const [chosen,setChosen]=useState("");
 if(!s.targets.every((n,i)=>goalProgress(r,i)>=n))return null;
 return <section className="panel season-feature"><h3>Season ribbon</h3>{r.ribbon?<p>Ribbon awarded to your participating Pokémon.</p>:<><p>Choose an owned Pokémon that participated in a scored Frontier win.</p><select aria-label="Ribbon Pokémon" value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Choose Pokémon</option>{p.party.filter(m=>r.participants?.includes(m.id)).map(m=><option key={m.id} value={m.id}>{m.nickname||m.species}</option>)}</select><button className="btn primary" disabled={!chosen||busy} onClick={()=>onRibbon(s.id,chosen)}>Award ribbon</button></>}</section>;
}
function PyramidSeasonCard({p,s,r,live,readOnly,busy,onPyramid,onRanks}){
 const v=p.seasonView,info=v.pyramid,py=p.tower?.pyramid,run=py?.run;
 if(info?.version!==1)return null;
 const used=!!py?.dailyEntry?.used,eligible=!!py?.dailyEntry?.eligible&&!used;
 const canResume=!!run,other=!!v.active&&v.active.facility!=="pyramid";
 const subtitle=run?run.rewardEligible===true?"Daily run active":"Practice run active":used?"Used · Practice only":"Free · Available";
 const action=canResume?"Resume Pyramid expedition":used?"Practice Pyramid":"Enter daily Pyramid";
 return <section className="panel season-feature season-pyramid" aria-label="Pyramid side challenge">
  <div className="season-feature-top"><span className="eyebrow">DAILY SIDE CHALLENGE</span><span className="season-pyramid-icon"><svg aria-hidden="true" width="30" height="26" viewBox="0 0 30 26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M2 24 15 2l13 22H2Zm5-8h16m-13 8 5-8 5 8m-9-16h8"/></svg></span></div>
  <h3>Battle Pyramid</h3><p>Clear as many of the 30 floors as you can. Only the first BP-eligible run each day counts toward this separate monthly leaderboard.</p>
  <div className="season-best"><div><small>Season best</small><strong>{r.boards?.pyramid||0} / 30</strong></div><div><small>Daily attempt</small><strong>{!live?"—":run?"Active":used?"Used":eligible?"Ready":"—"}</strong></div></div>
  {live&&info.unlocked&&!readOnly&&onPyramid&&<><div className="season-entry-status"><small>Today's Pyramid entry</small><span className={used?"season-entry-used":"season-entry-free"}>{subtitle}</span></div>
   <button type="button" className="btn primary" disabled={busy||other} onClick={onPyramid}>{other?"Finish your current streak":action}</button></>}
  {!info.unlocked&&<small className="muted">Become Sinnoh Champion to unlock the Pyramid.</small>}
  {!live&&<small className="muted">{s.end<=v.day?"Season complete. Scores are final.":"Starts with this season. No additional featured entry or tickets required."}</small>}
  {live&&info.unlocked&&readOnly&&<small className="muted">Pyramid expeditions are played in Rivals on iPhone.</small>}
  <button type="button" className="btn secondary" onClick={onRanks}>View Pyramid rankings</button>
  <small className="muted">Separate from the featured ranked entry. Normal BP cap applies; practice does not award BP or rank.</small>
 </section>;
}
export function SeasonPage({player:p,onBack,onEnter,onClaim,onRibbon,loadRanks,busy,initialTab="overview",initialSeasonId=null,readOnly=false,onSelectSeason,onPyramid}) {
 const v=p.seasonView;
 const [tab,setTab]=useState(initialTab),[selected,setSelected]=useState(initialSeasonId),[now,setNow]=useState(Date.now()),[rank,setRank]=useState(null),[rankBoard,setRankBoard]=useState("featured");
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 const s=seasonById(selected||v?.current||v?.next||SEASONS.at(-1).id);
 useEffect(()=>{let live=true;setRank(null);if(tab==="overview"&&v&&s.start<=v.day)loadRanks(s.id,"featured").then(data=>{if(live)setRank(data.rows.find(x=>x.name===p.name)?.rank||null)}).catch(()=>{});return()=>{live=false}},[s.id,tab,v?.day,p.name]);
 if(!v)return null;
 const r=stateFor(p,s.id),live=v.current===s.id;
 const active=v.active, resume=live&&active?.ranked&&active.id===s.id, done=s.targets.filter((n,i)=>goalProgress(r,i)>=n).length;
 const remaining=Math.max(0,(v.resetAt-now)/1000),timer=Math.floor(remaining/3600)+"h "+Math.floor(remaining%3600/60)+"m";
 return <section className="region-browser season-page"><header className="subpage-heading"><BackButton label="Back" onClick={onBack}/><h1 className="page-title season-heading"><Icon name="battle" size={24}/>Frontier Seasons</h1></header>
 <div className="season-nav" role="group" aria-label="Season sections">{[["overview","Overview"],["goals","Goals"],["rankings","Rankings"],["calendar","History"]].map(([id,label])=><button type="button" key={id} className={tab===id?"selected":""} onClick={()=>setTab(id)}>{label}</button>)}</div>
 {tab==="overview"&&<>
 <section className="panel season-hero"><div className="season-hero-main"><div><span className="eyebrow">SEASON {s.n} · {s.month.toUpperCase()} 2027</span><h2>{s.title}</h2><p><DateLabel season={s} day={v.day}/></p></div><Seal num={number(s)} color={colors[s.n-1]}/></div><Bar value={Math.max(0,Math.min(daysBetween(s.end,s.start),daysBetween(v.day,s.start)+1))} max={daysBetween(s.end,s.start)}/></section>
 <section className="panel season-feature"><span className="eyebrow">FEATURED CHALLENGE</span><h3>{s.format}</h3><p>{s.rule}</p><div className="season-best"><div><small>Your best</small><strong>{r.boards?.featured||0} wins</strong></div><div><small>Season rank</small><strong>{rank?"#"+rank:"—"}</strong></div></div>
 {live&&!readOnly&&v.unlocked!==false&&<><div className="season-entry-status"><small>Today's entry</small><span className={v.entryUsed?"season-entry-used":"season-entry-free"}>{v.entryUsed?"Used":"Free · Available"}</span></div>
 <button type="button" className="btn primary" disabled={busy||!resume&&(v.entryUsed||!!active)} onClick={()=>onEnter(s,resume)}>{resume?"Resume ranked streak":v.entryUsed?"Ranked entry used":active?"Finish your current streak":"Enter ranked challenge"}</button>{v.entryUsed&&<small className="muted season-center">Next free entry in {timer}</small>}<button className="btn secondary" onClick={onBack}>Play ordinary Frontier</button></>}
 {!live&&<small className="muted">{s.end<=v.day?"Season complete. Earned rewards remain claimable.":"Ranked entry opens "+s.month+" 1, 2027 at midnight Central."}</small>}
 {v.unlocked===false&&<small className="muted">Become Kanto Champion to enter the Frontier.</small>}{readOnly&&v.unlocked!==false&&<small className="muted">Ranked battles are played in Rivals on iPhone.</small>}
 </section>
 <PyramidSeasonCard p={p} s={s} r={r} live={live} readOnly={readOnly} busy={busy} onPyramid={onPyramid} onRanks={()=>{setRankBoard("pyramid");setTab("rankings")}}/>
 <button className="panel season-reward-shortcut" onClick={()=>setTab("goals")}><span><strong>Season goals</strong><small>{done}/4 completed · {s.rewards.reduce((n,x)=>n+x.bp,0)} BP available across all goals</small><Bar value={done} max={4}/></span><Icon name="chevron" size={20}/></button>
 <button className="panel season-reward-shortcut" onClick={()=>{setRankBoard("featured");setTab("rankings")}}><strong>Leaderboards</strong><Icon name="chevron" size={20}/></button></>}
 {tab==="goals"&&<><div className="panel season-goals-summary"><div><span className="eyebrow">SEASON {s.n} REWARDS</span><h3>{done} / 4 completed</h3><small>{s.rewards.reduce((n,x,i)=>n+(goalProgress(r,i)>=s.targets[i]&&!r.claimed?.[i]?x.bp:0),0)} BP ready · {Object.keys(r.claimed||{}).length} claimed</small></div><Seal num={number(s)} color={colors[s.n-1]} size={52}/></div>{s.targets.map((_,i)=><Goal key={s.id+":"+i} s={s} i={i} r={r} p={p} claim={onClaim} busy={busy} readOnly={readOnly}/>)}{!readOnly&&<Ribbon p={p} s={s} r={r} onRibbon={onRibbon} busy={busy}/>}</>}
 {tab==="rankings"&&<Rankings p={p} s={s} api={loadRanks} initialBoard={rankBoard}/>}
 {tab==="calendar"&&<><section className="panel season-year"><div><span className="eyebrow">2027 SEASON ARCHIVE</span><h3>Season history</h3><p>View ended and upcoming seasons.</p></div><Seal num="27" size={64}/></section><div className="season-calendar">{SEASONS.map(x=><button type="button" className="panel season-calendar-item" key={x.id} onClick={()=>{setSelected(x.id);onSelectSeason?.(x.id);setTab("overview")}}><Seal num={number(x)} size={44} color={colors[x.n-1]}/><div><span className="eyebrow">{x.month.toUpperCase()} · {x.id===v.current?"LIVE":x.start>v.day?"UPCOMING":"ENDED"}</span><strong>{x.title}</strong><small>{x.format}</small><small>{stateFor(p,x.id).boards?.featured||0} wins{p.seasonView.crowns?.includes(x.id)?" · Champion":""}</small></div></button>)}</div></>}
 </section>;
}
export function SeasonNotice({player:p,onClose,onPreview,busy}) {
 const a=p?.seasonView?.announcement,s=seasonById(a?.seasonId);
 if(!a||!s)return null;
 const ending=a.kind==="ending",welcome=a.kind==="welcome",current=seasonById(p.seasonView.current);
 const duration=a.days+(a.days===1?" DAY":" DAYS");
 const headline=welcome?"WELCOME TO SEASON "+s.n:ending?"SEASON "+s.n+" ENDS IN "+duration:"SEASON "+s.n+" BEGINS IN "+duration;
 const description=welcome?(p.seasonView.unlocked===false?"Welcome, Trainer! Become Kanto Champion to enter the Frontier.":s.n===1?"Welcome to the first Frontier Season, Trainer! Your first free ranked entry is ready.":"Welcome back, Trainer! Your next monthly challenge is ready."):ending?"The 2027 Frontier season ends January 1 at midnight Central.":"Starting "+s.month+" 1, 2027 at midnight Central.";
 return createPortal(<div className="catch-summary-backdrop"><section role="dialog" aria-modal="true" aria-label={welcome?"Season welcome":ending?"Season ending":"Season countdown"} className="panel season-notice"><Seal num={number(s)} color={colors[s.n-1]} size={64}/><span className="eyebrow">{headline}</span><h2>{s.title}</h2><p>{description}</p>{a.kind==="preview"&&current&&<p className="muted small">Season {current.n} ends in {a.days} {a.days===1?"day":"days"}.</p>}<p className="muted">{s.format}</p><p className="muted small">{s.rule}</p><strong>Season awards</strong><RewardChips {...totalAwards(s)}/><small className="muted">Earn rewards across four goals. Your lifetime progress stays intact.</small><button className="btn primary" disabled={busy} onClick={()=>onPreview(a.key)}>{welcome?"Explore the season":ending?"View the season":"Preview the season"}</button><button className="btn secondary" disabled={busy} onClick={()=>onClose(a.key)}>Continue</button></section></div>,document.body);
}
