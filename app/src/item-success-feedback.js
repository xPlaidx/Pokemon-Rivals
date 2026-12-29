import {ITEMS} from "../shared/items.js";
import {speciesLabel,catalog} from "../shared/game-data.js";
import {candyCount} from "../shared/oak-research.js";
import {currentBuildTraining,trainedEVs} from "../shared/build-training.js";

const LABELS={hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};
const named=c=>c&&(c.nickname||speciesLabel(c.species));
const diff=(before,after,item)=>Math.max(0,(before.items?.[item]||0)-(after.items?.[item]||0));
const itemName=id=>ITEMS[id]?.name||id;

// The receipt is derived only from the successful authoritative action result,
// never from the button tap or a background inventory refresh.
export function itemSuccessText(route,body,before,after){
 if(!before||!after||!Array.isArray(after.party))return null;
 const {id,item,stat}=body;
 const old=before.party?.find(c=>c.id===id),mon=after.party.find(c=>c.id===id);
 const name=named(mon)||named(old);
 if(id&&(!old||!mon))return null;
 if(route==="items/equip"){
   if(old.heldItem===mon.heldItem)return null;
   return mon.heldItem?`${name} is holding ${itemName(mon.heldItem)}.`:`${itemName(old.heldItem)} returned to Bag.`;
 }
 if(route==="items/teach"){
   const m=ITEMS[item]?.move;
   if(!m||!mon.moveIds?.includes(m)||old.moveIds?.includes(m))return null;
   return `${name} learned ${catalog.moves[m]?.name||m}!`;
 }
 if(route==="pokemon/candy"){
   const spent=candyCount(before,old.species)-candyCount(after,mon.species);
   const gain=trainedEVs(mon)[stat]-trainedEVs(old)[stat];
   return spent>0?`${name}: +${gain} ${LABELS[stat]} EVs · ${spent} ${spent===1?"candy":"candies"} used.`:null;
 }
 const spent=diff(before,after,item),label=itemName(item);
 if(item==="naturemint"||item==="abilitypill"){
   const key=item==="naturemint"?"nature":"ability";
   const was=currentBuildTraining(old)[key],now=currentBuildTraining(mon)[key];
   if(was===now)return null;
   return spent>0?`${label} used on ${name} · ${now}.`:`${name}: ${now} · No item consumed.`;
 }
 if(spent<1)return null;
 const action=spent===1?label:`${spent}× ${label}`;
 return name?`${action} used on ${name}.`:`${action} used.`;
}
