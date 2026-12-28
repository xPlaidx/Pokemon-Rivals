import React, { useEffect, useId, useRef, useState } from "react";
import { availableBuildTraining, currentBuildTraining } from "../shared/build-training.js";
import "./trained-build-preview.css";
import { HoldButton } from "./quantity";
import { Icon } from "./art.jsx";

const abbreviations={hp:"HP",atk:"Atk",def:"Def",spa:"SpA",spd:"SpD",spe:"Spe"};
const rows = [["HP","hp"],["Attack","atk"],["Defense","def"],["Sp. Atk","spa"],["Sp. Def","spd"],["Speed","spe"]];

// WKWebView can pan its visual viewport as the keyboard animates in. The
// popup already fits that viewport; the focused number must also scroll
// inside the popup's own scroller rather than moving the page behind it.
function useKeepEVInputVisible(root) {
  useEffect(() => {
    let frame=0, timers=[], fittedDialog=null;
    const resetFit=()=>{if(fittedDialog)delete fittedDialog.dataset.evKeyboardCompact;fittedDialog=null;};
    const vv=window.visualViewport;
    let restingHeight=vv?.height??window.innerHeight;
    function reveal() {
      frame=0;
      const field=document.activeElement;
      const height=vv?.height??window.innerHeight;
      if (!root.current?.contains(field) || !field?.matches("[data-training-value]")) {resetFit();if(!document.documentElement.dataset.keyboard)restingHeight=height;return;}
      if ((vv?.scale??1)>1.05) {resetFit();return;}
      const keyboard=Math.max(window.innerHeight,restingHeight)-height>100;
      if(!keyboard){resetFit();return;}
      const visibleTop=vv?.offsetTop??0, visibleBottom=visibleTop+height;
      const dialog=field.closest('[role="dialog"]');
      if(!dialog){resetFit();return;}
      if(fittedDialog!==dialog){resetFit();fittedDialog=dialog;}
      // On very short visual viewports, temporarily make the save bar
      // (and in landscape, title bar) yield to the focused editor.
      if(height<320)dialog.dataset.evKeyboardCompact=height<220?"all":"footer";
      else delete dialog.dataset.evKeyboardCompact;
      let scroller=field.parentElement;
      while(scroller&&scroller!==dialog){
        if(["auto","scroll"].includes(getComputedStyle(scroller).overflowY)&&scroller.scrollHeight>scroller.clientHeight+1)break;
        scroller=scroller.parentElement;
      }
      if(!scroller)return;
      const bounds=scroller.getBoundingClientRect(), input=field.getBoundingClientRect();
      let top=Math.max(bounds.top,visibleTop)+8, bottom=Math.min(bounds.bottom,visibleBottom)-8;
      // A native EV Spread review has a sticky action row inside its scroller.
      const footer=dialog.querySelector(".active-ev-actions");
      if(footer&&scroller===dialog){const bar=footer.getBoundingClientRect();if(bar.top>=bounds.top&&bar.top<bottom)bottom=bar.top-8;}
      if(bottom-top<input.height)return;
      if(input.bottom>bottom)scroller.scrollTop+=input.bottom-bottom;
      else if(input.top<top)scroller.scrollTop+=input.top-top;
    }
    const queue=()=>{if(!frame)frame=requestAnimationFrame(reveal);};
    const refit=()=>{
      timers.forEach(clearTimeout);timers=[];
      queue();for(const delay of [100,260,420])timers.push(setTimeout(queue,delay));
    };
    const node=root.current;
    node?.addEventListener("focusin",refit);node?.addEventListener("focusout",queue);
    vv?.addEventListener("resize",queue);vv?.addEventListener("scroll",queue);
    window.addEventListener("resize",queue);
    return()=>{timers.forEach(clearTimeout);cancelAnimationFrame(frame);resetFit();node?.removeEventListener("focusin",refit);node?.removeEventListener("focusout",queue);vv?.removeEventListener("resize",queue);vv?.removeEventListener("scroll",queue);window.removeEventListener("resize",queue);};
  },[root]);
}

function EVNumber({value,limit,label,onChange}) {
  const [editing,setEditing]=useState(null);
  useEffect(()=>setEditing(text=>text!==null&&Number(text)!==value?String(value):text),[value]);
  return <input type="number" data-training-value inputMode="numeric" enterKeyHint="done"
    aria-label={label} min="0" step="1" max={limit}
    value={editing??value} onFocus={e=>{setEditing(String(value));e.currentTarget.select();}}
    onChange={e=>{const raw=e.target.value;const next=Math.max(0,Math.min(limit,Math.trunc(Number(raw)||0)));setEditing(raw===""?"":String(next));onChange(next);}}
    onBlur={()=>setEditing(null)} onKeyDown={e=>{if(e.key==="Enter"||e.key==="Escape"){e.preventDefault();e.stopPropagation();e.currentTarget.blur();}}}/>;
}

export default function TrainedBuildPreview({mon, value, onChange, compact=false, active=false}){
  const id=useId(), root=useRef(null);
  useKeepEVInputVisible(root);
  const [stat,setStat]=useState("spe");
  const collapsible=compact&&!active;
  const [expanded,setExpanded]=useState(!collapsible);
  const show=!collapsible||expanded;
  const learned=availableBuildTraining(mon);
  const draft=value||currentBuildTraining(mon);
  const used=rows.reduce((total,[,key])=>total+(Number(draft.evs[key])||0),0);
  const spread=rows.filter(([,key])=>draft.evs[key]>0).map(([,key])=>`${draft.evs[key]} ${abbreviations[key]}`).join(" · ")||"0 EVs allocated";
  const limitFor=key=>Math.max(0,Math.min(learned.evs[key],510-used+(draft.evs[key]||0)));
  function setEV(key,raw){
    const value=Math.min(limitFor(key),Math.max(0,Math.trunc(Number(raw)||0)));
    onChange({...draft,evs:{...draft.evs,[key]:value}});
  }
  return <section ref={root} className="training-preview" data-compact={compact||undefined} data-training-collapsed={collapsible&&!show||undefined} aria-labelledby={id}>
    <header className="training-heading">
      {collapsible ? <button type="button" className="training-disclosure" aria-label="Build training" aria-expanded={show} aria-controls={id+"-body"} aria-describedby={!show?id+"-spread":undefined} onClick={()=>setExpanded(open=>!open)}>
        <span className="training-heading-copy"><strong id={id}>Build training</strong>{!show&&<small id={id+"-spread"} className="training-spread-summary">{spread}</small>}</span>
        <Icon name={show?"down":"chevron"} size={17} aria-hidden="true"/>
      </button> : <h3 id={id}>{active ? "Active EV spread" : "Build training"}</h3>}
      {show&&<button type="button" onClick={()=>onChange(currentBuildTraining(mon))}>Use current</button>}
    </header>
    <div className="training-body" id={id+"-body"} hidden={!show}>
    {show&&<>
    {!active && <div className="training-traits">
      <label>Ability<select aria-label="Build ability" value={draft.ability} onChange={e=>onChange({...draft,ability:e.target.value})}>{learned.abilities.map(a=><option key={a}>{a}</option>)}</select></label>
      <label>Nature<select aria-label="Build nature" value={draft.nature} onChange={e=>onChange({...draft,nature:e.target.value})}>{learned.natures.map(a=><option key={a}>{a}</option>)}</select></label>
    </div>}
    <div className="training-ev-head"><strong>{active ? "Allocated / trained" : "EV spread"}</strong><span aria-live="polite">{used} / 510 EVs</span></div>
    <div className="candy-total-bar" role="progressbar" aria-label={active ? "Active EVs used" : "Build EVs used"} aria-valuenow={used} aria-valuemax={510}><i style={{width:`${100*used/510}%`}}/></div>
    {compact ? <>
      <div className="candy-ev-grid training-mobile-tiles" role="group" aria-label={active ? "Choose an active stat" : "Choose a build stat"}>
        {rows.map(([label,key])=>{
          const v=draft.evs[key]||0, trained=learned.evs[key], limit=limitFor(key);
          return <div className="training-mobile-stat" key={key} data-selected={stat===key||undefined}>
            <button type="button" className="candy-ev-stat training-stat-select" aria-label={label+" spread"} aria-pressed={stat===key} onClick={()=>setStat(key)}>
              <span>{label}</span><strong>{v}<small> / {trained}</small></strong>
            </button>
            <input type="range" data-training-slider aria-label={label+" EV slider"}
              aria-valuetext={v+" allocated; "+trained+" trained; "+limit+" maximum now"}
              min="0" max={Math.max(1,trained)} step="1" value={v} disabled={limit===0}
              style={{"--ev-fill":`${trained?100*v/trained:0}%`,"--ev-available":`${trained?100*limit/trained:0}%`}}
              onPointerDown={()=>setStat(key)} onFocus={()=>setStat(key)}
              onChange={e=>{setStat(key);setEV(key,e.target.value);}}/>
          </div>;
        })}
      </div>
      <div className="training-mobile-stepper" role="group" aria-label={active ? "Selected active EVs" : "Selected build EVs"}>
        <span>{rows.find(([,key])=>key===stat)?.[0]} EVs</span>
        <div className="quantity-stepper" key={stat}>
          <HoldButton aria-label={active ? "Decrease active EVs" : "Decrease build EVs"} value={draft.evs[stat]||0} disabled={!draft.evs[stat]} onStep={()=>setEV(stat,(draft.evs[stat]||0)-4)}>−</HoldButton>
          <EVNumber label={rows.find(([,key])=>key===stat)?.[0]+(active ? " active EVs" : " build EVs")} limit={limitFor(stat)} value={draft.evs[stat]||0} onChange={v=>setEV(stat,v)}/>
          <HoldButton aria-label={active ? "Increase active EVs" : "Increase build EVs"} value={draft.evs[stat]||0} disabled={(draft.evs[stat]||0)>=limitFor(stat)} onStep={()=>setEV(stat,(draft.evs[stat]||0)+4)}>+</HoldButton>
        </div>
      </div>
    </>:<div className="training-desktop-sliders">
      {rows.map(([label,key])=>{
        const v=draft.evs[key]||0,max=learned.evs[key];
        const limit=Math.min(max,510-used+v);
        return <div key={key} className="training-slider-row">
          <label htmlFor={id+key}>{label} <small>trained {max}</small></label>
          <div><input id={id+key} type="range" aria-label={label+" EV slider"} min="0" max={limit} step="1" value={v} aria-valuetext={v+" allocated; "+max+" trained"} disabled={!max} onChange={e=>setEV(key,e.target.value)}/>
          <input type="number" aria-label={label+(active ? " active EVs" : " build EVs")} min="0" max={limit} step="1" value={v} disabled={!max} onChange={e=>setEV(key,e.target.value)}/></div>
        </div>;
      })}
    </div>}
    <p>{active ? "Used in regular battles. New training is banked without changing this spread or your saved builds." : "Free up points in one stat to move them to another. Trained EVs stay unchanged."}</p>
    </>}
    </div>
  </section>;
}
