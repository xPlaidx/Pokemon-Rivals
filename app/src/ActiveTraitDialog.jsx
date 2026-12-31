import React,{useId,useState} from "react";
import ActionReviewDialog from "./ActionReviewDialog.jsx";
import {availableBuildTraining,currentBuildTraining} from "../shared/build-training.js";
import {speciesData} from "../shared/game-data.js";
import {natureEffect,NATURE_NAMES} from "../shared/natures.js";
import abilityText from "./ability-descriptions.json";
import {Icon} from "./art";
import "./active-traits.css";
const statNames={atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};

export default function ActiveTraitDialog({pokemon,kind,onSave,busy,blocked,onClose,pyramidRun=null}){
 const id=useId(), title=kind==="ability"?"Ability":"Nature";
 const current=pyramidRun?pokemon[kind]:currentBuildTraining(pokemon)[kind];
 const learned=pyramidRun?null:availableBuildTraining(pokemon);
 const abilityOptions=[...new Set(speciesData(pokemon.species,pokemon.form)?.abilities||[])];
 const options=kind==="ability"?(pyramidRun?([...new Set([current,...(pokemon.abilityOptions||abilityOptions)])]):abilityOptions):pyramidRun?(pyramidRun.stock>0?[current,...NATURE_NAMES.filter(n=>n!==current)]:[current]):learned.natures;
 const unlocked=pyramidRun?(pyramidRun.stock>0?options:[current]):kind==="ability"?learned.abilities:learned.natures;
 const itemName=kind==="nature"?"Nature Mint":"Ability Pill";
 const [selected,setSelected]=useState(pyramidRun?.initialSelection&&unlocked.includes(pyramidRun.initialSelection)?pyramidRun.initialSelection:current),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const close=()=>{if(!saving)onClose();};
 return <ActionReviewDialog titleId={id} className="active-trait-dialog" busy={saving} onDismiss={close}>
   <div className="active-trait-heading"><h2 id={id}>{title}</h2><button type="button" className="btn icon secondary" aria-label={"Close "+title} disabled={saving} onClick={close}><Icon name="close" size={20}/></button></div>
   <p className="active-trait-hint">{pyramidRun?(pyramidRun.stock>0?`Choose a different ${kind} for this expedition. ${pyramidRun.stock} ${itemName}${pyramidRun.stock===1?"":"s"} available.`:`Inspect the current ${kind}. Find ${kind==="nature"?"a":"an"} ${itemName} to make changes during the run.`):`Choose an unlocked ${kind} for regular play.`}</p>
   <div className="active-trait-options" role="group" aria-label={(pyramidRun?"Pyramid ":"Unlocked ")+title.toLowerCase()+" choices"}>
    {options.map(value=>{
     const locked=!unlocked.includes(value),effect=kind==="nature"?natureEffect(value):null;
     return <button type="button" key={value} className="active-trait-choice" aria-pressed={selected===value} disabled={locked||saving} onClick={()=>setSelected(value)}>
       <span className="active-trait-choice-title"><strong>{value}</strong>{value===current?<small className="active-trait-badge">Current</small>:locked?<small className="active-trait-lock"><Icon name="lock" size={14}/> Locked</small>:null}</span>
       <span className="active-trait-description">{kind==="ability"?abilityText[value]||"Normal ability":effect.plus?<><span className="nature-up">+10% {statNames[effect.plus]}</span><span className="nature-down">−10% {statNames[effect.minus]}</span></>:"Neutral nature"}</span>
       {locked&&<small className="muted">{pyramidRun?`Find an ${itemName} in the Pyramid.`:"Unlock with an Ability Pill."}</small>}
     </button>;
    })}
   </div>
   {!pyramidRun&&kind==="nature"&&<p className="active-trait-note">Use a Nature Mint to unlock additional natures.</p>}
   <p className="active-trait-note">{pyramidRun?"Changes affect this expedition only.":blocked?"Finish the battle or bring this Pokémon home to make changes.":"Switching is free. Saved competitive builds are unchanged."}</p>
   {error&&<p role="alert">{error}</p>}
   <div className="action-review-row">
     <button type="button" data-review-cancel className="btn secondary" onClick={close} disabled={saving}>Cancel</button>
     <button type="button" className="btn primary" disabled={busy||blocked||saving||selected===current||!unlocked.includes(selected)} onClick={async()=>{
       setSaving(true);setError("");
       try {const r=await onSave(kind,selected);if(r===true||r?.ok)onClose();else setError(r?.error||"Couldn’t save. Try again.");}
       catch(e){setError(e.message);}finally{setSaving(false);}
     }}>{pyramidRun?`Use ${itemName}`:`Save ${title.toLowerCase()}`}</button>
   </div>
 </ActionReviewDialog>;
}
