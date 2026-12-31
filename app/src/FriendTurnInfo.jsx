import React,{useEffect,useState} from "react";
import {Icon} from "./art";

// Countdown is a display of the existing server deadline; no timer policy
// or speed setting is changed. Singles/Doubles have no deadline.
export function FriendTurnClock({turn,deadline}){
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    if(!deadline)return;
    setNow(Date.now());
    const tick=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(tick);
  },[deadline]);
  if(!turn)return null;
  const seconds=deadline?Math.max(0,Math.ceil((deadline-now)/1000)):null;
  const time=seconds==null?null:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
  return <span className={`friend-turn-clock${seconds!==null&&seconds<=15?" is-low":""}`} aria-label={`Turn ${turn}${time?`, ${time} remaining`:""}`}>
    <span>Turn {turn}</span>{time&&<strong>{time}</strong>}
  </span>;
}
export function FriendTurnRecap({lines}){
  if(!lines?.length)return null;
  return <details className="ffa-recap friend-turn-recap">
    <summary><span>Last turn recap</span><Icon name="chevron" size={16}/></summary>
    <ul role="list" aria-label="Most recent action first">{lines.map((l,i)=>{
      const marker=l.indexOf(" · ");
      return <li key={i}>{marker<0?l:<><strong>{l.slice(0,marker)}</strong><span className="friend-recap-effects"><span className="sr-only"> · </span>{l.slice(marker+3)}</span></>}</li>;
    })}</ul>
  </details>;
}
