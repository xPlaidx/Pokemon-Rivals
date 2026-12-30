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
 const score=row.incompleteHistory&&!row.score?"—":(row.incompleteHistory?"≥":"")+Number(row.score||0).toLocaleString();
 return <li className="friend-frontier-rank-row" data-self={row.you||undefined} data-ranked={row.rank!=null} aria-label={row.name+(row.you?", you":"")+", "+(row.rank==null?"unranked":"rank "+row.rank)+", "+(row.incompleteHistory?(row.score?"at least "+row.score+" "+metric:"no verified ordinary record"):row.score+" "+metric)}>
  <span className="friend-frontier-rank-position" data-place={row.rank&&row.rank<=3?row.rank:undefined}>{rank}</span>
  <span className="friend-frontier-rank-avatar"><TrainerPortrait avatar={row.avatar}/></span>
  <span className="friend-frontier-rank-name"><strong>{row.name}</strong>{row.you&&<small>You</small>}</span>
  <span className="friend-frontier-rank-score"><strong>{score}</strong><small>{row.incompleteHistory&&!row.score?"Unverified":!row.score?"No record":metric==="floors"?(row.score===1?"floor":"floors"):(row.score===1?"win":"wins")}</small></span>
 </li>;
}

export default function FrontierFriendRankingsPage({onBack,loadRanks}){
 const [facility,setFacility]=useState("tower"),[format,setFormat]=useState("singles");
 const [data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const [info,setInfo]=useState(false),[attempt,setAttempt]=useState(0);
 const selected=FRIEND_RANK_FACILITIES.find(f=>f.id===facility),board=friendRankBoard(facility,format);
 const rankLoader=useRef(loadRanks);rankLoader.current=loadRanks;
 const refresh=()=>setAttempt(n=>n+1);
 useEffect(()=>{
   let live=true;
   setLoading(true);setData(old=>old?.board===board?old:null);setError("");
   Promise.resolve().then(()=>rankLoader.current(board)).then(result=>{
     if(result?.version!==FRONTIER_FRIEND_RANKINGS_VERSION||result.board!==board||!Array.isArray(result.rows))throw Error("Rankings are unavailable on this server.");
     if(live)setData(result);
   }).catch(e=>{if(live){setData(null);setError(e?.message||"Couldn't load rankings.");}}).finally(()=>{if(live)setLoading(false)});
   return()=>{live=false};
 },[board,attempt]);
 useEffect(()=>{
   const visible=()=>{if(!document.hidden)refresh()};
   document.addEventListener("visibilitychange",visible);
   return()=>document.removeEventListener("visibilitychange",visible);
 },[]);
 const rows=data?.board===board?data.rows:null;
 const ranked=rows?.filter(r=>r.rank!=null).length||0;
 return <section className="region-browser frontier-friend-rankings-page" aria-label="Frontier Friend Rankings">
   <header className="subpage-heading">
     <BackButton label="Back to Battle Frontier" onClick={onBack}/>
     <h1 className="page-title">Friend Rankings</h1>
     <button type="button" className="icon-button" aria-label="About Friend Rankings" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Icon name="info" size={22}/></button>
   </header>
   {info&&<aside className="panel friend-frontier-rank-info" aria-label="Ranking rules">
     <p>Compare all-time ordinary win streaks. Featured ranked Season attempts are excluded. Pyramid shows your best cleared floor on any climb, including practice.</p>
     <p>Only you and accepted friends appear. Ties share their place; unverified old records are shown as a minimum (≥) or a dash.</p>
   </aside>}
   <div className="friend-frontier-rank-filters">
     <AppSelect label="Facility" hideLabel value={facility} onChange={e=>{setFacility(e.target.value);if(!FRIEND_RANK_FACILITIES.find(f=>f.id===e.target.value)?.formats.includes(format))setFormat("singles")}}>
       {FRIEND_RANK_FACILITIES.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
     </AppSelect>
     {selected.formats.length>1?<FrontierFormat value={format} onChange={setFormat}/>:<span className="friend-frontier-format-label">{facility==="pyramid"?"All climbs · Practice included":"Singles"}</span>}
   </div>
   <section className="panel friend-frontier-rank-board" aria-label={selected.name+" "+(selected.metric==="floors"?"best floor":"best streak")+" rankings"} aria-busy={loading}>
     <header className="friend-frontier-rank-board-head">
       <div><h2>{selected.metric==="floors"?"Best floor":"Best streak"}</h2><small>All-time · Friends only</small></div>
       <button type="button" className="icon-button" aria-label="Refresh rankings" disabled={loading} onClick={refresh}><Icon name="refresh" size={20}/></button>
     </header>
     {rows&&<div className="friend-frontier-rank-count"><span>{ranked} ranked</span><span>{data.friends} {data.friends===1?"friend":"friends"} + you</span></div>}
     {!rows?(error?<div className="friend-frontier-rank-state" role="alert"><strong>Rankings unavailable</strong><p>{error}</p><button type="button" className="btn secondary" onClick={refresh}>Try again</button></div>:<div className="friend-frontier-rank-state" role="status">Loading rankings…</div>):<>
       <ol className="friend-frontier-rank-list" aria-label="Ranked trainers">{rows.map(row=><RankRow key={row.name} row={row} metric={selected.metric}/>)}</ol>
       {!ranked&&<p className="friend-frontier-rank-empty">No scores yet. {facility==="pyramid"?"Clear a floor":"Win a battle"} to earn a place.</p>}
       {data.friends===0&&<p className="friend-frontier-rank-empty">Add friends to compare records.</p>}
     </>}
   </section>
 </section>;
}
