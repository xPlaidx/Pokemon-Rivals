// Endgame RP purchases. Prices and targets are verified server-side;
// only existing game pools and gates are used. Keep one receipt per accepted request.
import { projectsFor, projectReady } from "./items.js";
import { regionChampion, regionOpen } from "./region-content.js";
import { REGION_IDS } from "./region-progress.js";
import { speciesAvailable, speciesRegion } from "./species-availability.js";
import { speciesData, speciesLabel } from "./game-data.js";
import { areasOf, areaFor, tablesFor, METHOD_NAMES } from "./expeditions.js";
import { areaUnlocked, unlockedMethods, assertApproach } from "./trainer-progress.js";
import { isSafariLocation } from "./safari.js";
import { LEGENDARY_EGG_SPECIES, caughtLegendaryEggSpecies, rewardEggSpecies, addEgg } from "./eggs.js";
import { timeOfDayFor } from "./time-of-day.js";

export const RESEARCH_CONTRACTS_VERSION = 1;
export const CONTRACTS = Object.freeze([
  {id:"habitat-scanner", name:"Habitat Scanner", price:5000, detail:"Double the relative encounter weight of a previously seen species on your next matching idle expedition."},
  {id:"targeted-rare-egg", name:"Targeted Rare Egg", price:6000, detail:"Choose a type. Receive a random eligible Rare Egg whose species has that type.",tier:"rare"},
  {id:"regional-legendary-egg", name:"Regional Legendary Egg", price:12000, detail:"Choose a region. Receive a random previously caught eligible Legendary or Mythical species from that region.",tier:"legendary"},
]);
const config=id=>CONTRACTS.find(o=>o.id===id);
const state=p=>p.researchContracts||{};
const niceRegion=region=>region[0].toUpperCase()+region.slice(1);
const legendary = new Set(LEGENDARY_EGG_SPECIES);

export function contractsUnlock(p) {
  // Optional endgame expedition training is not a regular Oak project prerequisite.
  const projects=projectsFor({...p,specialOrdersVersion:2,martOrderPolicy:1}).filter(g=>!g.optionalEndgame);
  const done=projects.filter(g=>projectReady(p,g.id)).length;
  const champion=regionChampion(p,"sinnoh")&&regionOpen(p,"sinnoh");
  const allRegions=REGION_IDS.every(r=>regionOpen(p,r));
  return {unlocked:!!p.simulated||(champion&&allRegions&&done===projects.length), champion:!!p.simulated||champion, done,total:projects.length};
}
const seenNames=p=>new Set([...(p.pokedex?.seen||[]),...(p.pokedex?.caught||[])].map(x=>speciesData(x)?.name).filter(n=>n&&!legendary.has(n)&&speciesAvailable(p,n)));
function scannerAreaMatches(p,species,area,method) {
  if(!area||!areaUnlocked(p,area)||isSafariLocation(area.id)||!speciesAvailable(p,species)||legendary.has(species))return false;
  try{assertApproach(p,area.id,method);}catch{return false;}
  return tablesFor(area.id,method,undefined,p).some(t=>t.slots.some(s=>s.species===species&&s.weight>0));
}
export function habitatScannerOptions(p) {
 const seen=seenNames(p), found=new Map();
 for(const region of REGION_IDS.filter(r=>regionOpen(p,r)))for(const area of areasOf(region)){
   if(!areaUnlocked(p,area)||isSafariLocation(area.id))continue;
   for(const method of unlockedMethods(area,p)){
     // No time-of-day/event/swarm pool: a permanently natural, currently unlocked encounter is required.
     for(const species of new Set(tablesFor(area.id,method,undefined,p).flatMap(t=>t.slots.filter(s=>s.weight>0).map(s=>s.species)))){
       if(!seen.has(species))continue;
       if(!found.has(species))found.set(species,[]);
       const relevant=tablesFor(area.id,method,undefined,p).filter(t=>t.slots.some(s=>s.species===species&&s.weight>0));
       const times=relevant.some(t=>!t.time||t.time==="any")?null:[...new Set(relevant.flatMap(t=>t.time.split("+")))];
       found.get(species).push({area:area.id,name:area.name,method,methodName:METHOD_NAMES[method]||method,region,times});
     }
   }
 }
 return [...found].map(([species,locations])=>({species,name:speciesLabel(species),locations:locations.sort((a,b)=>a.name.localeCompare(b.name)||a.methodName.localeCompare(b.methodName))})).sort((a,b)=>a.name.localeCompare(b.name));
}
export const targetedRarePool=(p,type)=>rewardEggSpecies(p,"rare").filter(n=>speciesData(n)?.types.includes(type));
export const regionalLegendaryPool=(p,region)=>REGION_IDS.includes(region)&&regionOpen(p,region)
  ? caughtLegendaryEggSpecies(p).filter(n=>speciesRegion(n)===region):[];
export const rareTypeOptions=p=>[...new Set(rewardEggSpecies(p,"rare").flatMap(n=>speciesData(n)?.types||[]))].sort().map(type=>({id:type,name:type,count:targetedRarePool(p,type).length}));
export const legendaryRegionOptions=p=>REGION_IDS.map(region=>({id:region,name:niceRegion(region),count:regionalLegendaryPool(p,region).length})).filter(o=>o.count>0);

const activeScanner=p=>state(p).pendingScanner||null;
export function researchContractsView(p,now=Date.now()) {
 const gate=contractsUnlock(p), receipts=state(p).receipts||[],pending=activeScanner(p);
 const offers=CONTRACTS;
 const targetTypes=gate.unlocked?rareTypeOptions(p):[];
 const targetRegions=gate.unlocked?legendaryRegionOptions(p):[];
 const scannerOptions=gate.unlocked&&!pending?habitatScannerOptions(p):[];
 return {...gate,offers,pendingScanner:pending,scannerOptions,targetTypes,targetRegions,receipts:[...receipts].reverse()};
}
export function buyResearchContract(p,body,now=Date.now(),rand=Math.random) {
 const {id,price,requestId,species,area,method,type,region}=body||{};
 const o=config(id);
 if(!o||price!==o.price)throw Error("That research offer changed. Review the exchange.");
 if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,80}$/.test(requestId))throw Error("Refresh your exchange quote.");
 if(!contractsUnlock(p).unlocked)throw Error("Become Sinnoh Champion and complete Oak’s research first.");
 if(p.encounter||p.gymRun?.active||p.leagueRun?.active||p.safari)throw Error("Finish your current activity before making a research exchange.");
 const previous=(state(p).receipts||[]),existing=previous.find(r=>r.requestId===requestId);
 const target=id==="habitat-scanner"?{species,area,method}:id==="targeted-rare-egg"?{type}:{region};
 if(existing){
   if(existing.id!==id||JSON.stringify(existing.target)!==JSON.stringify(target))throw Error("This quote has already been used.");
   return existing;
 }
 if((p.research||0)<o.price)throw Error("Not enough Research Points.");
 let egg, scanner;
 if(id==="habitat-scanner"){
   if(activeScanner(p))throw Error("You already have an active Habitat Scanner.");
   if(typeof species!=="string"||typeof area!=="string"||typeof method!=="string"||!seenNames(p).has(species)||!scannerAreaMatches(p,species,areaFor(area),method))throw Error("Choose a previously seen non-Legendary species and an eligible natural location and method.");
   scanner={species,area,method,requestId};
 } else {
   const pool=id==="targeted-rare-egg"?targetedRarePool(p,type):regionalLegendaryPool(p,region);
   if(!pool.length)throw Error(id==="targeted-rare-egg"?"Choose a type with eligible Rare species.":"Choose a region with a previously caught eligible Legendary or Mythical species.");
   // Exact species prevents addEgg's base-species resolver from changing the selected type or region.
   egg=addEgg(p,{species:pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))],tier:o.tier,source:"reward",exactSpecies:true,now,rand});
 }
 // Validations precede any RP debit or receipt. addEgg's normal, non-special reward path is used unchanged.
 const receipt={requestId,id,name:o.name,price:o.price,target,createdAt:now,status:scanner?"pending":"completed",...(egg?{eggId:egg.id}:{})};
 p.researchContracts??={};
 // Keep durable receipt IDs: an old replay must never become a new paid purchase.
 p.researchContracts.receipts=[...previous,receipt];
 if(scanner)p.researchContracts.pendingScanner=scanner;
 p.research-=o.price;
 return receipt;
}

// Called only after startIdle has validated and assigned a new session. A mismatched location or method never uses it.
// The snapshot survives reload/settlement and midnight. A paid unused scanner remains pending until a matching valid departure.
export function consumeHabitatScanner(p,session,now=Date.now(),encounterTimes=null) {
 const scanner=activeScanner(p);
 if(!scanner||scanner.area!==session.region||scanner.method!==session.method)return null;
 if(!scannerAreaMatches(p,scanner.species,areaFor(scanner.area),scanner.method))return null;
 // Don't spend a night-only scanner on a shorter expedition wholly in daytime.
 // Scheduled natural tables are checked with the same local clock used in settlement;
 // calendar events only add slots to those tables. Swarms retain their own chance.
 if(Array.isArray(encounterTimes)&&!encounterTimes.some(at=>tablesFor(scanner.area,scanner.method,timeOfDayFor(p,at),p).some(t=>t.slots.some(s=>s.species===scanner.species&&s.weight>0))))return null;
 session.habitatScanner={species:scanner.species,area:scanner.area,method:scanner.method};
 const r=(state(p).receipts||[]).find(r=>r.requestId===scanner.requestId);
 if(r){r.status="used";r.usedAt=now;r.sessionId=session.id;}
 delete p.researchContracts.pendingScanner;
 return session.habitatScanner;
}
