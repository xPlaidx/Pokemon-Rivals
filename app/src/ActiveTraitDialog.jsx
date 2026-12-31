import React,{useId,useState} from "react";
import ActionReviewDialog from "./ActionReviewDialog.jsx";
import {availableBuildTraining,currentBuildTraining} from "../shared/build-training.js";
import {speciesData} from "../shared/game-data.js";
import {natureEffect,NATURE_NAMES} from "../shared/natures.js";
import abilityText from "./ability-descriptions.json";
import {Icon} from "./art";
import {AppSelect} from "./ui";
import "./active-traits.css";
const statNames={atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};
const shortStats={atk:"Atk",def:"Def",spa:"SpA",spd:"SpD",spe:"Spe"};

export default function ActiveTraitDialog({pokemon,kind,onSave,busy,blocked,onClose,pyramidRun=null, itemStock=0}){
 const id=useId(), title=kind==="ability"?"Ability":"Nature";
 const current=pyramidRun?pokemon[kind]:currentBuildTraining(pokemon)[kind];
 const learned=pyramidRun?null:availableBuildTraining(pokemon);
 const abilityOptions=[...new Set(speciesData(pokemon.species,pokemon.form)?.abilities||[])];
 const canUnlock=!pyramidRun&&itemStock>0&&(kind==="nature"||abilityOptions.length===2);
 const options=kind==="ability"?(pyramidRun?([...new Set([current,...(pokemon.abilityOptions||abilityOptions)])]):abilityOptions):pyramidRun?(pyramidRun.stock>0?[current,...NATURE_NAMES.filter(n=>n!==current)]:[current]):[current,...learned.natures.filter(n=>n!==current)];
 const newNatures=!pyramidRun&&kind==="nature"&&canUnlock?NATURE_NAMES.filter(n=>!learned.natures.includes(n)).sort():[];
 const unlocked=pyramidRun?(pyramidRun.stock>0?options:[current]):kind==="ability"?learned.abilities:learned.natures;
 const itemName=kind==="nature"?"Nature Mint":"Ability Pill";
 const [selected,setSelected]=useState(pyramidRun?.initialSelection&&unlocked.includes(pyramidRun.initialSelection)?pyramidRun.initialSelection:current),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const unlockSelected=!pyramidRun&&!unlocked.includes(selected);
 const close=()=>{if(!saving)onClose();};
 return <ActionReviewDialog titleId={id} className="active-trait-dialog" busy={saving} onDismiss={close}>
   <div className="active-trait-heading"><h2 id={id}>{title}</h2><button type="button" className="btn icon secondary" aria-label={"Close "+title} disabled={saving} onClick={close}><Icon name="close" size={20}/></button></div>
   <p className="active-trait-hint">{pyramidRun?(pyramidRun.stock>0?`Choose a different ${kind} for this expedition. ${pyramidRun.stock} ${itemName}${pyramidRun.stock===1?"":"s"} available.`:`Inspect the current ${kind}. Find ${kind==="nature"?"a":"an"} ${itemName} to make changes during the run.`):canUnlock?`Choose an unlocked ${kind} or ${kind==="ability"?"use an item to unlock":"unlock"} another. ${itemStock} ${itemName}${itemStock===1?"":"s"} available.`:`Choose an unlocked ${kind} for regular play.`}</p>
   <div className="active-trait-options" role="group" aria-label={(pyramidRun?"Pyramid ":kind==="nature"||!canUnlock?"Unlocked ":"")+title.toLowerCase()+" choices"}>
    {options.map(value=>{
     const locked=!unlocked.includes(value),effect=kind==="nature"?natureEffect(value):null;
     return <button type="button" key={value} className="active-trait-choice" aria-pressed={selected===value} disabled={(locked&&!canUnlock)||saving} onClick={()=>setSelected(value)}>
       <span className="active-trait-choice-title"><strong>{value}</strong>{value===current?<small className="active-trait-badge">Current</small>:locked?<small className="active-trait-lock"><Icon name="lock" size={14}/> {canUnlock?itemName:"Locked"}</small>:null}</span>
       <span className="active-trait-description">{kind==="ability"?abilityText[value]||"Normal ability":effect.plus?<><span className="nature-up">+10% {statNames[effect.plus]}</span><span className="nature-down">−10% {statNames[effect.minus]}</span></>:"Neutral nature"}</span>
       {locked&&!canUnlock&&<small className="muted">{pyramidRun?`Find an ${itemName} in the Pyramid.`:"Unlock with an Ability Pill."}</small>}
     </button>;
    })}
   </div>
   {newNatures.length>0&&<div className="active-trait-unlock">
     <AppSelect label="Unlock a nature" value={unlockSelected?selected:""} disabled={busy||blocked||saving} onChange={e=>setSelected(e.target.value||current)}>
       <option value="">Choose a new nature</option>
       {newNatures.map(name=>{
         const effect=natureEffect(name);
         return <option key={name} value={name}>{name} · {effect.plus?`+${shortStats[effect.plus]} −${shortStats[effect.minus]}`:"Neutral"}</option>;
       })}
     </AppSelect>
   </div>}
   {!pyramidRun&&kind==="nature"&&!canUnlock&&<p className="active-trait-note">Use a Nature Mint to unlock additional natures.</p>}
   <p className="active-trait-note">{pyramidRun?"Changes affect this expedition only.":blocked?"Finish the battle or bring this Pokémon home to make changes.":unlockSelected&&canUnlock?`Uses 1 ${itemName}. This unlocks the ${kind} permanently. Saved competitive builds are unchanged.`:"Switching unlocked traits is free. Saved competitive builds are unchanged."}</p>
   {error&&<p role="alert">{error}</p>}
   <div className="action-review-row">
     <button type="button" data-review-cancel className="btn secondary" onClick={close} disabled={saving}>Cancel</button>
     <button type="button" className="btn primary" disabled={busy||blocked||saving||selected===current||(!unlocked.includes(selected)&&!canUnlock)} onClick={async()=>{
       setSaving(true);setError("");
       try {const r=await onSave(kind,selected,unlockSelected&&canUnlock);if(r===true||r?.ok)onClose();else setError(r?.error||"Couldn’t save. Try again.");}
       catch(e){setError(e.message);}finally{setSaving(false);}
     }}>{pyramidRun||unlockSelected&&canUnlock?`Use ${itemName}`:`Save ${title.toLowerCase()}`}</button>
   </div>
 </ActionReviewDialog>;
}
