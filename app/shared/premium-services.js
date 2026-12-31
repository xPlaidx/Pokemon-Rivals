// Sinnoh Champion services. Both server and guest use exactly these quotes,
// inventory caps and authoritative state transitions. All purchases are in
// Pokédollars, with no change to the BP shop or competitive mechanics.
import { regionChampion } from "./region-content.js";
import { daycareIds } from "./daycare.js";
import { idleReservationIds, campPokemonId } from "./idle-sessions.js";
import { martPurchaseRoom } from "./mart.js";
import { spendMoney } from "./money.js";
import { gainExperience, normalizeGrowth, experienceNeeded, totalExperience } from "./pokemon-growth.js";
import { speciesData } from "./game-data.js";
export const PREMIUM_SERVICES_VERSION=1;
export const CAMP_MILLISECONDS=8*60*60*1000;
export const PREMIUM_OFFERS=Object.freeze([
  {id:"supply-crate",title:"Expedition Supply Crate",price:110000,kind:"supplies",detail:"100 Ultra Balls, 10 Hyper Potions and 5 Revives.",items:{ultra:100,hyperpotion:10,revive:5}},
  {id:"training-camp",title:"Training Camp",price:150000,kind:"camp",detail:"Raise one boxed Pokémon to Lv. 50. Returns after 8 hours."},
  {id:"platinum-card",title:"Platinum trainer-card finish",price:250000,kind:"cosmetic",detail:"A permanent platinum-edged finish for your Trainer ID."},
  {id:"legendary-gallery",title:"Legendary Gallery",price:500000,kind:"cosmetic",detail:"A dedicated display of your caught legendary Pokémon in the Trophy Room."},
  {id:"hall-of-legends",title:"Hall of Legends",price:750000,kind:"cosmetic",detail:"A permanent gold-and-indigo Trophy Room theme."},
]);
const definitions=new Map(PREMIUM_OFFERS.map(o=>[o.id,o]));
export const premiumUnlocked=p=>regionChampion(p,"sinnoh");
export const premiumCamp=p=>p?.premiumServices?.camp||null;
export const premiumOwned=(p,id)=>p?.premiumServices?.owned?.[id]===true;
export const premiumEquipped=(p,id)=>premiumOwned(p,id)&&p?.premiumServices?.equipped?.[id]===true;
const validId=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{8,80}$/.test(s);
const state=p=>(p.premiumServices??={owned:{},equipped:{},receipts:[],camp:null});
const activeRun=p=>!!(p.gymRun?.active||p.leagueRun?.active||p.encounter||p.tournament?.run||p.tower?.run||["factory","hall","castle","arcade","pyramid"].some(f=>p.tower?.[f]?.run));
export function campEligibility(p,c){
  if(!c || !speciesData(c.species,c.form))return "Choose an owned Pokémon.";
  if(!Number.isInteger(c.level)||c.level<1||c.level>=50)return "Only Pokémon below Lv. 50 qualify.";
  if((p.teamIds||[]).includes(c.id))return "Move this Pokémon to your Collection first.";
  if(daycareIds(p).includes(c.id))return "This Pokémon is at the Day Care.";
  if(idleReservationIds(p).has(c.id))return "This Pokémon is already away.";
  return "";
}
export const premiumDelivery = (p,offer) => Object.fromEntries(Object.entries(offer.items || {}).map(([id,n]) => [id,Math.min(n,martPurchaseRoom(p,id))]));
export function premiumReason(p,offer,now=Date.now()){
  if(!premiumUnlocked(p))return "Become Sinnoh Champion.";
  if(offer.kind==="cosmetic"&&premiumOwned(p,offer.id))return "Already owned";
  if(offer.id==="training-camp"){
    if(premiumCamp(p))return "Training Camp is occupied.";
    if(activeRun(p))return "Finish your current battle or run first.";
    if(!(p.party||[]).some(c=>!campEligibility(p,c)))return "No eligible boxed Pokémon below Lv. 50.";
  }
  if((p.money||0)<offer.price)return "Not enough Pokédollars.";
  return "";
}
export function premiumServiceAction(p,body,now=Date.now(),{reservedIds=new Set()}={}){
  if(!premiumUnlocked(p))throw Error("Become Sinnoh Champion before unlocking Premium Services.");
  const {action,id,price,target,requestId,enabled,campId}=body||{};
  if(action==="collect"){
    const camp=premiumCamp(p);
    if(!camp||camp.id!==campId)throw Error("That Training Camp has already been collected or is no longer active.");
    if(now<camp.endsAt)throw Error("Training Camp is not ready to collect.");
    if(activeRun(p))throw Error("Finish your current battle or run first.");
    const c=(p.party||[]).find(c=>c.id===camp.pokemonId);
    if(!c)throw Error("Your Pokémon is not in the Collection. Contact support; the reservation has been preserved.");
    // Train a clone; invalid growth state cannot alter or discard the real
    // creature. The regular level-up path preserves moves and pending offers.
    const next=structuredClone(c);
    if(next.level>=50)throw Error("The saved Pokémon's level changed unexpectedly. Contact support.");
    normalizeGrowth(next);
    next.xp=Math.max(0,Math.min(experienceNeeded(next)-1,next.xp||0));
    const amount=totalExperience(next.species,50)-totalExperience(next.species,next.level)-next.xp;
    gainExperience(p,next,amount,undefined,undefined,false,50);
    if(next.level!==50)throw Error("Training could not finish. Try again.");
    next.xp=0;
    Object.assign(c,next);
    state(p).camp=null;
    return {id:"training-camp",collected:c.id,level:50};
  }
  const offer=definitions.get(id);
  if(!offer)throw Error("Choose a valid Premium Service.");
  if(action==="equip"){
    if(offer.kind!=="cosmetic"||!premiumOwned(p,id)||typeof enabled!=="boolean")throw Error("Choose an owned cosmetic.");
    const st=state(p);(st.equipped??={})[id]=enabled;
    return {id,equipped:enabled};
  }
  if(action!=="buy"||price!==offer.price||!validId(requestId))throw Error("This Premium Service quote changed. Review it again.");
  const old=p?.premiumServices?.receipts?.find(r=>r.id===requestId);
  if(old){if(old.offer!==id||old.target!==(target||null))throw Error("That purchase was already used.");return {id,retry:true};}
  const reason=premiumReason(p,offer,now);if(reason)throw Error(reason);
  if(offer.id==="training-camp"){
    const c=(p.party||[]).find(c=>c.id===target);const problem=campEligibility(p,c);
    if(problem)throw Error(problem);
    if(reservedIds.has(target))throw Error("This Pokémon is reserved for a trade or friend battle.");
  }else if(target!=null)throw Error("This service does not accept a Pokémon.");
  // Every requirement is checked before funds, items or reservations change.
  spendMoney(p,offer.price);
  const st=state(p);
  if(offer.items){
    p.items??={};
    for(const [item,n] of Object.entries(premiumDelivery(p,offer)))if(item==="ultra")p.ultra=(p.ultra||0)+n;else p.items[item]=(p.items[item]||0)+n;
  }else if(offer.kind==="camp"){
    st.camp={id:requestId,pokemonId:target,startedAt:now,endsAt:now+CAMP_MILLISECONDS};
  }else{
    (st.owned??={})[id]=true;(st.equipped??={})[id]=true;
  }
  st.receipts=[...(st.receipts||[]),{id:requestId,offer:id,target:target||null}].slice(-64);
  return {id};
}
