import React,{useState} from "react";
import {expandedBoonActive} from "../shared/pyramid-boons.js";
import {Icon,Sprite} from "./art";
import {catalog,speciesLabel} from "../shared/game-data.js";
import MoveCardContent from "./MoveCardContent";
import {MoveInfoModal} from "./MoveManager";
import {holdTip} from "./Tips";
import {battleMoveStats} from "./battle-move-stats";
import "./pyramid-daycare.css";

const label=m=>m.nickname||speciesLabel(m.species);
const moveName=id=>catalog.moves[id]?.name||id;
// Day Care uses the same move summary and independent info affordance as
// the ordinary Move Learner. Held presses and info taps never select a move.
function DayCareMoveCard({id,known,selected,busy,onSelect,onInfo}){
 const data=catalog.moves[id];
 if(!data)return null;
 const move={...data,power:battleMoveStats(data).power,accuracy:data.accuracy===0?true:data.accuracy,...(known?{currentPP:known.pp,maxPP:known.maxpp}:{})};
 return <div className="pyramid-daycare-move-card" data-selected={selected} data-replace={!!known}>
  <button type="button" className="pyramid-daycare-move-option move-card-surface" aria-label={(known?"Replace ":"Choose ")+move.name} aria-pressed={selected} disabled={busy}
   {...holdTip(()=>onInfo(move))} onClick={onSelect}>
   <MoveCardContent move={move}/>
  </button>
  <button type="button" className="pyramid-daycare-move-info" aria-label={"About "+move.name} disabled={busy} onClick={()=>onInfo(move)}>
   <Icon name="info" size={23}/>
  </button>
 </div>;
}
const services=[
 {id:"train",label:"Train",icon:"battle",detail:"Up to +4 levels for a reserve"},
 {id:"teach",label:"Teach",icon:"pokedex",detail:"Learn one legal move"},
 {id:"heal",label:"Rest",icon:"heart",detail:"Restore 40% HP · 25% PP"},
];
export default function PyramidDayCare({run,busy,onAction}){
 const care=run.reward?.daycare,team=[...run.team,...(run.reserve||[])],reserve=new Set((run.reserve||[]).map(m=>m.id));
 const eligible=kind=>(care?.[kind]||[]).filter(v=>team.some(m=>m.id===v.id&&m.hp>0&&(kind!=="train"||reserve.has(m.id))));
 const [selected,setSelected]=useState(null),[targetId,setTargetId]=useState(null),[move,setMove]=useState(null),[replace,setReplace]=useState(null),[moveInfo,setMoveInfo]=useState(null);
 if(!care)return null;
 if(care.claimed||care.skipped){
  const receipt=care.claimed;
  const receiptLabel=receipt&&(receipt.kind==="train"?"Lv. "+receipt.levelBefore+" → "+receipt.levelAfter:receipt.kind==="teach"?"Learned "+moveName(receipt.move):"Rested");
  return <section className="pyramid-daycare-result" aria-label="Day Care result">
   <details className="pyramid-daycare-completed">
    <summary><Icon name={receipt?"check":"chevron"} size={20}/><span><strong>Day Care · {receipt?"Service completed":"Skipped"}</strong>{receipt&&<small>{receipt.name} · {receiptLabel}</small>}</span>{receipt&&<Sprite species={receipt.species} size={32}/>}<Icon name="chevron" size={16} className="pyramid-daycare-disclosure"/></summary>
   {receipt?<div className="pyramid-room-pills">
    <span className="pyramid-room-pill"><Sprite species={receipt.species} size={25}/><span>{receipt.name}</span><b>{receipt.kind==="train"?"Lv. "+receipt.levelBefore+" → "+receipt.levelAfter:receipt.kind==="teach"?moveName(receipt.move):"Rested"}</b></span>
    {receipt.kind==="train"&&<span className="pyramid-room-pill"><Icon name="star" size={16}/><b>+{receipt.xp} XP</b></span>}
    {receipt.kind==="heal"&&receipt.hp>0&&<span className="pyramid-room-pill"><Icon name="heart" size={16}/><b>+{receipt.hp} HP</b></span>}
    {receipt.kind==="heal"&&receipt.pp>0&&<span className="pyramid-room-pill"><Icon name="battle" size={16}/><b>+{receipt.pp} PP</b></span>}
   </div>:<p className="muted small">No service used.</p>}
   </details>
  </section>;
 }
 const service=services.find(s=>s.id===selected)||services.find(s=>eligible(s.id).length)||services[0];
 const options=eligible(service.id),offer=options.find(o=>o.id===targetId),target=team.find(m=>m.id===offer?.id);
 const chosen=offer?.moves?.includes(move)?move:null;
 const needReplace=service.id==="teach"&&(target?.moves?.length||0)>=4;
 const ready=!!target&&(service.id!=="teach"||chosen&&(!needReplace||target.moves.some(x=>x.id===replace)));
 const changeService=id=>{setSelected(id);setTargetId(null);setMove(null);setReplace(null);};
 const chooseTarget=id=>{setTargetId(id);setMove(null);setReplace(null);};
 const submit=()=>onAction("daycare",{kind:service.id,targetId:target.id,...(service.id==="teach"?{move:chosen,...(needReplace?{replace}:{})}:{})});
 return <section className="pyramid-daycare" aria-label="Day Care services">
  <div className="pyramid-daycare-tabs" role="group" aria-label="Day Care service">
   {services.map(s=>{const available=eligible(s.id).length,active=service.id===s.id;
    return <button key={s.id} type="button" className="pyramid-daycare-row pyramid-daycare-service" aria-pressed={active} disabled={busy||!available} onClick={()=>changeService(s.id)}>
     <span className="pyramid-daycare-service-icon"><Icon name={s.icon} size={20}/></span>
     <span className="pyramid-daycare-copy"><strong>{s.label}</strong><small>{available?(s.id==="train"&&expandedBoonActive(run,"mentor")?"Up to +6 levels for a reserve":s.detail):s.id==="train"?"No eligible reserve":s.id==="heal"?"No recovery needed":"No moves available"}</small></span>
     <span className="pyramid-daycare-indicator" aria-hidden="true"><Icon name={active&&available?"check":"chevron"} size={16}/></span>
    </button>;
   })}
  </div>
  {options.length>0&&<>
   <div className="pyramid-daycare-subhead"><strong>Choose Pokémon</strong><small>{options.length} eligible</small></div>
   <div className="pyramid-daycare-targets" role="group" aria-label="Select Day Care Pokémon">
    {options.map(row=>{const m=team.find(x=>x.id===row.id),active=target?.id===row.id;
     return <button key={row.id} type="button" className="pyramid-daycare-row pyramid-daycare-target" aria-pressed={active} disabled={busy} onClick={()=>chooseTarget(row.id)}>
      <Sprite species={m.species} form={m.form} shiny={m.shiny} gender={m.gender} size={40}/>
      <span className="pyramid-daycare-copy"><strong>{label(m)}</strong><small>Lv. {m.level} · {reserve.has(m.id)?"Reserve":"Active"}</small></span>
      <span className="pyramid-daycare-benefit">{service.id==="train"?<>Lv. {row.levelAfter}<small>+{row.levelAfter-row.levelBefore} levels</small></>:service.id==="heal"?<>{row.hp>0&&<b>+{row.hp} HP</b>}{row.pp>0&&<small>+{row.pp} PP</small>}</>:<small>{row.moves.length} {row.moves.length===1?"move":"moves"}</small>}</span>
      <span className="pyramid-daycare-indicator" aria-hidden="true"><Icon name={active?"check":"chevron"} size={15}/></span>
     </button>;
    })}
   </div>
  </>}
  {service.id==="teach"&&target&&<>
   <div className="pyramid-daycare-subhead"><strong>Choose move</strong><small>One lesson</small></div>
   <div className="pyramid-daycare-moves" role="group" aria-label="Choose move lesson">
    {offer.moves.map(id=><DayCareMoveCard key={id} id={id} selected={chosen===id} busy={busy} onInfo={setMoveInfo} onSelect={()=>{setMove(id);setReplace(null);}}/>)}
   </div>
   {chosen&&needReplace&&<><div className="pyramid-daycare-subhead"><strong>Replace one move</strong><small>Required</small></div><div className="pyramid-daycare-moves" role="group" aria-label="Choose move to replace">{target.moves.map(x=><DayCareMoveCard key={x.id} id={x.id} known={x} selected={replace===x.id} busy={busy} onInfo={setMoveInfo} onSelect={()=>setReplace(x.id)}/>)}</div></>}
  </>}
  {!options.length&&<p className="muted small">No Pokémon needs this service.</p>}
  <div className="pyramid-daycare-actions">
   <button type="button" className="btn primary" disabled={busy||!ready} onClick={submit}>{!target?"Choose a Pokémon":service.id==="train"?"Train "+label(target):service.id==="heal"?"Restore "+label(target):chosen?"Teach "+moveName(chosen):"Choose a move"}</button>
   <button type="button" className="btn ghost" disabled={busy} onClick={()=>onAction("skipDaycare")}>Skip service</button>
  </div>
  {moveInfo&&<MoveInfoModal info={moveInfo} species={target?.species} onClose={()=>setMoveInfo(null)}/>}
 </section>;
}
