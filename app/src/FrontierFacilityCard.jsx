import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";

// Keep the main card and fixed-size management action as sibling controls.
// Resuming a streak must not resize the grid or require opening its options.
export default function FrontierFacilityCard({ facility, name, art, busy, onOpen, expanded, children, details, retire, error, onDismissError, activeHelp, active=!!retire, format }) {
  const [manage,setManage]=useState(false),[confirm,setConfirm]=useState(false);
  const trigger=useRef(null);
  const title=name.replace(/ · Doubles$/,"");
  const short=title.replace(/^Battle /,"");
  const show=!!retire&&(manage||!!details);
  useEffect(()=>{if(!retire){setManage(false);setConfirm(false);}},[!!retire]);
  function close(){
    if(busy)return;
    setConfirm(false);setManage(false);
    if(details)onOpen();
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  async function finish(){
    if(busy)return;
    const response=await retire?.();
    if(response?.ok!==false){setConfirm(false);setManage(false);}
  }
  return (
    <>
      <section className="panel expedition-region frontier-facility frontier-location-card" data-facility={facility} data-active={active} data-expanded-details={false} aria-label={name}>
        {art}
        <span className="region-card-shade" aria-hidden="true" />
        <button type="button" className="frontier-location-open" aria-expanded={expanded} disabled={busy} onClick={onOpen}>
          {children}
        </button>
        {retire && <button ref={trigger} className="frontier-run-options" type="button" aria-label={"Manage "+title+" run"} aria-haspopup="dialog" disabled={busy} onClick={()=>{setConfirm(false);setManage(true);}}><span aria-hidden="true">•••</span></button>}
      </section>
      {show&&createPortal(<div className="catch-summary-backdrop" data-frontier-entry-surface="true" data-gesture-lock onClick={e=>{if(e.target===e.currentTarget&&!confirm)close();}}>
        <section className="panel catch-summary frontier-run-dialog" role="dialog" aria-modal="true" aria-label={confirm?"Confirm retirement":title+" run"} onClick={e=>e.stopPropagation()}>
          <header className="catch-summary-heading frontier-run-dialog-head"><div><span className="eyebrow">ACTIVE RUN{format==="doubles"?" · DOUBLES":""}</span><h2>{title}</h2></div><div className="frontier-guide-controls">{!confirm&&activeHelp}<button type="button" className="icon-button" disabled={busy} aria-label="Close" onClick={()=>confirm?setConfirm(false):close()}><Icon name="close"/></button></div></header>
          <div className="frontier-run-dialog-body" hidden={confirm}>
            {details||<><p>Your current streak is saved. Resume where you left off.</p><button type="button" className="btn primary" disabled={busy} onClick={()=>{setManage(false);onOpen();}}>Resume</button></>}
            <button type="button" className="btn secondary frontier-retire" disabled={busy} aria-label={"Retire from "+short} onClick={()=>setConfirm(true)}>Retire</button>
          </div>
          {confirm&&<div className="frontier-run-dialog-body"><h3>Retire from {title}?</h3><p>Your current streak ends. Your earned Battle Points and records are kept.</p><button type="button" className="btn secondary" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button><button type="button" className="btn danger frontier-retire-confirm" disabled={busy} onClick={finish}>Retire from {short}</button></div>}
        </section>
      </div>,document.body)}
      {error&&createPortal(<div className="catch-summary-backdrop" data-gesture-lock onClick={e=>{if(e.target===e.currentTarget)onDismissError?.();}}><section className="panel catch-summary frontier-run-dialog" role="dialog" aria-modal="true" aria-label={title+" entry unavailable"}><h2>{title}</h2><p role="status">{error}</p><button type="button" className="btn primary" onClick={onDismissError}>Done</button></section></div>,document.body)}
    </>
  );
}
