import { projectsFor, projectReady } from "./items.js";
import { regionOpen } from "./region-content.js";
import { speciesAvailable } from "./species-availability.js";
import { REGION_IDS } from "./region-progress.js";
import { addEgg, baseSpeciesOf, eggStatus, eggSpeedFor, winCredit, TIERS } from "./eggs.js";
import { speciesData, speciesLabel } from "./game-data.js";
import { ticketCapacity } from "./ticket-capacity.js";
import { gameDay } from "./reset-clock.js";
import { towerOf } from "./battle-tower.js";

// This is a permanent RP sink, not another daily rotation. BP-only training
// items remain in the Frontier. Egg prices exceed the existing resale rate.
export const RESEARCH_EXCHANGE_VERSION = 1;
export const EXCHANGE = Object.freeze([
  {id:"egg-common",group:"eggs",name:"Common egg",tier:"common",price:500,icon:"egg"},
  {id:"egg-uncommon",group:"eggs",name:"Uncommon egg",tier:"uncommon",price:1500,icon:"egg"},
  {id:"egg-rare",group:"eggs",name:"Rare egg",tier:"rare",price:4000,icon:"egg"},
  {id:"accelerator",group:"eggs",name:"Incubator accelerator",detail:"Up to 100 battles of hatch progress",price:1500,icon:"egg"},
  {id:"family-candy",group:"training",name:"Focused study",detail:"10 candies for a registered evolutionary family",price:1000,icon:"rarecandy"},
  {id:"ticket",group:"supplies",name:"Expedition Ticket",detail:"Two per day · resets at midnight Central",price:1500,icon:"ticket"},
  {id:"battle-points",group:"battle",name:"+20 Battle Points",price:10000,icon:"battle"},
]);
const ITEM = id => EXCHANGE.find(o=>o.id===id);
export function researchExchangeUnlock(p) {
 const projects = projectsFor({...p,specialOrdersVersion:2,martOrderPolicy:1}).filter(g=>!g.optionalEndgame);
 const done = projects.filter(g=>projectReady(p,g.id)).length;
 const regions = REGION_IDS.filter(r=>regionOpen(p,r)).length;
 return { unlocked:!!p.simulated || !!p.researchExchange?.unlockedAt || regions===REGION_IDS.length && done===projects.length, done, total:projects.length, regions };
}
export function researchFamilies(p) {
 const known = [...(p.pokedex?.caught||[]),...(p.party||[]).map(m=>m.species)];
 const families = new Map();
 for(const id of known) {
   const species=speciesData(id);
   if(!species || !speciesAvailable(p,species.name)) continue;
   const root=baseSpeciesOf(species.name);
   if(speciesData(root) && speciesAvailable(p,root)) families.set(root,speciesLabel(root));
 }
 return [...families].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name));
}
export function researchAccelerators(p, now=Date.now()) {
 return (p.eggs?.list||[]).filter(e=>e.since!=null && TIERS[e.tier] && !e.special).sort((a,b)=>a.slot-b.slot).flatMap(e=>{
   const status=eggStatus(e,now,eggSpeedFor(p,e));
   if(status.ready) return [];
   const wins=Math.max(0,Math.min(100,TIERS[e.tier].winsToHatch-(e.winsDone||0),Math.ceil(status.remainingMs/winCredit(e))));
   return wins?[{id:e.id,slot:e.slot,tier:e.tier,name:TIERS[e.tier].label+" egg",progress:Math.floor(status.progress*100),wins}]:[];
 });
}
function state(p) {return p.researchExchange || {};}
export function researchExchangeView(p,now=Date.now()) {
 const day=gameDay(now), spent=state(p).ticketDay===day ? state(p).ticketsBought||0 : 0;
 return {...researchExchangeUnlock(p), ticketsLeft:Math.max(0,2-spent), ticketFull:(p.tickets||0)>=ticketCapacity(p), offers:EXCHANGE, families:researchFamilies(p), eggs:researchAccelerators(p,now), bp:p.tower?.bp||0};
}
export function buyResearchExchange(p,body,now=Date.now()) {
 const {id,target,price}=body||{}, o=ITEM(id), view=researchExchangeView(p,now);
 if(!view.unlocked) throw Error("Complete Oak’s projects across all four regions first.");
 if(!o || price!==o.price) throw Error("That research offer changed. Review the exchange.");
 if((p.research||0)<o.price) throw Error("Not enough Research Points.");
 let egg, family, win;
 if(id==="accelerator") {
   const chosen=view.eggs.find(e=>e.id===target);
   if(!chosen) throw Error("Choose an incubating egg that still needs hatch progress.");
   win=chosen.wins; egg=p.eggs.list.find(e=>e.id===target);
 }
 if(id==="family-candy") {
   family=view.families.find(f=>f.id===target);
   if(!family) throw Error("Choose a registered Pokémon family.");
   if(!Number.isSafeInteger((p.pokemonCandies?.[family.id]||0)+10)) throw Error("Your family-candy balance is full.");
 }
 if(id==="ticket" && (!view.ticketsLeft || view.ticketFull)) throw Error(!view.ticketsLeft?"Daily ticket exchange limit reached.":"Your Expedition Tickets are full.");
 if(id==="battle-points" && !Number.isSafeInteger((p.tower?.bp||0)+20)) throw Error("Your Battle Point balance is full.");
 // Validate above before spending. addEgg uses normal region/rarity pool and
 // creates an ordinary waiting egg (no special, guaranteed shiny, or legendary).
 if(o.tier) addEgg(p,{tier:o.tier,source:"reward",now});
 else if(id==="accelerator") egg.winsDone=(egg.winsDone||0)+win;
 else if(id==="family-candy") {p.pokemonCandies??={};p.pokemonCandies[family.id]=(p.pokemonCandies[family.id]||0)+10;}
 else if(id==="ticket") {
   p.researchExchange??={};p.researchExchange.ticketDay=gameDay(now);
   p.researchExchange.ticketsBought=3-view.ticketsLeft;p.tickets=(p.tickets||0)+1;
 } else if(id==="battle-points") {const tower=towerOf(p);tower.bp=(tower.bp||0)+20;}
 p.researchExchange??={};p.researchExchange.unlockedAt ||= now;
 p.research-=o.price;
 return o;
}
