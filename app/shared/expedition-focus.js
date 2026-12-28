// Optional postgame focus; server snapshots a validated choice and its rates
// at departure. No changes to normal idle sessions or existing tier caches.
import { projectReady, EXPEDITION_FOCUS_PROJECT } from "./items.js";
import { regionChampion } from "./region-content.js";
import { EV_KEYS, addTrainedEVs, trainedEVs } from "./build-training.js";
import { baseSpeciesOf, addEgg } from "./eggs.js";
import { grantRewards } from "./rewards.js";
import { SHINY_CEILING } from "./trainer-actions.js";

export const FOCUS_RATES = Object.freeze({
 normal:Object.freeze({ev:32,candy:4,shiny:2,iv:1,egg:25,rp:600,money:25000,rare:8,cap:10,min:16}),
 elite:Object.freeze({ev:48,candy:6,shiny:3,iv:2,egg:50,rp:1200,money:50000,rare:14,cap:20,min:24}),
 master:Object.freeze({ev:64,candy:8,shiny:4,iv:3,egg:100,rp:2000,money:80000,rare:22,cap:35,min:36}),
});
export const EXPEDITION_FOCUS_VERSION=1;
export const focusUnlocked=p=>regionChampion(p,"sinnoh")&&projectReady(p,EXPEDITION_FOCUS_PROJECT);
export const FOCUS_STATS=Object.freeze({hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"});
export const FOCUS_LABELS=Object.freeze({training:"Training",shiny:"Shiny pursuit",iv:"IV specimens",egg:"Egg search",rp:"Research points",money:"Pokédollars",supplies:"Field supplies"});
export function validateFocus(p,body,team){
 const input=body.focus;
 if(input===undefined||input===null||input?.kind==="standard")return null;
 if(typeof input!=="object"||Array.isArray(input)||!Object.hasOwn(FOCUS_LABELS,input.kind))throw Error("Choose a valid Expedition Focus.");
 if(!focusUnlocked(p))throw Error("Become Sinnoh Champion and fund Expedition Specialization (12,000 RP) first.");
 if(!Array.isArray(body.team)||!team.length)throw Error("Choose your Expedition Party before setting a focus.");
 const rates=FOCUS_RATES[body.idleTier||"normal"];
 if(!rates)throw Error("Choose a valid expedition tier.");
 const focus={version:EXPEDITION_FOCUS_VERSION,kind:input.kind,rates:{...rates}};
 if(input.kind==="training"){
   if(!input.targets||typeof input.targets!=="object"||Array.isArray(input.targets)||Object.keys(input.targets).length!==team.length||
      !team.every(c=>Object.hasOwn(input.targets,c.id)&&EV_KEYS.includes(input.targets[c.id])))throw Error("Choose one training stat for every Pokémon on this expedition.");
   focus.targets=Object.fromEntries(team.map(c=>[c.id,input.targets[c.id]]));
 }
 return focus;
}
export const focusShinyChance=(chance,focus)=>focus?.kind==="shiny"?Math.min(SHINY_CEILING,chance*focus.rates.shiny):chance;
export function applyFocusIVs(wild,focus,randomInt){
 if(focus?.kind!=="iv")return wild;
 const remaining=[...EV_KEYS];
 for(let i=0;i<focus.rates.iv;i++)wild.ivs[remaining.splice(randomInt(remaining.length),1)[0]]=31;
 return wild;
}
// Only the settlement draft can grant the bonus. Existing session removal,
// summary queue and one SQLite save provide the same exactly-once atomicity
// as normal idle rewards. Preview/recall never receives completion grants.
export function settleFocus(p,s,summary,now,reason,randomInt){
 const f=s.rules?.focus;
 if(!f||f.version!==EXPEDITION_FOCUS_VERSION||!Object.hasOwn(FOCUS_LABELS,f.kind))return;
 const receipt={kind:f.kind,completed:false};
 summary.focusBonus=receipt;
 if(f.kind==="shiny"||f.kind==="iv"){
   receipt.completed=true;
   receipt.encounters=summary.encounters.length;
   receipt.multiplier=f.kind==="shiny"?f.rates.shiny:undefined;
   receipt.perfectIVs=f.kind==="iv"?f.rates.iv:undefined;
   return;
 }
 if(reason||now<s.endsAt||summary.reason!=="Time completed"||summary.encounters.length<f.rates.min)return;
 receipt.completed=true;
 if(f.kind==="training"){
   receipt.training=[];
   for(const sent of s.team){
     const c=p.party.find(c=>c.id===sent.id),stat=Object.hasOwn(f.targets,sent.id)?f.targets[sent.id]:null;
     if(!c||!EV_KEYS.includes(stat))continue;
     const before=trainedEVs(c)[stat],gain=addTrainedEVs(c,stat,f.rates.ev*(c.pokerus?2:1));
     const family=baseSpeciesOf(c.species);
     p.pokemonCandies??={};
     p.pokemonCandies[family]=(p.pokemonCandies[family]||0)+f.rates.candy;
     summary.familyCandies[family]=(summary.familyCandies[family]||0)+f.rates.candy;
     receipt.training.push({id:c.id,species:c.species,shiny:!!c.shiny,stat,before,after:before+gain,ev:gain,family,candies:f.rates.candy});
   }
   return;
 }
 if(f.kind==="egg"){
   if(randomInt(100)<f.rates.egg){
     // Use regular Rare egg pool and hatch rules; independent seeded stream.
     const egg=addEgg(p,{tier:"rare",source:"reward",now:summary.endedAt,rand:()=>randomInt(0x100000000)/0x100000000});
     if(egg)receipt.egg=egg.tier;
   }
   return;
 }
 const rewards=f.kind==="rp"?{research:f.rates.rp}:f.kind==="money"?{money:f.rates.money}:{items:{rarecandy:f.rates.rare,...(randomInt(100)<f.rates.cap?{bottlecap:1}:{})}};
 const given=grantRewards(p,rewards);
 receipt.given=given;
 summary.money+=given.money||0;
 summary.research+=given.research||0;
 for(const [id,n] of Object.entries(given.items||{}))summary.items[id]=(summary.items[id]||0)+n;
}
