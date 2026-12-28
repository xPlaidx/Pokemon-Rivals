import React from "react";
import "./frontier-format.css";
export function FrontierFormat({value,onChange,disabled=false,singlesLocked=false,doublesLocked=false}) {
 return <div className="frontier-format" role="group" aria-label="Battle format">
 {["singles","doubles"].map((format,i)=><button type="button" key={format} className={`btn ${format===value?"primary":"secondary"}`} aria-pressed={format===value} disabled={disabled||(format==="singles"?singlesLocked:doublesLocked)} onClick={()=>onChange(format)}>
 <span aria-hidden="true" className="frontier-format-balls">{Array.from({length:i+1},(_,i)=><i key={i}/>)}</span>{i?"Doubles":"Singles"}</button>)}
 </div>;
}
export function TeamLeadLabels(){return <div className="frontier-lead-labels" aria-hidden="true"><small>Leads</small><small>Reserves</small></div>}
