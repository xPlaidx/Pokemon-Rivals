import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon,Sprite} from "./art";
import {speciesLabel} from "../shared/game-data.js";
import {ITEMS} from "../shared/items.js";
import "./roster-order.css";

export const swapRosterSlots=(ids,from,to)=>{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=ids.length||to>=ids.length||from===to)return ids;
 const next=[...ids];[next[from],next[to]]=[next[to],next[from]];return next;
};
export const moveRosterSlot=(ids,from,to)=>{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=ids.length||to>=ids.length||from===to)return ids;
 const next=[...ids];const [id]=next.splice(from,1);next.splice(to,0,id);return next;
};
export function rosterMonView(player,id,{builds={},items={},lockedBuilds=null}={}){
 const mon=player?.party?.find(c=>c.id===id);if(!mon)return null;
 const build=lockedBuilds?lockedBuilds[id]:player.builds?.find(b=>b.id===builds[id]);
 const item=lockedBuilds?build?.item:Object.hasOwn(items,id)?items[id]:build?build.item:mon.heldItem;
 return {...mon,label:mon.nickname||speciesLabel(mon.species),subtitle:[build?.name,item?(ITEMS[item]?.name||item):null].filter(Boolean).join(" · ")};
}
function Grip({size=18}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{[6,12,18].flatMap(y=>[9,15].map(x=><circle key={x+"-"+y} cx={x} cy={y} r="1.6"/>))}</svg>}
const keyOf=ids=>JSON.stringify(ids);
const nameOf=mon=>mon?.label||mon?.nickname||speciesLabel(mon?.species)||"Pokémon";
const roleAt=(index,leadCount)=>index<leadCount?(leadCount===1?"Lead":"Lead "+(index+1)):"Slot "+(index+1);

/** A local order draft: no member is added, removed, or assigned another
 * member's build/item. Tap two slots to swap, or drag a handle to insert. */
export default function RosterOrder({ids,getMon,onOrder,busy=false,disabled=false,leadCount=1,triggerLabel="Reorder",title="Reorder team"}){
 const [draft,setDraft]=useState(null),[armed,setArmed]=useState(null),[dragged,setDragged]=useState(null),[target,setTarget]=useState(null),[status,setStatus]=useState("");
 const list=useRef(null),drag=useRef(null),start=useRef(null),trigger=useRef(null),closeButton=useRef(null);
 const orderKey=keyOf(ids),blocked=disabled||busy||ids.length<2;
 const close=()=>{setDraft(null);setArmed(null);setDragged(null);setTarget(null);setStatus("");drag.current=null;};
 useEffect(()=>{if(draft&&(blocked||start.current!==orderKey))close();},[blocked,orderKey,draft!=null]);
 useEffect(()=>{if(!draft)return;closeButton.current?.focus({preventScroll:true});const opener=trigger.current;return()=>{requestAnimationFrame(()=>{if(opener?.isConnected&&document.activeElement===document.body)opener.focus({preventScroll:true});});};},[draft!=null]);
 if(ids.length<2&&!draft)return null;
 const open=()=>{if(blocked)return;start.current=orderKey;setDraft([...ids]);setArmed(null);setStatus("");};
 const swap=index=>{
  if(blocked||drag.current)return;
  if(armed==null){setArmed(index);setStatus("Choose another slot to swap.");return;}
  if(armed===index){setArmed(null);setStatus("");return;}
  const a=nameOf(getMon(draft[armed])),b=nameOf(getMon(draft[index]));
  setDraft(now=>swapRosterSlots(now,armed,index));setArmed(null);setStatus(a+" and "+b+" swapped.");
 };
 const locate=(x,y)=>{
  const hit=document.elementFromPoint(x,y)?.closest("[data-roster-index]");
  if(!hit||!list.current?.contains(hit))return null;
  const index=Number(hit.dataset.rosterIndex);
  return Number.isInteger(index)&&index>=0&&index<draft.length?index:null;
 };
 const down=(e,index)=>{
  if(blocked||drag.current||e.button!==0&&e.pointerType==="mouse")return;
  drag.current={pointer:e.pointerId,from:index,x:e.clientX,y:e.clientY,moved:false,to:index};
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
  setArmed(null);setStatus("");
 };
 const move=e=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId||blocked)return;
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
  if(!d.moved){d.moved=true;setDragged(d.from);}
  const box=list.current?.getBoundingClientRect();
  if(box){const threshold=22;if(e.clientY<box.top+threshold&&e.clientY>=box.top)list.current.scrollBy(0,-13);else if(e.clientY>box.bottom-threshold&&e.clientY<=box.bottom)list.current.scrollBy(0,13);}
  d.to=locate(e.clientX,e.clientY);setTarget(d.to);
 };
 const finish=(e,cancel=false)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  drag.current=null;setDragged(null);setTarget(null);
  try{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}catch{}
  if(cancel||blocked)return;
  if(!d.moved){return;}
  const to=locate(e.clientX,e.clientY)??d.to;
  if(to!=null&&to!==d.from){
   const label=nameOf(getMon(draft[d.from]));setDraft(now=>moveRosterSlot(now,d.from,to));setStatus(label+" moved to slot "+(to+1)+".");
  }
 };
 const keyboardMove=(e,index)=>{
  if(blocked||!["ArrowUp","ArrowDown"].includes(e.key))return;
  e.preventDefault();const to=index+(e.key==="ArrowUp"?-1:1);if(to<0||to>=draft.length)return;
  setDraft(now=>moveRosterSlot(now,index,to));setArmed(null);setStatus(nameOf(getMon(draft[index]))+" moved to slot "+(to+1)+".");
 };
 return <><button type="button" ref={trigger} className="btn secondary roster-order-trigger" disabled={blocked} aria-label={title} onClick={open}><Grip size={16}/>{triggerLabel}</button>
 {draft&&createPortal(<div className="catch-summary-backdrop roster-order-backdrop" onClick={e=>{if(e.target===e.currentTarget)close();}}>
  <section role="dialog" aria-modal="true" aria-label={title} className="panel catch-summary roster-order-modal" data-popup-layout="framed" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}}}>
   <header className="catch-summary-heading roster-order-heading"><h2>{title}</h2><button type="button" ref={closeButton} className="icon-button" aria-label="Close reorder" onClick={close}><Icon name="close"/></button></header>
   <p className="roster-order-help">Drag a handle to move a Pokémon, or tap two slots to swap.</p>
   <div ref={list} className="roster-order-list" aria-label="Ordered team">
    {draft.map((id,index)=>{const mon=getMon(id),label=nameOf(mon),slot=roleAt(index,leadCount);return <div key={String(id)} className="roster-order-row" data-roster-index={index} data-dragged={dragged===index} data-drop={target===index&&dragged!==index} data-armed={armed===index}>
     <button type="button" className="roster-order-slot" aria-pressed={armed===index} aria-label={"Slot "+(index+1)+", "+label+", "+slot} disabled={blocked} onClick={()=>swap(index)}>
      <span className="roster-order-number">{index+1}</span><Sprite species={mon?.species} form={mon?.form} shiny={mon?.shiny} gender={mon?.gender} size={40}/>
      <span className="roster-order-copy"><strong>{label}</strong><small>{slot}{mon?.subtitle?" · "+mon.subtitle:""}</small></span>
     </button>
     <button type="button" className="roster-order-grip" disabled={blocked} aria-label={"Drag "+label} title="Drag or use the up/down arrow keys" onPointerDown={e=>down(e,index)} onPointerMove={move} onPointerUp={finish} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId)finish(e,true);}} onKeyDown={e=>keyboardMove(e,index)}><Grip size={24}/></button>
    </div>})}
   </div>
   <p className="sr-only" role="status">{status}</p>
   <div className="roster-order-footer"><button type="button" className="btn secondary" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={blocked} onClick={()=>{if(!blocked&&start.current===orderKey){onOrder([...draft]);close();}}}>Done</button></div>
  </section>
 </div>,document.body)}
 </>;
}
