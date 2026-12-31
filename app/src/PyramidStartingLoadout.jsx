import React,{useEffect,useMemo,useRef,useState} from "react";
import {Icon} from "./art";
import MoveCategory from "./MoveCategory";
import {battleMoveStats} from "./battle-move-stats";
import {catalog} from "../shared/game-data.js";
import {legacyStartingLoadout,pyramidStartingMoveLibrary,PYRAMID_MOVE_TIERS} from "../shared/pyramid-starting-loadout.js";

export const equippedStartingMoves=(row,choice={})=>row.startingLoadout||row.legacyStartingLoadout||legacyStartingLoadout(row.species,row,choice);
const name=id=>catalog.moves[id]?.name||id;
function MoveFacts({id,level}){
 const m=catalog.moves[id],stats=battleMoveStats(m);
 return <span className="pyramid-start-move-facts"><span className={"type "+m.type.toLowerCase()}>{m.type}</span><MoveCategory category={m.category} size={14}/>{stats.power!=="—"&&<small>{stats.power} PWR</small>}<small>{stats.accuracy} ACC</small><small>{m.pp} PP</small>{level!==undefined&&<small>Lv. {level}</small>}</span>;
}
const n=v=>Number(v||0).toLocaleString();
function Requirement({m}){
 const q=m.requirement,p=m.progress;
 return <div className="pyramid-move-requirement"><span data-met={p.floor>=q.floor}>Floor {p.floor}/{q.floor}</span>{q.rank>0&&<span data-met={p.rank>=q.rank}>Rank {p.rank}/{q.rank}</span>}<span data-met={p.damage>=q.damage||p.support>=q.support}>{n(p.damage)}/{n(q.damage)} damage or {n(p.support)}/{n(q.support)} support</span></div>;
}
export function StartingMoveOverview({row,choice,onConfigure}){
 const lib=useMemo(()=>pyramidStartingMoveLibrary(row.species,row),[row]);
 const moves=equippedStartingMoves(row,choice);
 return <section className="pyramid-loadout-card pyramid-start-move-overview" aria-label="Starting moves"><header><strong>Starting moves</strong><span>{lib.filter(m=>m.unlocked).length}/{lib.length} unlocked</span></header>
 <div className="pyramid-start-move-preview">{moves.map((id,i)=><button type="button" key={id} aria-label={"Edit "+name(id)+" starting move"} onClick={()=>onConfigure(i)}><b>{name(id)}</b><small className={"type "+catalog.moves[id].type.toLowerCase()}>{catalog.moves[id].type}</small></button>)}</div>
 <button type="button" className="btn secondary" onClick={()=>onConfigure()}>Edit loadout</button></section>;
}
export default function PyramidStartingLoadout({row,choice,busy,onSaveMoves,initialSlot=null}){
 const lib=useMemo(()=>pyramidStartingMoveLibrary(row.species,row),[row]),moves=equippedStartingMoves(row,choice);
 const [view,setView]=useState(initialSlot!==null?"pick":"slots"),[replaceSlot,setReplaceSlot]=useState(initialSlot),[pendingMove,setPendingMove]=useState(null),[filter,setFilter]=useState(initialSlot!==null?"available":"all"),[query,setQuery]=useState(""),[ordering,setOrdering]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const top=useRef(null),blocked=busy||saving,unlocked=lib.filter(m=>m.unlocked).length;
 const scrollTop=()=>requestAnimationFrame(()=>{const scroll=top.current?.closest(".pyramid-mastery-scroll");if(scroll)scroll.scrollTop=0;});
 useEffect(()=>{scrollTop()},[view]);
 const open=(slot=null,browse=false)=>{setReplaceSlot(slot);setPendingMove(null);setOrdering(false);setQuery("");setFilter(browse?"all":"available");setMessage("");setError(false);setView(browse?"library":"pick");};
 const close=()=>{setView("slots");setReplaceSlot(null);setPendingMove(null);setQuery("");setError(false);setMessage("");};
 const save=async(next,returnToSlots=true)=>{
  if(blocked||!next.length||next.length>4||new Set(next).size!==next.length)return;
  setSaving(true);setMessage("");setError(false);
  try{const result=await onSaveMoves(row.species,next,row.startingLoadoutRevision);if(result?.ok){setReplaceSlot(null);setPendingMove(null);if(returnToSlots)setView("slots");setMessage("Moveset saved");}else{setError(true);setMessage(result?.error||"Could not save your moveset.");}}
  catch(e){setError(true);setMessage(e.message||"Could not save your moveset.");}finally{setSaving(false);}
 };
 const choose=id=>{if(moves.includes(id))return;if(replaceSlot!==null&&moves[replaceSlot])save(moves.map((m,i)=>i===replaceSlot?id:m));else if(moves.length<4)save([...moves,id]);else{setPendingMove(id);setView("slots");setMessage("");}};
 const slotClick=i=>{if(pendingMove){save(moves.map((m,j)=>i===j?pendingMove:m));return;}open(i);};
 const swap=(i,j)=>{if(j<0||j>=moves.length)return;const next=[...moves];[next[i],next[j]]=[next[j],next[i]];save(next,false);};
 const term=query.trim().toLowerCase(),shown=lib.filter(m=>(filter==="all"||(filter==="available"?m.unlocked:!m.unlocked))&&(!term||m.name.toLowerCase().includes(term)||catalog.moves[m.move]?.type?.toLowerCase().includes(term)));
 const status=<div role={error?"alert":"status"} className="pyramid-start-save-status" data-error={error}>{saving?"Saving…":message}</div>;
 return <section ref={top} className="pyramid-full-starting-loadout pyramid-direct-loadout" data-choosing={view!=="slots"} aria-label="Starting moveset">
 {view==="slots"?<div className="pyramid-loadout-card pyramid-start-slots"><header><strong>Starting moves <small>{moves.length}/4</small></strong><button type="button" className="pyramid-order-toggle" aria-pressed={ordering} disabled={blocked||!!pendingMove} onClick={()=>setOrdering(v=>!v)}><Icon name={ordering?"check":"up"} size={15}/>{ordering?"Finish order":"Reorder"}</button></header>
  {pendingMove&&<div className="pyramid-start-replace-note"><small>Replace with <b>{name(pendingMove)}</b> · tap a slot</small><button type="button" onClick={()=>setPendingMove(null)}>Cancel</button></div>}
  <div className="pyramid-start-slot-list">{moves.map((id,i)=><div key={id} className="pyramid-start-slot" data-ordering={ordering}>
    <button type="button" className="pyramid-start-slot-main" aria-label={"Replace "+name(id)+" in slot "+(i+1)} disabled={blocked||ordering} onClick={()=>slotClick(i)}><span className="pyramid-slot-index">{i+1}</span><span><strong>{name(id)}</strong><MoveFacts id={id}/></span>{!ordering&&<Icon name="chevron" className="pyramid-slot-chevron" size={17}/>}</button>
    {ordering&&<div className="pyramid-start-slot-actions"><button type="button" aria-label={"Move "+name(id)+" up"} disabled={blocked||i===0} onClick={()=>swap(i,i-1)}><Icon name="up" size={16}/></button><button type="button" aria-label={"Move "+name(id)+" down"} disabled={blocked||i===moves.length-1} onClick={()=>swap(i,i+1)}><Icon name="down" size={16}/></button><button type="button" aria-label={"Remove "+name(id)} disabled={blocked||moves.length<=1} onClick={()=>save(moves.filter(m=>m!==id),false)}><Icon name="close" size={16}/></button></div>}
  </div>)}
  {!ordering&&moves.length<4&&<button type="button" className="pyramid-start-slot-empty pyramid-add-start-move" disabled={blocked} onClick={()=>open(moves.length)}><span className="pyramid-slot-index">{moves.length+1}</span><strong>Add move</strong><Icon name="plus" size={18}/></button>}</div>
  {status}
  <button type="button" className="btn secondary pyramid-open-move-library" disabled={blocked} onClick={()=>open(null,true)}><strong>Move library</strong><small>{unlocked}/{lib.length} unlocked</small><Icon name="chevron" size={17}/></button>
 </div>:<section className="pyramid-loadout-card pyramid-start-library" aria-label="Base form move library"><header><button type="button" className="pyramid-library-back" disabled={blocked} onClick={close} aria-label="Back to starting moves"><Icon name="back" size={19}/><strong>{view==="library"?"Move library":replaceSlot!==null&&moves[replaceSlot]?"Replace "+name(moves[replaceSlot]):"Add move"}</strong></button><span>{unlocked}/{lib.length} unlocked</span></header>
   <label className="pyramid-roster-search pyramid-move-search"><Icon name="search" size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search moves or type" aria-label="Search starting moves"/></label>
   <div className="pyramid-start-filter" aria-label="Filter move library">{[["all","All"],["available","Unlocked"],["locked","Locked"]].map(([id,label])=><button key={id} type="button" className="btn secondary" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
   {status}
   {!shown.length&&<small>No moves match.</small>}
   {PYRAMID_MOVE_TIERS.map((q,i)=>{const group=shown.filter(m=>m.tier===i);if(!group.length)return null;const locked=group.find(m=>!m.unlocked);return <div key={q.id} className="pyramid-start-library-group"><header><strong>{q.label}</strong><small>{group.filter(m=>m.unlocked).length}/{group.length}</small></header>{locked&&<Requirement m={locked}/>}
   <div>{group.map(m=>{const equipped=moves.includes(m.move);return <button type="button" key={m.move} className="pyramid-start-library-row" data-locked={!m.unlocked} aria-label={(equipped?"Equipped ":m.unlocked?"Equip ":"Locked ")+m.name} disabled={blocked||equipped||!m.unlocked} onClick={()=>choose(m.move)}><span><strong>{m.name}</strong><MoveFacts id={m.move} level={m.level}/></span><Icon name={equipped?"check":m.unlocked?"plus":"lock"} size={18}/></button>})}</div></div>})}
  </section>}
 </section>;
}
