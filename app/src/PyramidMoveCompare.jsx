import {draftRewardEffect} from "./pyramid-draft-effects";
import React,{useState} from "react";
import {Icon} from "./art";
import MoveCardContent from "./MoveCardContent";
import descriptions from "./move-descriptions.json";
import {battleMoveStats} from "./battle-move-stats";
import {catalog} from "../shared/game-data.js";
const moveLabel=id=>catalog.moves[id]?.name||id;
// Display cartridge sentinel power as its actual rule, not literal one.
export const displayMove=id=>({...catalog.moves[id],accuracy:catalog.moves[id].accuracy||true,power:battleMoveStats(catalog.moves[id]).power});
export default function PyramidMoveCompare({mon,move,title="New move",busy,onReplace}){
 const [selected,setSelected]=useState(mon.moves[0].id);
 const current=mon.moves.find(m=>m.id===selected)||mon.moves[0];
 const effect=id=>draftRewardEffect({kind:"move",move:id})||descriptions[id];
 return <section className="pyr-evo-compare" aria-label="Move comparison">
  <div className="pyr-evo-new">
  <strong>{title}</strong>
  <div className="move-card-surface"><MoveCardContent move={displayMove(move)}/></div>
  <p className="muted small">{effect(move)}</p>
  </div>
  <div className="pyr-evo-current">
  <strong>Replace one move</strong>
  {mon.moves.map(m=><button key={m.id} type="button" disabled={busy} className="move-card-surface"
   aria-label={moveLabel(m.id)} aria-pressed={m.id===current.id} onClick={()=>setSelected(m.id)}>
   <MoveCardContent move={{...displayMove(m.id),currentPP:m.pp,maxPP:m.maxpp}}/>
   {m.id===current.id&&<span className="move-card-info"><Icon name="check" size={18}/></span>}
  </button>)}
  </div>
  <p className="muted small" aria-live="polite">Current · {moveLabel(current.id)} · {effect(current.id)}</p>
  <button type="button" disabled={busy} className="btn primary" onClick={()=>onReplace(current.id)}>Replace {moveLabel(current.id)} with {moveLabel(move)}</button>
 </section>;
}
