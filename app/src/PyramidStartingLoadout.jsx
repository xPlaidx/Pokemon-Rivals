import React,{useMemo,useState} from "react";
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
 <div className="pyramid-start-move-preview">{moves.map(id=><span key={id}><b>{name(id)}</b><small className={"type "+catalog.moves[id].type.toLowerCase()}>{catalog.moves[id].type}</small></span>)}</div>
 <small>Unlock base-form level-up moves through mastery and choose your Lv. 5 moveset.</small>
 <button type="button" className="btn secondary" onClick={onConfigure}>Configure moveset</button></section>;
}
export default function PyramidStartingLoadout({row,choice,busy,onSaveMoves}){
 const lib=useMemo(()=>pyramidStartingMoveLibrary(row.species,row),[row]),moves=equippedStartingMoves(row,choice);
 const [replaceSlot,setReplaceSlot]=useState(null),[filter,setFilter]=useState("all"),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const blocked=busy||saving,unlocked=lib.filter(m=>m.unlocked).length;
 const save=async(next)=>{
  if(blocked||!next.length||next.length>4||new Set(next).size!==next.length)return;
  setSaving(true);setMessage("");setError(false);
  try{const result=await onSaveMoves(row.species,next,row.startingLoadoutRevision);if(result?.ok){setReplaceSlot(null);setMessage("Moveset saved");}else{setError(true);setMessage(result?.error||"Could not save your moveset.");}}
  catch(e){setError(true);setMessage(e.message||"Could not save your moveset.");}finally{setSaving(false);}
 };
 const choose=id=>{if(moves.includes(id))return;if(replaceSlot!==null&&moves[replaceSlot])save(moves.map((m,i)=>i===replaceSlot?id:m));else if(moves.length<4)save([...moves,id]);};
 const swap=(i,j)=>{if(j<0||j>=moves.length)return;const next=[...moves];[next[i],next[j]]=[next[j],next[i]];save(next);};
 const shown=lib.filter(m=>filter==="all"||(filter==="available"?m.unlocked:!m.unlocked));
 return <section className="pyramid-full-starting-loadout" aria-label="Starting moveset">
  <div className="pyramid-loadout-card pyramid-start-slots"><header><strong>Starting moves</strong><span>{moves.length}/4</span></header><small>These exact moves and order start every future climb. Changes save automatically.</small>
   <div className="pyramid-start-slot-list">{moves.map((id,i)=><div key={id} className="pyramid-start-slot" data-selected={replaceSlot===i}>
    <button type="button" className="pyramid-start-slot-main" aria-label={"Replace "+name(id)+" in slot "+(i+1)} aria-pressed={replaceSlot===i} disabled={blocked} onClick={()=>setReplaceSlot(replaceSlot===i?null:i)}><span className="pyramid-slot-index">{i+1}</span><span><strong>{name(id)}</strong><MoveFacts id={id}/></span></button>
    <div className="pyramid-start-slot-actions"><button type="button" aria-label={"Move "+name(id)+" up"} disabled={blocked||i===0} onClick={()=>swap(i,i-1)}><Icon name="up" size={16}/></button><button type="button" aria-label={"Move "+name(id)+" down"} disabled={blocked||i===moves.length-1} onClick={()=>swap(i,i+1)}><Icon name="down" size={16}/></button><button type="button" aria-label={"Remove "+name(id)} disabled={blocked||moves.length<=1} onClick={()=>save(moves.filter(m=>m!==id))}><Icon name="close" size={16}/></button></div>
   </div>)}
   {Array.from({length:4-moves.length},(_,i)=><div key={"empty"+i} className="pyramid-start-slot-empty"><span>{moves.length+i+1}</span><small>Empty move slot</small></div>)}</div>
   {replaceSlot!==null?<div className="pyramid-start-replace-note"><small>Choose a move to replace {name(moves[replaceSlot])}.</small><button type="button" disabled={blocked} onClick={()=>setReplaceSlot(null)}>Cancel</button></div>:<small>{moves.length===4?"Tap a slot to replace it with an unlocked move.":"Tap an unlocked move below to equip it."}</small>}
   <div role={error?"alert":"status"} className="pyramid-start-save-status" data-error={error}>{saving?"Saving…":message}</div>
  </div>
  <section className="pyramid-loadout-card pyramid-start-library" aria-label="Base form move library"><header><strong>Move library</strong><span>{unlocked}/{lib.length} unlocked</span></header>
   <div className="pyramid-start-filter" aria-label="Filter move library">{[["all","All"],["available","Unlocked"],["locked","Locked"]].map(([id,label])=><button key={id} type="button" className="btn secondary" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
   {!shown.length&&<small>No moves in this view.</small>}
   {PYRAMID_MOVE_TIERS.map((q,i)=>{const group=shown.filter(m=>m.tier===i);if(!group.length)return null;const locked=group.find(m=>!m.unlocked);return <div key={q.id} className="pyramid-start-library-group"><header><strong>{q.label}</strong><small>{group.filter(m=>m.unlocked).length}/{group.length}</small></header>{locked&&<Requirement m={locked}/>}
   <div>{group.map(m=>{const equipped=moves.includes(m.move);return <button type="button" key={m.move} className="pyramid-start-library-row" data-locked={!m.unlocked} aria-label={(equipped?"Equipped ":m.unlocked?"Equip ":"Locked ")+m.name} disabled={blocked||equipped||!m.unlocked||moves.length===4&&replaceSlot===null} onClick={()=>choose(m.move)}><span><strong>{m.name}</strong><MoveFacts id={m.move} level={m.level}/></span><Icon name={equipped?"check":m.unlocked?"plus":"lock"} size={18}/></button>})}</div></div>})}
  </section>
 </section>;
}
