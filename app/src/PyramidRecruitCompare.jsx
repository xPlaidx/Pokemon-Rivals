import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon,Sprite} from "./art";
import {catalog,speciesData,speciesLabel} from "../shared/game-data.js";
import "./collection-compare.css";
const name=m=>m.nickname||speciesLabel(m.species);
const types=m=>(speciesData(m.species,m.form)?.types||[]).join(" / ");
const stats=[["Max HP","hp"],["Attack","atk"],["Defense","def"],["Sp. Atk","spa"],["Sp. Def","spd"],["Speed","spe"]];
const pp=m=>(m.moves||[]).reduce((a,v)=>a+(v.pp||0),0);
const maxPP=m=>(m.moves||[]).reduce((a,v)=>a+(v.maxpp||0),0);
export default function PyramidRecruitCompare({recruit,team,activeIds,onClose}){
 const [id,setId]=useState(team[0]?.id),selected=team.find(m=>m.id===id)||team[0],pair=[recruit,selected];
 const dialog=useRef(null),done=useRef(null);
 useEffect(()=>{const opener=document.activeElement;done.current?.focus({preventScroll:true});return()=>opener?.isConnected&&opener.focus({preventScroll:true});},[]);
 if(!selected)return null;
 const row=(label,values,numeric=false)=><tr key={label}><th scope="row">{label}</th>{values.map((value,i)=><td key={i} className={numeric&&Number.isFinite(value)&&value>values[1-i]?"is-higher":undefined}>{value}</td>)}</tr>;
 const keydown=e=>{if(e.key==="Escape"){e.stopPropagation();onClose();}else if(e.key==="Tab"){const buttons=[...(dialog.current?.querySelectorAll("button:not([disabled])")||[])];if(e.shiftKey&&e.target===buttons[0]){e.preventDefault();buttons.at(-1)?.focus();}else if(!e.shiftKey&&e.target===buttons.at(-1)){e.preventDefault();buttons[0]?.focus();}}};
 return createPortal(<div className="catch-summary-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}><section ref={dialog} role="dialog" aria-modal="true" aria-label="Compare recruit" className="pyramid-roster-dialog pyramid-recruit-compare" onKeyDown={keydown}><header><h2>Compare recruit</h2><button ref={done} type="button" className="btn secondary" aria-label="Close comparison" onClick={onClose}><Icon name="close" size={18}/></button></header>
 <div className="pyramid-recruit-compare-targets" role="group" aria-label="Choose expedition Pokémon to compare">{team.map(m=><button type="button" key={m.id} className="btn secondary" aria-pressed={m.id===selected.id} onClick={()=>setId(m.id)}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={28}/><span>{name(m)}</span></button>)}</div>
 <div className="pyramid-recruit-compare-scroll"><table className="collection-compare-grid"><colgroup><col className="collection-compare-label"/><col/><col/></colgroup><thead><tr><td/>{pair.map((m,i)=><th key={m.id} scope="col"><span className="compare-profile"><Sprite species={m.species} form={m.form} shiny={m.shiny} size={52}/><strong>{name(m)}</strong><small>Lv. {m.level} · {i===0?"Recruit":activeIds.includes(m.id)?"Active":"Reserve"}</small></span></th>)}</tr></thead><tbody>
 {row("Type",pair.map(types))}{row("Current HP",pair.map(m=>m.hp+"/"+m.maxhp))}{row("Total PP",pair.map(m=>pp(m)+"/"+maxPP(m)))}{stats.map(([label,key])=>row(label,pair.map(m=>key==="hp"?m.maxhp:m.stats?.[key]??"—"),true))}{row("Ability",pair.map(m=>m.ability||"—"))}{row("Nature",pair.map(m=>m.nature||"—"))}{row("Moves",pair.map(m=><span className="pyramid-recruit-compare-moves">{m.moves?.map(v=><span key={v.id}><strong>{catalog.moves[v.id]?.name||v.name||v.id}</strong><small>{catalog.moves[v.id]?.type} · {v.pp}/{v.maxpp} PP</small></span>)}</span>))}
 </tbody></table></div><button type="button" className="btn primary" onClick={onClose}>Done</button></section></div>,document.body);
}
