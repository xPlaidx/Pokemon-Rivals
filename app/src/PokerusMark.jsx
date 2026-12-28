import React from "react";
import { pokerusHistory } from "../shared/pokerus-history.js";
import "./pokerus-mark.css";

const short = { active: "Active", cured: "Cured", past: "Past infection" };
export const pokerusLabel = (mon, now) => {
  const h = pokerusHistory(mon, now);
  return h ? `Pokérus: ${short[h.state]}; double EVs` : "";
};
export function PokerusGlyph({state="active",size=16}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size}
    fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5" fill={state==="active"?"currentColor":"none"} />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>
    {state!=="active" && <path d="m9.5 12 1.7 1.7 3.2-3.5" strokeWidth="1.55"/>}
  </svg>;
}
export function PokerusMark({mon,now,compact=false,slot=false,detail=false}) {
  const h=pokerusHistory(mon,now);
  if(!h)return null;
  const label=pokerusLabel(mon,now);
  if(compact)return <span className={`pokerus-mark${slot?" pokerus-slot-mark":""}`} data-pokerus={h.state} role="img" aria-label={label} title={label}><PokerusGlyph state={h.state} size={slot?12:15}/></span>;
  if(detail)return <div className="pokerus-detail-status"><span className="pokerus-pill" data-pokerus={h.state} aria-label={label}><PokerusGlyph state={h.state}/><strong>Pokérus · {short[h.state]}</strong></span><small>Permanent 2× EV gains</small></div>;
  return <span className="pokerus-pill" data-pokerus={h.state} aria-label={label}><PokerusGlyph state={h.state}/><strong>Pokérus · {short[h.state]}</strong><small>2× EVs</small></span>;
}
export function PokerusLegend() {
  return <div className="pokerus-legend" aria-label="Pokérus symbol guide">
    <span>Pokérus</span>
    <span data-pokerus="active"><PokerusGlyph size={13}/> Active</span>
    <span data-pokerus="cured"><PokerusGlyph state="cured" size={13}/> Past / cured</span>
  </div>;
}
