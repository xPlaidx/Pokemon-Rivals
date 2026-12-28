import React from "react";
import { AppSelect } from "./ui";
import { speciesData } from "../shared/game-data.js";
import { NATURE_NAMES, natureEffect } from "../shared/natures.js";
import { EV_KEYS } from "../shared/build-training.js";
import "./premium-training.css";

const names={hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Atk",spd:"Sp. Def",spe:"Speed"};
export default function PremiumTrainingOptions({pokemon, value, onChange, busy}) {
 const abilities=[...new Set(speciesData(pokemon.species,pokemon.form)?.abilities||[])];
 const used=Object.values(value.evs).reduce((a,b)=>a+b,0);
 return <section className="premium-training-options" aria-label="Competitive training choices">
   <p><strong>Lv. {pokemon.level} → Lv. {Math.max(50,pokemon.level)}</strong> · All earned EVs → 252 per stat</p>
   <AppSelect label="Nature" value={value.nature} disabled={busy} onChange={e=>onChange({...value,nature:e.target.value})}>
    {[...NATURE_NAMES].sort().map(n=>{const {plus,minus}=natureEffect(n);return <option key={n} value={n}>{n}{plus? ` · +${names[plus]} −${names[minus]}`:" · neutral"}</option>})}
   </AppSelect>
   <AppSelect label="Active ability" value={value.ability} disabled={busy} onChange={e=>onChange({...value,ability:e.target.value})}>
    {abilities.map(a=><option key={a} value={a}>{a}</option>)}
   </AppSelect>
   <div className="premium-training-columns"><strong>Stat</strong><strong>IV</strong><strong>Active EV</strong></div>
   {EV_KEYS.map(k=><div key={k} className="premium-training-columns">
     <span>{names[k]}<small>IV {pokemon.ivs?.[k]??31}</small></span>
     <div className="premium-iv-buttons" role="group" aria-label={names[k]+" IV"}>
      {[0,31].map(n=><button type="button" key={n} disabled={busy} aria-pressed={value.ivs[k]===n} aria-label={names[k]+" IV "+n} onClick={()=>onChange({...value,ivs:{...value.ivs,[k]:n}})}>{n}</button>)}
     </div>
     <input type="number" inputMode="numeric" aria-label={names[k]+" active EV"} min={0} max={Math.min(252,510-used+value.evs[k])} value={value.evs[k]} disabled={busy}
       onChange={e=>{const n=Math.min(252,510-used+value.evs[k],Math.max(0,Math.floor(Number(e.target.value)||0)));onChange({...value,evs:{...value.evs,[k]:n}})}} />
   </div>)}
   <p className="premium-training-total"><strong>{used}/510 active EVs</strong><span>{510-used} available</span></p>
   <p className="muted small">IV choices apply to every build using this Pokémon. Existing saved build spreads, moves, species and held item are not overwritten. Both normal abilities become available.</p>
 </section>;
}
