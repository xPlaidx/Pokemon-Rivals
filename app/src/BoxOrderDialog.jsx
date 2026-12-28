import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./art";
import { haptic } from "./haptics";
import { BOX_SIZE } from "../shared/storage.js";

export default function BoxOrderDialog({ boxes, currentBox, busy, onClose, onSave }) {
  const [order,setOrder]=useState(()=>boxes.map((_,i)=>i));
  const [drag,setDrag]=useState(null),[target,setTarget]=useState(null),[error,setError]=useState("");
  const list=useRef(null),gesture=useRef(null),frame=useRef(0);
  const dirty=order.some((i,n)=>i!==n);
  const move=(from,to)=>{
    if(from===to||from<0||to<0||to>=order.length)return;
    setOrder(prev=>{const next=[...prev];next.splice(to,0,next.splice(from,1)[0]);return next});
    haptic("light");
  };
  function locate(x,y){
    const row=document.elementFromPoint(x,y)?.closest("[data-box-order-row]");
    return row && list.current?.contains(row) ? Number(row.dataset.boxOrderRow) : null;
  }
  function track(){
    if(!gesture.current||!list.current)return;
    const g=gesture.current,r=list.current.getBoundingClientRect();
    const speed=g.y<r.top+35?-7:g.y>r.bottom-35?7:0;
    if(speed)list.current.scrollTop+=speed;
    const to=locate(g.x, Math.min(r.bottom-2,Math.max(r.top+2,g.y)));
    if(to!==null){g.to=to;setTarget(to);}
    frame.current=requestAnimationFrame(track);
  }
  function cancel(){cancelAnimationFrame(frame.current);gesture.current=null;setDrag(null);setTarget(null);}
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
  useEffect(()=>{
    const key=e=>{if(e.key==="Escape"&&!busy&&!gesture.current)onClose()};
    document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);
  },[busy,onClose]);
  function start(e,position){
    if(busy||!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current={from:position,to:position,x:e.clientX,y:e.clientY,pointer:e.pointerId};
    setDrag(position);setTarget(position);haptic("medium");
    frame.current=requestAnimationFrame(track);
  }
  function update(e){const g=gesture.current;if(g&&g.pointer===e.pointerId){g.x=e.clientX;g.y=e.clientY;}}
  function drop(e){
    const g=gesture.current;if(!g||g.pointer!==e.pointerId)return;
    const to=locate(e.clientX,e.clientY);
    if(to!==null)move(g.from,to);
    cancel();
  }
  async function save(){
    setError("");
    const result=await onSave(order);
    if(result?.ok)onClose();else setError(result?.error||"Couldn't save this box order. Try again.");
  }
  return createPortal(<div className="modal-backdrop box-reorder-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
    <section className="panel modal box-reorder-dialog" role="dialog" aria-modal="true" aria-label="Reorder boxes">
      <header className="box-reorder-heading"><h2>Reorder boxes</h2><button className="btn back-arrow" aria-label="Close reorder boxes" disabled={busy} onClick={onClose}><Icon name="close"/></button></header>
      <div className="box-reorder-summary"><span>{boxes.length} boxes</span><span>{boxes.filter(b=>b.count===BOX_SIZE).length} full</span></div>
      <p className="muted box-reorder-hint">Drag the handles to move entire boxes. Their names and Pokémon stay together.</p>
      <div className="box-reorder-list" ref={list}>
      {order.map((id,n)=>{
        const box=boxes[id];
        return <div key={id} data-box-order-row={n} className={`box-reorder-row${id===currentBox?" is-current":""}${drag===n?" is-dragging":""}${target===n&&target!==drag?" is-target":""}`}>
          <span className="box-reorder-index">{n+1}</span>
          <div className="box-reorder-name"><strong>{box.label}</strong><small>{box.count}/{BOX_SIZE} stored</small></div>
          <button type="button" className="box-reorder-grip" aria-label={`Move ${box.label}; use up and down arrow keys`} disabled={busy} onPointerDown={e=>start(e,n)} onPointerMove={update} onPointerUp={drop} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{
            if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();move(n,n+(e.key==="ArrowUp"?-1:1));}
          }}><span aria-hidden="true">⠿</span></button>
        </div>
      })}
      </div>
      {error&&<p role="alert" className="release-warning">{error}</p>}
      <div className="button-row"><button type="button" className="btn secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={busy||!dirty} onClick={save}>Save order</button></div>
    </section>
  </div>,document.body);
}
