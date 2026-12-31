import React,{useEffect,useRef,useState} from "react";
import {Icon,TrainerPortrait} from "./art";
import {AppSelect,BackButton} from "./ui";
import {FrontierFormat} from "./FrontierFormat";
import {FRONTIER_FRIEND_RANKINGS_VERSION,FRIEND_RANK_FACILITIES,friendRankBoard} from "../shared/frontier-friend-rankings.js";
import "./frontier-friend-rankings.css";

function Podium({size=24}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M3 21h18M4 21v-8h5v8m0 0V8h6v13m0 0v-5h5v5M12 2v3m-3.5-.3 1 1m6-.7-1 1"/>
 </svg>;
}
export function FrontierFriendRankingsTile({onOpen}){
 return <button type="button" className="panel frontier-friend-rankings-tile" onClick={onOpen}>
   <span className="frontier-friend-rankings-emblem"><Podium size={27}/></span>
   <span className="frontier-friend-rankings-tile-copy"><strong>Friend Rankings</strong><small>All-time Frontier records</small></span>
   <Icon name="chevron" size={20}/>
 </button>;
}

function RankRow({row,metric}){
 const rank=row.rank==null?"—":row.rank;
 const ascension=metric==="ascension";
 const score=ascension?(row.score==null?"—":"A"+row.score):row.incompleteHistory&&!row.score?"—":(row.incompleteHistory?"≥":"")+Number(row.score||0).toLocaleString();
 const unit=metric==="floors"?"floor":metric==="ranks"?"rank":metric==="types"?"type":"win";
 const label=ascension?(row.score==null?"Not cleared":"Cleared"):row.incompleteHistory&&!row.score?"Unverified":!row.score?"No record":unit+(row.score===1||metric==="ranks"?"":"s");
 return <li className="friend-frontier-rank-row" data-self={row.you||undefined} data-ranked={row.rank!=null} aria-label={row.name+(row.you?", you":"")+", "+(row.rank==null?"unranked":"rank "+row.rank)+", "+(row.incompleteHistory?(row.score?"at least "+row.score+" "+unit:"no verified ordinary record"):ascension?(row.score==null?"no confirmed Ascension clear":"Ascension "+row.score+" cleared"):row.score+" "+unit)}>
  <span className="friend-frontier-rank-position" data-place={row.rank&&row.rank<=3?row.rank:undefined}>{rank}</span>
  <span className="friend-frontier-rank-avatar"><TrainerPortrait avatar={row.avatar}/></span>
  <span className="friend-frontier-rank-name"><strong>{row.name}</strong>{row.you&&<small>You</small>}</span>
  <span className="friend-frontier-rank-score"><strong>{score}</strong><small>{label}</small></span>
 </li>;
}

function placeholderEntries(facility){
 const primary=facility==="pyramid"?{id:"floor",title:"Highest floor cleared"}:{id:"streak",title:"Best streak"};
 return facility==="pyramid"?[primary,{id:"ascension",title:"Highest Ascension cleared"}]:
   [primary,{id:"career",title:"Career wins"},...(facility==="hall"?[{id:"type-rank",title:"Highest type rank"},{id:"types",title:"Types defeated"}]:[])];
}

function RankPlaceholderRows({count}){
 return <div className="friend-frontier-rank-list friend-frontier-rank-placeholders" aria-hidden="true">
   {Array.from({length:count},(_,i)=><div key={i} className="friend-frontier-rank-row friend-frontier-rank-placeholder">
     <span className="rank-placeholder-position"/><span className="rank-placeholder-avatar"/>
     <span className="rank-placeholder-name"/><span className="rank-placeholder-score"/>
   </div>)}
 </div>;
}

function RankBoard({entry,facility,first,loading,refresh,friends,placeholderCount,error}){
 const ready=Array.isArray(entry.rows),ranked=ready?entry.rows.filter(r=>r.rank!=null).length:0;
 return <section className="panel friend-frontier-rank-board" aria-label={facility.name+" "+entry.title.toLowerCase()+" rankings"} aria-busy={loading}>
   <header className="friend-frontier-rank-board-head">
     <div><h2>{entry.title}</h2><small>{ready?ranked+" ranked"+(first?" · All-time · Friends only":""):error?"Unavailable":first?<span role="status">Loading rankings…</span>:"All-time · Friends only"}</small></div>
     {first&&<button type="button" className="icon-button" aria-label="Refresh rankings" disabled={loading} onClick={refresh}><Icon name="refresh" size={20}/></button>}
   </header>
   {ready?<><ol className="friend-frontier-rank-list" aria-label={first?"Ranked trainers":entry.title+" ranked trainers"}>{entry.rows.map(row=><RankRow key={row.name} row={row} metric={entry.metric}/>)}</ol>
   {entry.rows.some(r=>r.incompleteHistory)&&<p className="friend-frontier-rank-empty">≥ verified minimum; ranked by verified wins.</p>}
   {!ranked&&<p className="friend-frontier-rank-empty">{entry.metric==="ascension"?"No recorded summit clears.":entry.id==="career"?"No verified career wins.":entry.id==="type-rank"||entry.id==="types"?"No type records yet.":`No scores yet. ${entry.metric==="floors"?"Clear a floor":"Win a battle"} to earn a place.`}</p>}
   {first&&friends===0&&<p className="friend-frontier-rank-empty">Add friends to compare records.</p>}</>:
   error?<div className="friend-frontier-rank-state" role="alert"><strong>Rankings unavailable</strong><p>{error}</p><button type="button" className="btn secondary" onClick={refresh}>Try again</button></div>:<RankPlaceholderRows count={placeholderCount}/>}
 </section>;
}

export default function FrontierFriendRankingsPage({onBack,loadRanks,initialFriendCount}){
 const [facility,setFacility]=useState("tower"),[format,setFormat]=useState("singles");
 const [request,setRequest]=useState(null);
 const lastRowCount=useRef(null);
 const [info,setInfo]=useState(false),[attempt,setAttempt]=useState(0);
 const selected=FRIEND_RANK_FACILITIES.find(f=>f.id===facility),board=friendRankBoard(facility,format);
 const rankLoader=useRef(loadRanks);rankLoader.current=loadRanks;
 const refresh=()=>setAttempt(n=>n+1);
 useEffect(()=>{
   let live=true;
   setRequest(old=>({board,attempt,status:"loading",data:old?.board===board?old.data:null}));
   Promise.resolve().then(()=>rankLoader.current(board)).then(result=>{
     if(result?.version!==FRONTIER_FRIEND_RANKINGS_VERSION||result.board!==board||!Array.isArray(result.rows))throw Error("Rankings are unavailable on this server.");
     if(live){lastRowCount.current=Math.max(1,Math.min(12,result.rows.length));setRequest({board,attempt,status:"ready",data:result});}
   }).catch(e=>{if(live)setRequest({board,attempt,status:"error",data:null,error:e?.message||"Couldn't load rankings."});});
   return()=>{live=false};
 },[board,attempt]);
 useEffect(()=>{
   const visible=()=>{if(!document.hidden)refresh()};
   document.addEventListener("visibilitychange",visible);
   return()=>document.removeEventListener("visibilitychange",visible);
 },[]);
 const current=request?.board===board&&request.attempt===attempt;
 const loading=!current||request.status==="loading",error=current&&request.status==="error"?request.error:"";
 const data=request?.board===board?request.data:null;
 const rows=data?.board===board?data.rows:null;
 // Older servers return the single primary metric only; keep it readable.
 const entries=rows?(Array.isArray(data.boards)&&data.boards.length&&data.boards.every(b=>typeof b.title==="string"&&Array.isArray(b.rows))?data.boards:[{id:facility==="pyramid"?"floor":"streak",title:facility==="pyramid"?"Highest floor cleared":"Best streak",metric:selected.metric,rows}]):placeholderEntries(facility);
 return <section className="region-browser frontier-friend-rankings-page" aria-label="Frontier Friend Rankings">
   <header className="subpage-heading">
     <BackButton label="Back to Battle Frontier" onClick={onBack}/>
     <h1 className="page-title">Friend Rankings</h1>
     <button type="button" className="icon-button" aria-label="About Friend Rankings" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Icon name="info" size={22}/></button>
   </header>
   {info&&<aside className="panel friend-frontier-rank-info" aria-label="Ranking rules">
     <p>Compare ordinary win streaks, career wins and Hall type records. Featured ranked Season attempts are excluded. Pyramid includes repeat climbs and ranks fully cleared floors and confirmed summit Ascension clears, not merely unlocked difficulty.</p>
     <p>Only you and accepted friends appear. Ties share their place; unverified old records are shown as a minimum (≥) or a dash.</p>
   </aside>}
   <div className="friend-frontier-rank-filters">
     <AppSelect label="Facility" hideLabel value={facility} onChange={e=>{setFacility(e.target.value);if(!FRIEND_RANK_FACILITIES.find(f=>f.id===e.target.value)?.formats.includes(format))setFormat("singles")}}>
       {FRIEND_RANK_FACILITIES.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
     </AppSelect>
     {selected.formats.length>1?<FrontierFormat value={format} onChange={setFormat}/>:<span className="friend-frontier-format-label">{facility==="pyramid"?"All climbs":"Singles"}</span>}
   </div>
   <div className="friend-frontier-rank-boards">
     {(error?entries.slice(0,1):entries).map((entry,i)=><RankBoard key={entry.id} entry={entry} facility={selected} first={i===0} loading={loading} refresh={refresh} friends={data?.friends} placeholderCount={lastRowCount.current??Math.max(1,Math.min(12,Number.isInteger(initialFriendCount)?initialFriendCount+1:3))} error={error}/>)}
   </div>

 </section>;
}
