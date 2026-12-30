import React,{useState} from "react";
import {Icon,Sprite} from "./art";
import MoveCardContent from "./MoveCardContent";
import descriptions from "./move-descriptions.json";
import {battleMoveStats} from "./battle-move-stats";
import {catalog,speciesLabel} from "../shared/game-data.js";
export const pendingEvolutionMoves=run=>Boolean(run?.phase==="reward"&&run.reward?.evolutionMoveOffers?.some(o=>o.moves?.length&&run.team?.some(m=>m.id===o.targetId&&m.species===o.to)));
const moveLabel=id=>catalog.moves[id]?.name||id;
// Display cartridge sentinel power as its actual rule, not literal one.
const displayMove=id=>({...catalog.moves[id],power:battleMoveStats(catalog.moves[id]).power});
export default function PyramidEvolutionMoves({run,busy,onAction}){
 const offers=(run.reward?.evolutionMoveOffers||[]).filter(o=>o.moves?.length&&run.team.some(m=>m.id===o.targetId&&m.species===o.to));
 const offer=offers[0];
 if(!offer)return null;
 return <Choice key={offer.id} offer={offer} mon={run.team.find(m=>m.id===offer.targetId)} busy={busy} onAction={onAction}/>;
}
function Choice({offer,mon,busy,onAction}){
 const [selected,setSelected]=useState(null);
 const move=offer.moves.find(id=>id===selected);
 const apply=replace=>onAction("learnEvolutionMove",{offerId:offer.id,targetId:mon.id,move,...(replace?{replace}:{})});
 return <section className="pyramid-evolution-choice" aria-label={"Evolution move choice for "+(mon.nickname||speciesLabel(mon.species))}>
  <div className="pyramid-evolution-choice-hero">
   <div className="pyramid-evolution-sprites"><Sprite species={offer.from} gender={mon.gender} shiny={mon.shiny} size={54}/><Icon name="chevron" size={20}/><Sprite species={offer.to} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={62}/></div>
   <div className="pyramid-evolution-name"><strong>{speciesLabel(offer.from)} → {speciesLabel(offer.to)}</strong><small>Lv. {offer.level}</small></div>
  </div>
  {!move?<div className="pyramid-evolution-move-list">{offer.moves.map(id=><button key={id} className="pyramid-evolution-move move-card-surface" aria-label={"Choose "+moveLabel(id)} disabled={busy} type="button" onClick={()=>setSelected(id)}><MoveCardContent move={displayMove(id)}/><Icon name="chevron" size={17}/></button>)}</div>:<>
   <div className="pyramid-evolution-move move-card-surface is-selected"><MoveCardContent move={displayMove(move)}/><Icon name="check" size={17}/></div>
   {descriptions[move]&&<p className="pyramid-evolution-description muted small">{descriptions[move]}</p>}
   {mon.moves.length>=4?<><strong className="pyramid-evolution-replace-label">Replace one move</strong><div className="pyramid-draft-replace-grid">{mon.moves.map(m=><button key={m.id} className="btn secondary" type="button" disabled={busy} aria-label={"Replace "+moveLabel(m.id)+" with "+moveLabel(move)} onClick={()=>apply(m.id)}><strong>{moveLabel(m.id)}</strong><small>{m.pp}/{m.maxpp} PP · Replace</small></button>)}</div></>:<button className="btn primary" type="button" disabled={busy} onClick={()=>apply()}>Learn {moveLabel(move)}</button>}
   <button className="btn ghost" type="button" disabled={busy} onClick={()=>setSelected(null)}>Back to moves</button>
  </>}
  {!move&&<button className="btn ghost" type="button" disabled={busy} onClick={()=>onAction("skipEvolutionMove",{offerId:offer.id,targetId:mon.id})}>Skip evolution move</button>}
 </section>;
}
