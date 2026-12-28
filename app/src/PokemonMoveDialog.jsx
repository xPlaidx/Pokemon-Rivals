import React,{useState} from "react";
import {createPortal} from "react-dom";
import {Sprite} from "./art";
import {AppSelect,SwipePage} from "./ui";
import {moveDestinations,pokemonStorageLocation} from "./pokemon-move-plan.js";
export default function PokemonMoveDialog({player,pokemon,busy,partyLocked,onClose,onMove}){
 const [value,setValue]=useState(""),[error,setError]=useState("");
 const options=moveDestinations(player,pokemon.id,partyLocked);
 const current=pokemonStorageLocation(player,pokemon.id),target=options.find(o=>o.value===value);
 const close=()=>{if(!busy)onClose();};
 async function submit(){
   if(!target||target.disabled||busy)return;
   setError("");
   const result=await onMove(value);
   if(result?.ok)onClose();else setError(result?.error||"Couldn't move this Pokémon.");
 }
 return createPortal(<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)close();}}>
  <SwipePage back={close} className="panel modal release-modal storage-move-modal pokemon-move-modal" role="dialog" aria-modal="true" aria-labelledby="pokemon-move-title">
   <header className="release-heading"><h2 id="pokemon-move-title">Move Pokémon</h2></header>
   <div className="pokemon-move-summary">
    <Sprite species={pokemon.species} form={pokemon.form} gender={pokemon.gender} shiny={pokemon.shiny} size={52}/>
    <div><strong>{pokemon.nickname||pokemon.species} · Lv. {pokemon.level}</strong><small className="muted">{current?.label||"Collection"}</small></div>
   </div>
   <AppSelect label="Destination" value={value} disabled={busy} onChange={e=>{setValue(e.target.value);setError("");}}>
    <option value="">Choose destination</option>
    {options.map(o=><option key={o.value} value={o.value} disabled={o.disabled}>{o.label}{o.current?" · Current":o.free===0?" · Full":` · ${o.free} free`}</option>)}
   </AppSelect>
   {options.every(o=>o.disabled)&&<p className="muted small">No available destinations right now.</p>}
   {error&&<p role="alert" className="release-warning">{error}</p>}
   <div className="button-row">
    <button type="button" className="btn secondary" disabled={busy} onClick={close}>Cancel</button>
    <button type="button" className="btn primary" disabled={busy||!target||target.disabled} onClick={submit}>Move</button>
   </div>
  </SwipePage>
 </div>,document.body);
}
