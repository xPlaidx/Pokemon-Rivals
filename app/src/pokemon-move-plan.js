import {BOX_SIZE,collectionSlots,planStorageDrop} from "../shared/storage.js";
import {daycareIds} from "../shared/daycare.js";
import {idleReserved} from "../shared/items.js";
import {awayIds} from "../shared/condition.js";

// Physical location, independent of the box currently displayed or filtered.
export function pokemonStorageLocation(p,id,slots=collectionSlots(p)) {
  if(!p.party.some(c=>c.id===id))return null;
  if(daycareIds(p).includes(id))return {kind:"daycare",label:"Day Care"};
  if(p.teamIds.includes(id))return {kind:"party",label:"Party"};
  const index=slots.indexOf(id);
  if(index<0)return null;
  const box=Math.floor(index/BOX_SIZE);
  return {kind:"box",label:p.boxNames?.[box]||`Box ${box+1}`,box,slot:index%BOX_SIZE+1};
}

export function moveDestinations(p,id,partyLocked=false) {
  const slots=collectionSlots(p),inParty=p.teamIds.includes(id);
  const current=inParty?"party":String(Math.floor(slots.indexOf(id)/BOX_SIZE));
  const unavailable=!p.party.some(c=>c.id===id)||daycareIds(p).includes(id)||awayIds(p).has(id)||idleReserved(p,id);
  const canChangeParty=!partyLocked&&!p.gymRun?.active;
  const partyFree=6-p.teamIds.length;
  return [
    {value:"party",label:"Party",free:partyFree,current:inParty,disabled:unavailable||inParty||!canChangeParty||partyFree<=0},
    ...Array.from({length:slots.length/BOX_SIZE},(_,i)=>{
      const free=slots.slice(i*BOX_SIZE,(i+1)*BOX_SIZE).filter(x=>!x).length;
      return {value:String(i),label:p.boxNames?.[i]||`Box ${i+1}`,free,current:current===String(i),
        disabled:unavailable||current===String(i)||free===0||(inParty&&(!canChangeParty||p.teamIds.length<=1))};
    }).filter(box=>box.free>0)
  ];
}
export function planPokemonMove(p,id,value,partyLocked=false) {
 const target=moveDestinations(p,id,partyLocked).find(d=>d.value===value);
 if(!target||target.disabled)throw Error("Choose an available destination.");
 if(value==="party")return planStorageDrop(p,id,"party");
 const slots=collectionSlots(p),start=Number(value)*BOX_SIZE;
 const index=slots.findIndex((stored,i)=>!stored&&i>=start&&i<start+BOX_SIZE);
 if(index<0)throw Error("That box is full.");
 return planStorageDrop(p,id,"box",index);
}
