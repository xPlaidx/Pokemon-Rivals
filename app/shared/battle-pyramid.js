import { recordPyramidSeasonProgress } from "./pyramid-seasons.js";
import { noteCoopCounter } from "./cooperative-research.js";
// Battle Pyramid: all Pokémon, progress, loot and battle state belong only to
// one disposable expedition. Outside the run only entry tickets, marks, BP
// and the compact attempt record change. The seed and simulator checkpoint
// live in a separate server-private field, never in the player response.
import { gymLeadersOf } from "./trainers.js";
import { catalog, speciesData } from "./game-data.js";
import { movesFor, snapshot } from "./battle.js";
import { totalExperience } from "./pokemon-growth.js";
import { applyBuild, pickBuilds } from "./builds.js";
import { idleReservationIds } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { regionChampion } from "./region-content.js";
import { towerOf, rng, grantBattlePoints, bpLeftToday, applyTowerState } from "./battle-tower.js";
import { gameDay, nextReset } from "./reset-clock.js";
import { randomTraits, STAT_KEYS } from "./individuals.js";
import { catchChance } from "./economy.js";
import { ITEMS } from "./items.js";
import { eggWin } from "./eggs.js";
import { NATURE_NAMES, natureEffect } from "./natures.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";
import { hasForms, formOf, formSpecies, BATTLE_ONLY } from "./forms.js";

export const PYRAMID_VERSION = 1;
export const PYRAMID_REWARD_DRAFT_VERSION = 1;
export const PYRAMID_DAILY_SEED_VERSION = 1;
export const PYRAMID_COLLECTION_VERSION = 1;
export const PYRAMID_FULL_MASTERY_VERSION = 1;
export const PYRAMID_COLLECTION_STARTERS = Object.freeze(["Charmander","Squirtle","Bulbasaur"]);
export const PYRAMID_FLOORS = 30;
// Free temporary kit, independent of the trainer’s permanent Bag.
export const PYRAMID_START_SUPPLIES = Object.freeze({potion:2,ether:1,revive:0,antidote:1,ball:0,evolutionToken:0,natureMint:0,abilityPill:0});
export const PYRAMID_COLLECTION_START_SUPPLIES = Object.freeze({...PYRAMID_START_SUPPLIES,ball:2});
export const PYRAMID_STARTER_KIT_VERSION=2;
// One permanent, sequential starter-kit track. Better medicine and balls
// are distinct single-use items, not buffs to ordinary loot or selectable packs.
const requirement=(kind,goal,label)=>Object.freeze({kind,goal,label});
const kit=(tier,description,requirements,changes={})=>Object.freeze({id:"tier"+tier,tier,label:"Tier "+tier,description,requirements:Object.freeze(requirements),supplies:Object.freeze({...PYRAMID_COLLECTION_START_SUPPLIES,...changes})});
export const PYRAMID_STARTER_KITS=Object.freeze([
 kit(1,"Your first expedition supplies.",[]),
 kit(2,"Super Potions and Great Balls.",[requirement("floor",10,"Defeat the Act I Champion"),requirement("collection",10,"Unlock 10 Pyramid families")],{potion:0,superpotion:2,ball:0,greatBall:2}),
 kit(3,"Hyper Potions, Max Ether and Ultra Balls.",[requirement("floor",20,"Defeat the Act II Champion"),requirement("mastery5",5,"Reach Rank 5 with 5 families"),requirement("relics",15,"Discover 15 different relics")],{potion:0,hyperpotion:2,ether:0,maxether:1,ball:0,ultraBall:2}),
 kit(4,"Full recovery supplies and a bonus Max Revive.",[requirement("floor",30,"Conquer the summit"),requirement("mastery8",6,"Reach Rank 8 with 6 families"),requirement("relics",25,"Discover 25 different relics")],{potion:0,maxpotion:2,ether:0,maxether:1,ball:0,ultraBall:2,maxrevive:1}),
]);
export const pyramidStarterKitLabel=id=>PYRAMID_STARTER_KITS.find(k=>k.id===id)?.label||"Tier 1";
export const PYRAMID_BALL_TYPES=Object.freeze([{id:"ball",ball:"basic",name:"Poké Ball"},{id:"greatBall",ball:"great",name:"Great Ball"},{id:"ultraBall",ball:"ultra",name:"Ultra Ball"}].map(Object.freeze));
export const pyramidBallCount=run=>PYRAMID_BALL_TYPES.reduce((n,b)=>n+Math.max(0,Number(run?.supplies?.[b.id])||0),0);
export function pyramidBallOptions(run){
 const offer=run?.reward?.catch;
 return PYRAMID_BALL_TYPES.filter(b=>(run?.supplies?.[b.id]||0)>0).map(b=>({...b,count:run.supplies[b.id],chance:b.id==="ball"?(offer?.chance??0):(offer?.chances?.[b.id]??offer?.chance??0)}));
}

export const PYRAMID_BP = [2,2,2,3,3,3,4,4,4,6, 3,3,3,3,3,4,4,4,4,8, 4,4,4,4,4,4,4,5,5,10];
export const PYRAMID_CHECKPOINTS = [3,6,10,13,16,20,23,26,30];
export const pyramidAct = floor => Math.floor((floor-1)/10)+1;
export const pyramidActFloor = floor => (floor-1)%10+1;
const ACT_ROMAN=["I","II","III"];
const CHAMPIONS=[
  {name:"Granite",pic:"sinnoh_veteran"},
  {name:"Obsidian",pic:"sinnoh_ace_trainer_male"},
  {name:"Summit",pic:"sinnoh_black_belt"},
];
const isBoss=kind=>kind==="guardian"||kind==="champion";
const championName=floor=>`Act ${ACT_ROMAN[pyramidAct(floor)-1]} Champion · ${CHAMPIONS[pyramidAct(floor)-1].name}`;
export const PYRAMID_BOONS = Object.freeze([
  {id:"medic",label:"Field Medic",description:"Living Pokémon recover 8% max HP after each victory."},
  {id:"merchant",label:"Merchant’s Favor",description:"15% off Supply Shop prices (rounded up to a whole Pokédollar)."},
  {id:"scholar",label:"Scholar’s Insight",description:"Gain one extra level after Guardian or Champion victories, up to the current floor’s cap."},
  {id:"calming",label:"Calming Presence",description:"Wild Pokémon’s flee risk is reduced by 10 percentage points, to a minimum of 5%."},
  {id:"prospector",label:"Prospector’s Luck",description:"Earn 20% more run Pokédollars from victories."},
  {id:"reserves",label:"Deep Reserves",description:"Restore 1 PP to every known move of each living Pokémon after every victory."},
  {id:"herbal",label:"Herbal Ward",description:"Clear status conditions on living Pokémon after Guardian or Champion victories."},
  {id:"forager",label:"Forager",description:"Find one extra ordinary run supply after each Elite victory."},
  {id:"rescue",label:"Rescue Instinct",description:"Once per Act, revive the first fainted teammate to 25% HP after a Guardian or Champion victory."},
]);
const hasBoon=(run,id)=>!!run.boons?.some(boon=>boon.id===id);
export const PYRAMID_RELICS=Object.freeze([
  {id:"relic-oakJournal",rarity:"uncommon",category:"Growth",label:"Oak’s Field Journal",description:"Gain one extra level after Elite victories, capped by the floor.",icon:"luckyegg"},
  {id:"relic-goldenPurse",rarity:"uncommon",category:"Economy",label:"Golden Purse",description:"Earn 10% more run Pokédollars from each victory.",icon:"amuletcoin"},
  {id:"relic-healingStone",rarity:"rare",category:"Recovery",label:"Healing Stone",description:"Living Pokémon recover 5% max HP after every victory.",icon:"smoothrock"},
  {id:"relic-ppCharm",rarity:"uncommon",category:"Recovery",label:"PP Charm",description:"Restore 2 PP to each known move on living Pokémon after every Guardian or Champion.",icon:"elixir"},
  {id:"relic-apricornCharm",rarity:"uncommon",category:"Capture",label:"Apricorn Charm",description:"Wild catch chance +5 percentage points (up to 95%); flee risk −5 points (minimum 5%).",icon:"friendball"},
  {id:"relic-merchantToken",rarity:"uncommon",category:"Economy",label:"Merchant Token",description:"Get 10% off at future Supply Shops.",icon:"luckincense"},
  {id:"relic-sunBadge",rarity:"common",category:"Recovery",label:"Sun Badge",description:"Clear status on living Pokémon after every Elite victory.",icon:"soothebell"},
  {id:"relic-supplyCompass",rarity:"common",category:"Supplies",label:"Supply Compass",description:"Find one extra ordinary run supply after Guardian or Champion victories.",icon:"scopelens"},
  {id:"relic-sitrusCrest",rarity:"common",category:"Recovery",label:"Sitrus Crest",description:"After an Elite or Champion victory, heal the most injured living teammate by 12% max HP.",icon:"sitrusberry"},
  {id:"relic-restStone",rarity:"uncommon",category:"Recovery",label:"Rest Stone",description:"Recovery rooms restore an extra 15% max HP to living Pokémon.",icon:"leftovers"},
  {id:"relic-leppaTalisman",rarity:"common",category:"Recovery",label:"Leppa Talisman",description:"After each victory, restore 1 PP to the most depleted move on a living teammate.",icon:"leppaberry"},
  {id:"relic-etherRing",rarity:"common",category:"Recovery",label:"Ether Ring",description:"Recovery rooms restore an extra 10% max PP to every move on living Pokémon.",icon:"ether"},
  {id:"relic-cleanseSeal",rarity:"common",category:"Recovery",label:"Cleanse Seal",description:"After wild victories, cure the first living teammate with a status condition.",icon:"fullheal"},
  {id:"relic-firstAidBadge",rarity:"uncommon",category:"Recovery",label:"First Aid Badge",description:"Run Revives restore 75% max HP instead of 50%.",icon:"revive"},
  {id:"relic-medicBadge",rarity:"uncommon",category:"Recovery",label:"Medic Badge",description:"Run Potions restore 40% max HP instead of 30% (minimum 20 HP).",icon:"potion"},
  {id:"relic-purifyCharm",rarity:"common",category:"Recovery",label:"Purify Charm",description:"Using a run Status Cure also restores 10% max HP.",icon:"antidote"},
  {id:"relic-campfireToken",rarity:"rare",category:"Recovery",label:"Campfire Token",description:"Once per Act, a Recovery room revives one fainted teammate to 25% HP.",icon:"charcoal"},
  {id:"relic-captureSeal",rarity:"uncommon",category:"Capture",label:"Capture Seal",description:"Wild catch chance +8 percentage points (up to 95%).",icon:"nestball"},
  {id:"relic-smokeTag",rarity:"uncommon",category:"Capture",label:"Smoke Tag",description:"Wild flee risk is reduced by 10 percentage points (minimum 5%).",icon:"smokeball"},
  {id:"relic-nestSigil",rarity:"uncommon",category:"Capture",label:"Nest Sigil",description:"Newly caught run recruits begin with 75% max HP instead of 50%.",icon:"premierball"},
  {id:"relic-ballScrip",rarity:"common",category:"Supplies",label:"Ball Scrip",description:"Find one run Poké Ball every 3 wild victories after acquiring this relic.",icon:"friendball"},
  {id:"relic-victorPurse",rarity:"common",category:"Economy",label:"Victor’s Purse",description:"Earn 10% more run Pokédollars from Elite or Champion victories.",icon:"nugget"},
  {id:"relic-bargainTicket",rarity:"common",category:"Economy",label:"Bargain Ticket",description:"Future Supply Shop Poké Balls and Potions cost 10% less, stacked with other discounts.",icon:"amuletcoin"},
  {id:"relic-shrinePurse",rarity:"common",category:"Exploration",label:"Shrine Purse",description:"Ancient shrines also yield ₽80 + ₽5 per floor in run money.",icon:"bigmushroom"},
  {id:"relic-traderBadge",rarity:"common",category:"Supplies",label:"Trader Badge",description:"Every future Supply Shop stocks one extra Poké Ball; still pay its price.",icon:"repeatball"},
  {id:"relic-fieldScholar",rarity:"rare",category:"Growth",label:"Field Scholar",description:"After trainer victories, the lowest-level living teammate gains one extra level, capped by the floor.",icon:"luckyegg"},
  {id:"relic-evolutionSeal",rarity:"uncommon",category:"Growth",label:"Evolution Seal",description:"Find one extra Evolution shard at each cleared checkpoint, up to Bag capacity.",icon:"heartscale"},
  {id:"relic-studyLens",rarity:"rare",category:"Growth",label:"Study Lens",description:"One of the three battle draft choices is bonus training when a living teammate can gain levels.",icon:"wiseglasses"},
  {id:"relic-moveArchive",rarity:"rare",category:"Growth",label:"Move Archive",description:"One of the three battle draft choices is a legal learnable move when available.",icon:"scopelens"},
  {id:"relic-hunterCrest",rarity:"uncommon",category:"Combat",label:"Hunter Crest",description:"At the start of a wild battle, the lead gains +1 Attack stage until it switches.",icon:"blackbelt"},
  {id:"relic-tacticianSeal",rarity:"rare",category:"Combat",label:"Tactician Seal",description:"At the start of a trainer battle, the lead gains +1 Special Attack stage until it switches.",icon:"twistedspoon"},
  {id:"relic-bulwarkBadge",rarity:"uncommon",category:"Combat",label:"Bulwark Badge",description:"At the start of an Elite battle, the lead gains +1 Defense stage until it switches.",icon:"metalcoat"},
  {id:"relic-championWard",rarity:"rare",category:"Combat",label:"Champion Ward",description:"At the start of a Champion battle, the lead gains +1 Special Defense stage until it switches.",icon:"spelltag"},
  {id:"relic-desperateFeather",rarity:"uncommon",category:"Combat",label:"Desperate Feather",description:"A lead starting a battle at one-third HP or less gains +1 Speed stage until it switches.",icon:"quickclaw"},
  {id:"relic-ironRation",rarity:"common",category:"Supplies",label:"Iron Ration",description:"Find one run Potion every 2 trainer victories after acquiring this relic.",icon:"oranberry"},
  {id:"relic-amberFlask",rarity:"uncommon",category:"Supplies",label:"Amber Flask",description:"Find one run Ether every 3 battle victories after acquiring this relic.",icon:"elixir"},
  {id:"relic-antidoteKit",rarity:"common",category:"Supplies",label:"Antidote Kit",description:"Find one run Status Cure after each Elite victory, up to Bag capacity.",icon:"antidote"},
  {id:"relic-ancientMap",rarity:"common",category:"Exploration",label:"Ancient Map",description:"Ancient shrine traps deal 5% max HP damage instead of 10%.",icon:"hardstone"},
  {id:"relic-stockLedger",rarity:"common",category:"Economy",label:"Stock Ledger",description:"Future Supply Shop Revives cost 15% less, stacked with other discounts (40% total cap).",icon:"revive"},
  {id:"relic-safePassage",rarity:"common",category:"Exploration",label:"Safe Passage",description:"Visiting a Supply Shop restores 10% max HP to living teammates, even without a purchase.",icon:"shellbell"},
  {id:"relic-reserveCapsule",rarity:"common",category:"Supplies",label:"Reserve Capsule",description:"Run Ethers restore 15 PP to a selected move instead of 10.",icon:"ether"},
]);
const hasRelic=(run,id)=>!!run.relics?.some(relic=>relic.id===id);
const relicOf=id=>PYRAMID_RELICS.find(relic=>relic.id===id);
// Existing imported/legacy runs retain their original seeded eight-item
// pool. The separate collection mode is the expanded current experience.
const unownedRelics=run=>(run.collectionVersion?PYRAMID_RELICS:PYRAMID_RELICS.slice(0,8)).filter(relic=>!hasRelic(run,relic.id));
// Tiers are selected before candidates, so having more common items in a
// catalog never changes the roll percentages. If the current viable pool
// lacks a tier, only that tier's weight is omitted (not a wasted offer).
export function pyramidRarityWeights(floor,kind){
  const act=Math.max(1,Math.min(3,pyramidAct(floor))),major=kind==="elite"||kind==="champion";
  const weights=major?[[60,30,10],[54,34,12],[49,36,15]][act-1]:[[70,25,5],[65,28,7],[60,31,9]][act-1];
  return {common:weights[0],uncommon:weights[1],rare:weights[2]};
}
function weightedTier(rand,weights,available){
  const tiers=Object.entries(weights).filter(([tier])=>available.includes(tier));
  const total=tiers.reduce((n,[,weight])=>n+weight,0);
  if(!total)return null;
  let roll=rand(total);
  for(const [tier,weight] of tiers){if(roll<weight)return tier;roll-=weight;}
  return tiers.at(-1)[0];
}
function weightedRelicIndex(rand,pool,weights){
  const tier=weightedTier(rand,weights,pool.map(x=>x.rarity));
  const indices=pool.map((x,i)=>x.rarity===tier?i:-1).filter(i=>i>=0);
  return indices[rand(indices.length)];
}



export const PYRAMID_ENVIRONMENT = {background:"building",location:"Battle Pyramid",method:"land",methodName:"Battle Pyramid",label:"Pyramid ruins"};
const FACILITIES = ["tower","factory","hall","castle","arcade"];
// The old ceiling remains available to already-started climbs.  New starts
// persist a progression version, so a mid-run app update cannot remove levels,
// invalidate a pending training offer, or reroll an established opponent.
export const PYRAMID_LEVEL_CAP = 100;
export const PYRAMID_PROGRESSION_VERSION=2;
export const PYRAMID_SLOW_LEVEL_CAP=65;
const SLOW_FLOOR_CAPS=[8,10,12,14,16,18,20,22,24,25];

// Room XP cannot over-level a run before its depth. An aggressive three-fight
// route earns a head start without reaching final evolutions at an early floor.
const FLOOR_LEVEL_CAPS = [10,14,18,22,25,28,31,34,37,40];
export const pyramidFloorLevelCap=(floor,progressionVersion)=>progressionVersion===PYRAMID_PROGRESSION_VERSION
  ?floor<=10?SLOW_FLOOR_CAPS[floor-1]:Math.min(PYRAMID_SLOW_LEVEL_CAP,25+2*(floor-10))
  :floor<=10?FLOOR_LEVEL_CAPS[floor-1]:Math.min(PYRAMID_LEVEL_CAP,40+3*(floor-10));
const slowProgression=run=>run.progressionVersion===PYRAMID_PROGRESSION_VERSION;
const runLevelCap=run=>pyramidFloorLevelCap(run.floor,run.progressionVersion);
const canon = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g,"");
const naturalMoves = (species, level) => movesFor(species, level).filter(id=>catalog.moves[id]);
const ppOf = id => catalog.moves[id]?.pp || 1;
const moveRow = id => ({id,name:catalog.moves[id]?.name||id,pp:ppOf(id),maxpp:ppOf(id)});
const dataOf = m => speciesData(m.species,m.form);
const maxhp = m => m.species==="Shedinja" ? 1 : Math.floor((2*dataOf(m).baseStats.hp+(m.ivs?.hp??0))*m.level/100)+m.level+10;
// Generation IV combat stats, outside temporary battle boosts/held-item effects.
// The Pyramid never imports an owned EV allocation, so its run copies use EV 0.
function runStat(m,key){
  if(key==="hp")return maxhp(m);
  const {plus,minus}=natureEffect(m.nature);
  const base=Math.floor((2*dataOf(m).baseStats[key]+(m.ivs?.[key]??0))*m.level/100)+5;
  return Math.floor(base*(key===plus ? 1.1 : key===minus ? 0.9 : 1));
}
function refreshTraitView(m){
  m.stats=Object.fromEntries(STAT_KEYS.map(key=>[key,runStat(m,key)]));
  m.abilityOptions=[...new Set(dataOf(m).abilities.filter(Boolean))];
}

const naturals = name => (speciesData(name).naturalLevelUp || speciesData(name).levelUp || []);
const available = (p,id) => !idleReservationIds(p).has(id) && !daycareIds(p).includes(id);
export const pyramidUnlocked = p => !!p?.simulated || regionChampion(p,"sinnoh");
export function pyramidOf(p) { return towerOf(p).pyramid ??= {best:0,bestAct:0,champions:[],symbols:{},run:null}; }
export const pyramidFreeToday = (p,now=Date.now()) => !!p.simulated || p.tower?.pyramid?.free?.day!==gameDay(now);
export function pyramidDailyEntry(p,now=Date.now()){
  const day=gameDay(now),state=p.tower?.pyramid;
  // A legacy attempt already started today also consumed today's first entry.
  const used=state?.dailyEntry?.day===day||state?.free?.day===day;
  return {day,used,eligible:!used,resetAt:nextReset(now)};
}
// The last successfully started trio is an account preference, not the
// current expedition's evolving/recruited team. Old saves have no preference.
function lastStarterTeam(p,collection){
 const saved=p.tower?.pyramid?.lastStarterTeam;
 const species=saved?.species;
 if(!Array.isArray(species)||species.length!==3||new Set(species).size!==3||species.some(name=>!collection.some(m=>m.species===name)))return null;
 const choices={};
 for(const name of species){
  const row=collection.find(m=>m.species===name),choice=saved.choices?.[name],out={};
  if(!choice||typeof choice!=="object")continue;
  if(choice.nature!=="Hardy"&&row.natures.includes(choice.nature))out.nature=choice.nature;
  if(choice.abilitySlot>0&&row.abilities.some(a=>a.slot===choice.abilitySlot&&a.available))out.abilitySlot=choice.abilitySlot;
  if(choice.memoryMove&&row.memories.some(m=>m.move===choice.memoryMove&&m.unlocked))out.memoryMove=choice.memoryMove;
  if(Object.keys(out).length)choices[name]=out;
 }
 return {species:[...species],choices};
}
export function pyramidAccess(p,now=Date.now()) {
 const collection=pyramidCollectionView(p),relicJournal=pyramidRelicJournal(p),starterKits=pyramidStarterKitView(p,collection,relicJournal);
 const starterKit=starterKits.filter(k=>k.unlocked).at(-1)||starterKits[0];
 const dailyEntry=pyramidDailyEntry(p,now),entryTickets=!p.simulated&&dailyEntry.eligible?1:0;
 return {masteryVersion:PYRAMID_FULL_MASTERY_VERSION,startSupplies:starterKit.supplies,starterKitVersion:PYRAMID_STARTER_KIT_VERSION,starterKits,starterKit,relicJournal,lastStarterTeam:lastStarterTeam(p,collection),collectionVersion:PYRAMID_COLLECTION_VERSION,collection,dailySeedVersion:PYRAMID_DAILY_SEED_VERSION,dailyEntry,rewardDraftVersion:PYRAMID_REWARD_DRAFT_VERSION,unlocked:pyramidUnlocked(p),freeToday:entryTickets===0,entryTickets,canAffordEntry:entryTickets===0||p.tickets>=entryTickets,bpLeft:bpLeftToday(p,now)};
}
const parents=new Map();
for(const s of Object.values(catalog.pokemon))for(const e of s.evolutions||[])if(speciesData(e.target))parents.set(e.target,s.name);
parents.set("Shedinja","Nincada");
export function earliestPyramidSpecies(species) {
  let cur=species, seen=new Set();
  while(parents.has(cur)&&!seen.has(cur)){seen.add(cur);cur=parents.get(cur);}
  return cur;
}
// Independent species mastery: no owned Pokémon, competitive build, or
// permanent Bag is used. Store only compact counters; derive rank and IV.
export const PYRAMID_MASTERY_THRESHOLDS=Object.freeze({runs:Object.freeze([5,15,30]),damage:Object.freeze([250,1000,3000]),supportMoves:Object.freeze([20,60,150]),bestFloor:Object.freeze([5,10,20,30])});
// One shared rank per combat contribution tier. Support-focused families can
// reach the same ceiling without having to build as damage dealers.
export function pyramidContributionRanks(row){
  const damage=safeCount(row?.damage),support=safeCount(row?.supportMoves);
  return PYRAMID_MASTERY_THRESHOLDS.damage.map((n,i)=>damage>=n||support>=PYRAMID_MASTERY_THRESHOLDS.supportMoves[i]);
}
const safeCount=value=>Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(value)||0)));
const metricKeys=["runs","damage","eliteWins","championWins","knockouts","supportMoves","fullClears"];
const cleanMastery=(species,row={})=>({species,...Object.fromEntries(metricKeys.map(key=>[key,safeCount(row?.[key])])),bestFloor:Math.min(PYRAMID_FLOORS,safeCount(row?.bestFloor)),acts:[...new Set((Array.isArray(row?.acts)?row.acts:[]).filter(a=>[1,2,3].includes(a)))].sort()});
const familyMoveCache=new Map();
function familyMoveInfo(base,move){
  if(!catalog.moves[move])return [];
  const key=base+":"+move;if(familyMoveCache.has(key))return familyMoveCache.get(key);
  const found=Object.values(catalog.pokemon).filter(s=>earliestPyramidSpecies(s.name)===base).flatMap(s=>{
    const levels=naturals(s.name).filter(row=>row.move===move).map(row=>row.level);
    return levels.length?[{species:s.name,level:Math.min(...levels)}]:[];
  });familyMoveCache.set(key,found);return found;
}
function memoryGate(move){
  if(move==="dragonrage")return {level:16,minFloor:5};
  if(move==="sonicboom")return {level:14,minFloor:4};
  if(["fissure","guillotine","horndrill","sheercold"].includes(move))return {level:30,minFloor:8};
  const power=catalog.moves[move]?.power||0;
  return power>=120?{level:28,minFloor:7}:power>=100?{level:20,minFloor:5}:{level:1,minFloor:1};
}
function memoryView(base,move,uses){
  const learnableBy=familyMoveInfo(base,move),gate=memoryGate(move);
  if(!learnableBy.length)return null;
  return {move,name:catalog.moves[move].name,uses:Math.min(5,safeCount(uses)),unlocked:safeCount(uses)>=5,level:Math.max(gate.level,Math.min(...learnableBy.map(x=>x.level))),minFloor:gate.minFloor,learnableBy};
}
function masteryView(species,row={}){
  const clean=cleanMastery(species,row),rank=PYRAMID_MASTERY_THRESHOLDS.runs.filter(n=>clean.runs>=n).length+PYRAMID_MASTERY_THRESHOLDS.bestFloor.filter(n=>clean.bestFloor>=n).length+pyramidContributionRanks(clean).filter(Boolean).length;
  const natures=[...new Set(["Hardy",...(Array.isArray(row?.natures)?row.natures:[])])].filter(x=>NATURE_NAMES.includes(x));
  const abilities=[...new Set([0,...(Array.isArray(row?.abilitySlots)?row.abilitySlots:[])])].filter(slot=>Number.isSafeInteger(slot)&&slot>=0).map(slot=>({slot,name:speciesData(species).abilities[slot]||null,available:!!speciesData(species).abilities[slot]}));
  const memories=Object.entries(row?.memories||{}).map(([move,uses])=>memoryView(species,move,uses)).filter(Boolean);
  return {...clean,...(typeof row.nickname==="string"&&row.nickname?{nickname:row.nickname}:{}),rank,iv:Math.min(31,11+2*rank),natures,abilities,memories};
}
function pyramidRelicJournal(p){
  return PYRAMID_RELICS.filter(relic=>safeCount(p.tower?.pyramid?.relicJournal?.[relic.id])>0).map(relic=>({...relic,discoveries:safeCount(p.tower.pyramid.relicJournal[relic.id])}));
}
function collectionRecords(p){
  const state=pyramidOf(p);
  if(!state.collection||Array.isArray(state.collection))state.collection={};
  for(const species of PYRAMID_COLLECTION_STARTERS)if(!Object.hasOwn(state.collection,species))state.collection[species]=cleanMastery(species);
  for(const [species,row] of Object.entries(state.collection))Object.assign(row,cleanMastery(species,row));
  return state.collection;
}
export function pyramidCollectionView(p){
  const records=p.tower?.pyramid?.collection||{};
  const names=new Set([...PYRAMID_COLLECTION_STARTERS,...Object.keys(records).filter(name=>speciesData(name)?.name===name&&earliestPyramidSpecies(name)===name)]);
  return [...names].map(species=>masteryView(species,records[species])).sort((a,b)=>speciesData(a.species).id.localeCompare(speciesData(b.species).id));
}
// Requirements derive from permanent, server-owned family and relic records.
// Practice earns the same unlock progress as an eligible daily climb.
export function pyramidStarterKitView(p,collection=pyramidCollectionView(p),relics=pyramidRelicJournal(p)){
 const counts={floor:Math.max(0,...collection.map(row=>row.bestFloor||0)),collection:collection.length,mastery5:collection.filter(row=>row.rank>=5).length,mastery8:collection.filter(row=>row.rank>=8).length,relics:relics.length};
 let prior=true;return PYRAMID_STARTER_KITS.map(k=>{
   const requirements=k.requirements.map(q=>({...q,progress:Math.min(q.goal,counts[q.kind]),met:counts[q.kind]>=q.goal}));
   const next=requirements.find(q=>!q.met),unlocked=prior&&!next;prior=unlocked;
   return {...k,requirements,unlocked,requirement:next?.label||"All milestones met",progress:next?.progress??requirements.length,goal:next?.goal??requirements.length};
 });
}
function unlockPyramidSpecies(p,species){
  const base=earliestPyramidSpecies(species),records=collectionRecords(p);
  if(!speciesData(base))throw Error("Unknown Pyramid species.");
  const fresh=!Object.hasOwn(records,base);
  if(fresh)records[base]=cleanMastery(base);
  return {species:base,new:fresh};
}
function runMasteryRow(run,species){
  let row=run.mastery.find(m=>m.species===species);
  if(!row){row=cleanMastery(species);run.mastery.push(row);}
  else Object.assign(row,cleanMastery(species,row));
  return row;
}
function addMasteryCounter(progress,total,key,n){
  progress[key]=Math.min(Number.MAX_SAFE_INTEGER,safeCount(progress[key])+n);
  total[key]=Math.min(Number.MAX_SAFE_INTEGER,safeCount(total[key])+n);
}
function recordMasteryDamage(p,run,b){
  if(run.collectionVersion!==PYRAMID_COLLECTION_VERSION||b.rivalsBreakdown?.hpUnit!=="hp")return;
  const records=collectionRecords(p),countedMemories=new Set();
  for(const mon of b.p1.pokemon){
    const member=run.team.find(m=>m.id===mon.set.rivalsId),species=member?.masterySpecies;
    const row=b.rivalsBreakdown.rows[mon.rivalsBreakdownId];
    if(!species||!Object.hasOwn(records,species)||row?.side!=="p1")continue;
    const progress=runMasteryRow(run,species),total=records[species];
    const damage=row.moves.filter(m=>!m.support&&Number.isSafeInteger(m.damage)&&m.damage>0).reduce((a,m)=>a+m.damage,0);
    addMasteryCounter(progress,total,"damage",damage);
    addMasteryCounter(progress,total,"knockouts",safeCount(row.stats.knockouts));
    addMasteryCounter(progress,total,"supportMoves",row.moves.filter(m=>m.support).reduce((n,m)=>n+safeCount(m.successfulUses),0));
    for(const used of row.moves){
      const move=canon(used.name),key=species+":"+move;
      if(countedMemories.has(key)||!member.acquiredMoves?.includes(move)||!(used.support?safeCount(used.successfulUses)>0:safeCount(used.damage)>0)||!familyMoveInfo(species,move).length)continue;
      countedMemories.add(key);
      total.memories??={};const old=safeCount(total.memories[move]);
      if(old>=5)continue;
      total.memories[move]=old+1;
      if(total.memories[move]===5)(progress.memoriesUnlocked??=[]).push(move);
    }
  }
}
function recordMasteryFloor(p,run,kind,reward){
  if(run.collectionVersion!==PYRAMID_COLLECTION_VERSION)return;
  const records=collectionRecords(p),checkpoint=PYRAMID_CHECKPOINTS.includes(run.cleared);
  for(const species of new Set(run.team.map(m=>m.masterySpecies).filter(Boolean))){
    if(!Object.hasOwn(records,species))continue;
    const progress=runMasteryRow(run,species),total=records[species];
    if(checkpoint&&!progress.runs){progress.runs=1;total.runs=Math.min(Number.MAX_SAFE_INTEGER,total.runs+1);}
    progress.bestFloor=Math.max(progress.bestFloor,run.cleared);total.bestFloor=Math.max(total.bestFloor,run.cleared);
    if(kind==="elite")addMasteryCounter(progress,total,"eliteWins",1);
    if(kind==="champion"){
      addMasteryCounter(progress,total,"championWins",1);
      if(!progress.acts.includes(run.act))progress.acts.push(run.act);
      if(!total.acts.includes(run.act))total.acts.push(run.act);
      if(run.floor===PYRAMID_FLOORS)addMasteryCounter(progress,total,"fullClears",1);
    }
  }
  if(!checkpoint)return;
  for(const m of run.team){
    const species=m.masterySpecies,total=records[species];if(!total)continue;
    const progress=runMasteryRow(run,species);
    total.natures??=["Hardy"];total.abilitySlots??=[0];
    if(m.mintedNature===m.nature&&NATURE_NAMES.includes(m.nature)&&!total.natures.includes(m.nature)){
      total.natures.push(m.nature);(progress.naturesUnlocked??=[]).push(m.nature);
      (reward.masteryUnlocks??=[]).push({species,kind:"nature",value:m.nature,label:m.nature});
    }
    if(m.pilledAbilitySlot===m.abilitySlot&&dataOf(m).abilities[m.abilitySlot]===m.ability&&!total.abilitySlots.includes(m.abilitySlot)){
      total.abilitySlots.push(m.abilitySlot);(progress.abilitiesUnlocked??=[]).push(m.abilitySlot);
      (reward.masteryUnlocks??=[]).push({species,kind:"ability",value:m.abilitySlot,label:m.ability});
    }
  }
}
function memoryOffers(run,reward){
  if(!run.collectionVersion)return;
  reward.memoryOffers=run.team.filter(m=>m.hp>0&&m.memoryMove&&!m.memoryLearned&&!m.moves.some(x=>x.id===m.memoryMove)).flatMap(m=>{
    const rows=naturals(m.species).filter(row=>row.move===m.memoryMove);
    const gate=memoryGate(m.memoryMove),level=rows.length?Math.max(gate.level,Math.min(...rows.map(x=>x.level))):Infinity;
    return m.level>=level&&run.floor>=gate.minFloor?[{id:m.id,move:m.memoryMove,level,minFloor:gate.minFloor}]:[];
  });
}
// One authoritative entry transform for the picker and server. Form retention
// follows the existing run rules: same non-battle-only species retain form;
// a devolved species (or battle-only form) starts in its base form.
function pyramidSourceForm(source,species){
  return hasForms(species)?formOf(species,source?.species===species&&!BATTLE_ONLY[species]?source.form:0):undefined;
}
export function pyramidEntryPreview(source){
  if(!source?.species)return null;
  const species=earliestPyramidSpecies(source.species),form=pyramidSourceForm(source,species);
  return {species, ...(form!==undefined?{form}:{}), gender:source.gender,shiny:!!source.shiny,level:5,sourceId:source.id,name:source.nickname||species};
}
const legendaryNames=new Set("Articuno,Zapdos,Moltres,Mewtwo,Mew,Raikou,Entei,Suicune,Lugia,Ho-Oh,Celebi,Regirock,Regice,Registeel,Latias,Latios,Kyogre,Groudon,Rayquaza,Jirachi,Deoxys,Uxie,Mesprit,Azelf,Dialga,Palkia,Heatran,Regigigas,Giratina,Cresselia,Phione,Manaphy,Darkrai,Shaymin,Arceus".split(","));
export const pyramidLegendaryStarter = source => legendaryNames.has(source?.species);
export const PYRAMID_RANKED_LEGENDARY_LIMIT = 1;
export const pyramidRankedStarterProblem = team => team.filter(pyramidLegendaryStarter).length>PYRAMID_RANKED_LEGENDARY_LIMIT ? "Choose at most one legendary or mythical Pokémon for the Daily Challenge." : null;
const speciesList=Object.values(catalog.pokemon);
function makeMon(source,species,level,id,rand,initial=false) {
  // Individual identity, IVs, nature and ability slot can carry to the rental
  // copy, but trained EVs, learned moves, status, item, PP Ups do not.
  const traits=randomTraits(species,rand), sourceSlot=source?.abilitySlot??traits.abilitySlot;
  const data=speciesData(species);
  const form=pyramidSourceForm(source,species);
  const ability=speciesData(species,form).abilities[sourceSlot]||data.abilities[0];
  const sourceNature=NATURE_NAMES.includes(source?.nature)?source.nature:traits.nature;
  const m={id,species,name:source?.nickname||species,level,xp:0,earnedXP:0,gender:source?.gender&&((source.gender==="N")===(traits.gender==="N"))?source.gender:traits.gender,
    ivs:Object.fromEntries(STAT_KEYS.map(k=>[k,Math.max(0,Math.min(31,source?.ivs?.[k]??traits.ivs[k]))])),
    nature:sourceNature,ability,abilitySlot:Math.max(0,speciesData(species,form).abilities.indexOf(ability)),
    shiny:!!source?.shiny, ...(form!==undefined?{form}:{}), ...(species==="Wurmple"?{personality:source?.personality??traits.personality}:{}),
    moves:naturalMoves(species,level).map(moveRow),item:null,status:"",sleepTime:0};
  // At Lv5 all 493 species in this catalog have at least one legal move.
  // A Magikarp may only know Splash: Struggle after exhausting PP is native.
  if(!m.moves.length)throw Error("This species has no legal low-level moves.");
  m.learned=m.moves.map(move=>move.id);
  m.hp=m.maxhp=maxhp(m);
  refreshTraitView(m);
  return m;
}
const branchDefs={
  wild:{label:"Wild chamber",description:"One wild Pokémon · chance to recruit after victory"},
  trainer:{label:"Trainer chamber",description:"A trainer's squad · steady XP and supplies"},
  elite:{label:"Elite chamber",description:"A stronger squad · bonus XP and held-item loot"},
  supply:{label:"Supply Shop",description:"Spend run-only Pokédollars on supplies · skip a combat"},
  event:{label:"Ancient shrine",description:"A mysterious boon or trade-off · skip a combat"},
  recovery:{label:"Recovery room",description:"Recover HP and status · limited PP restored"},
  guardian:{label:"Floor Guardian",description:"Defeat the Guardian to clear this floor"},
  champion:{label:"Act Champion",description:"Defeat the three-Pokémon Champion to complete this Act"},
};
// A committed branch needs its own stream: two lanes on the same floor
// previously shared the exact foe, draft, shop and catch randomness. Hash
// the stable public node identity (never player/UUID) into each private
// room stream. Legacy/active saves retain their original entropy domain.
export const PYRAMID_RANDOM_VERSION=2;
function roomNodeSalt(run,node=run.selected){
  if(run.randomVersion!==PYRAMID_RANDOM_VERSION||!node?.id)return 0;
  let hash=0x811c9dc5;
  for(const ch of `${node.id}|${node.kind}`)hash=Math.imul(hash^ch.charCodeAt(0),0x01000193);
  // Avalanche the FNV input before XOR with the existing room salts.
  hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
  hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);
  return (hash^(hash>>>16))>>>0;
}
const floorRandom=(p,run,salt=0,node)=>rng((p.pyramidPrivate.seed^Math.imul(run.floor,0x6d2b79f5)^Math.imul(run.room,0x6c8e9cf5)^roomNodeSalt(run,node)^salt)>>>0);
export function pyramidBattleSeed(p,run){
  return (p.pyramidPrivate.seed^Math.imul(run.floor,0x6d2b79f5)^Math.imul(run.room,0x9e3779b9)^roomNodeSalt(run))>>>0;
}
// Slay-the-Spire-style Act graph: lane positions are only presentation;
// edges enforce the actual server-authoritative legal next-node choices.
// Same private run seed + Act gives the same map forever, even after reload.
const draftBranchDefs={...branchDefs,
  wild:{...branchDefs.wild,description:"Wild battle · choose a reward; recruit if eligible"},
  trainer:{...branchDefs.trainer,description:"Trainer battle · choose one of three rewards"},
  elite:{...branchDefs.elite,description:"Harder battle · relic choice and reward"},
  champion:{...branchDefs.champion,description:"Defeat the Champion · choose a reward and earn the Act mark"},
};
function makeActMap(p,run){
  const act=run.act,offset=(act-1)*10,rand=rng((p.pyramidPrivate.seed^Math.imul(act,0xb7683ee9)^0x26fc0794)>>>0);
  const rooms=[];
  const specialRows=Array.from({length:7},(_,i)=>i+2);
  for(let i=specialRows.length-1;i>0;i--){const j=rand(i+1);[specialRows[i],specialRows[j]]=[specialRows[j],specialRows[i]];}
  const shopRow=specialRows[0],restRow=specialRows[1],combatRows=new Set([1,specialRows[2],specialRows[3]]);
  const ordinary=["wild","wild","trainer","trainer","trainer","elite","event","event","supply","recovery"];
  for(let depth=1;depth<=10;depth++){
    const columns=depth===10?[1]:rand(3)===0?[0,2]:[0,1,2];
    const row=columns.map(column=>{
      const choices=combatRows.has(depth)?["wild","trainer","trainer","elite"]:ordinary;
      let kind=depth===10?"champion":choices[rand(choices.length)];
      if(depth===1&&kind==="elite")kind="trainer";
      return {id:`${offset+depth}-1-lane-${column}`,kind,...draftBranchDefs[kind],floor:offset+depth,room:1,column,nextIds:[],...(kind==="champion"?{label:championName(offset+depth)}:{})};
    });
    if(depth===shopRow||depth===restRow){
      const i=rand(row.length),kind=depth===shopRow?"supply":"recovery";
      row[i]={...row[i],kind,...draftBranchDefs[kind]};
      // Preserve at least one combat option on these economy/recovery levels.
      if(!row.some(n=>["wild","trainer","elite"].includes(n.kind))){const j=(i+1)%row.length;row[j]={...row[j],kind:"trainer",...draftBranchDefs.trainer};}
    }
    rooms.push(row);
  }
  // Equal-distance paths should not always prefer the left lane. Use a
  // separate seeded tie-break stream so category/stock/reward rates remain
  // unchanged, and keep old active runs on their original ordering.
  const nearestNodes=(nodes,column,row,salt)=>{
    const ordered=nodes.slice();
    if(run.randomVersion===PYRAMID_RANDOM_VERSION){
      const tie=rng((p.pyramidPrivate.seed^Math.imul(act,0xe28f7321)^Math.imul(row+1,0x9e3779b9)^Math.imul(column+1,0x85ebca6b)^salt)>>>0);
      for(let i=ordered.length-1;i>0;i--){const j=tie(i+1);[ordered[i],ordered[j]]=[ordered[j],ordered[i]];}
    }
    return ordered.sort((a,b)=>Math.abs(a.column-column)-Math.abs(b.column-column));
  };
  for(let i=0;i<rooms.length-1;i++){
    const from=rooms[i],to=rooms[i+1];
    for(const node of from){
      const nearest=nearestNodes(to,node.column,i,0x6ea43d21);
      // At least one real forward edge, usually two. Avoid guaranteeing the
      // same option mix everywhere; a route can force combat or a detour.
      node.nextIds.push(nearest[0].id);
      if(nearest.length>1&&rand(3)!==0)node.nextIds.push(nearest[1].id);
      if(i+2===shopRow||i+2===restRow){
        const safe=to.find(n=>n.kind===(i+2===shopRow?"supply":"recovery"));
        if(safe&&!node.nextIds.includes(safe.id))node.nextIds.push(safe.id);
      }
    }
    // Every visible node is reachable from somebody in the preceding row.
    for(const node of to)if(!from.some(n=>n.nextIds.includes(node.id))){
      const nearest=nearestNodes(from,node.column,i,0xa681f3b7)[0];
      nearest.nextIds.push(node.id);
    }
  }
  return {act,nodes:rooms.flat(),visited:[],current:[]};
}
function connectedRoute(p,run){
  if(run.map?.act!==run.act)run.map=makeActMap(p,run);
  const last=run.map.nodes.find(n=>n.id===run.map.visited.at(-1));
  const current=last?last.nextIds:run.map.nodes.filter(n=>n.floor===run.floor).map(n=>n.id);
  run.map.current=current.filter(id=>run.map.nodes.some(n=>n.id===id&&n.floor===run.floor));
  return run.map.nodes.filter(n=>run.map.current.includes(n.id));
}
function commitMapNode(run,node){
  if(!run.rewardDraft)return;
  if(!run.map?.current?.includes(node.id)||run.map.visited.includes(node.id))throw Error("Choose a connected, unvisited node.");
  run.map.visited.push(node.id);run.map.current=[];
}
function route(p,run) {
  if(run.rewardDraft)return connectedRoute(p,run);
  // Offer a shop path at three predictable depths so even an unlucky route
  // has somewhere to spend its run money. It is still optional.
  const rand=floorRandom(p,run,0x82e034a1);
  const kinds=run.room===3?[pyramidActFloor(run.floor)===10?"champion":"guardian"]:run.room===1
    ?["wild","trainer","elite"]
    :[["wild","trainer"][rand(2)],"elite",[2,5,8].includes(pyramidActFloor(run.floor))?"supply":["supply","event","recovery"][rand(3)]];
  return kinds.map(kind=>({id:`${run.floor}-${run.room}-${kind}`,kind,...branchDefs[kind],...(kind==="champion"?{label:championName(run.floor)}:{})}));
}
function record(run,message){run.history.push({floor:run.floor,room:run.room,text:message});}
function syncAct(run){run.act=pyramidAct(run.floor);run.actFloor=pyramidActFloor(run.floor);}
function refreshRoute(p,run) { syncAct(run);run.phase="route";run.reward=null;run.selected=null;run.nodes=route(p,run);run.boonOffers=[]; }
function beginAct(p,run){
  syncAct(run);
  // Deal a private seeded permutation once across all three Acts: neither
  // chosen nor unchosen offers can repeat, and reloading cannot reroll them.
  const deck=PYRAMID_BOONS.map(boon=>({...boon})),rand=rng((p.pyramidPrivate.seed^0x7fa5c0de)>>>0);
  for(let i=deck.length-1;i>0;i--){const j=rand(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
  run.phase="boon";run.nodes=[];run.reward=null;run.selected=null;
  run.boonOffers=deck.slice((run.act-1)*3,run.act*3);
  if(run.rewardDraft)run.map=makeActMap(p,run);
}
function selectBoon(p,run,body){
  if(run.phase!=="boon"||run.boons.some(boon=>boon.act===run.act))throw Error("You already chose a Boon for this Act.");
  const offer=run.boonOffers.find(boon=>boon.id===body.boonId);
  if(!offer||hasBoon(run,offer.id))throw Error("Choose one of the three offered Boons.");
  run.boons.push({...offer,act:run.act});record(run,`Act ${ACT_ROMAN[run.act-1]} Boon: ${offer.label}.`);
  refreshRoute(p,run);
}

function change(run){run.revision++;return run;}
const hasOtherRun=p=>p.tower?.run||FACILITIES.slice(1).some(f=>p.tower?.[f]?.run)||p.tournament?.run||p.gymRun?.active||p.leagueRun?.active||p.encounter;
export function startPyramid(p,body,seed,now=Date.now()) {
  if(!pyramidUnlocked(p))throw Error("Become Sinnoh Champion first.");
  if(hasOtherRun(p)||p.tower?.pyramid?.run)throw Error("Finish your current run or encounter first.");
  if(body?.rewardDraft!==undefined&&body.rewardDraft!==PYRAMID_REWARD_DRAFT_VERSION)throw Error("Update the app to use this Pyramid reward mode.");
  const isCollection=body?.collectionSpecies!==undefined;
  let owned,builds={},starterChoices={},selectedKit=PYRAMID_STARTER_KITS[0];
  if(body?.starterKit!==undefined||body?.starterKitTier!==undefined)throw Error("Starter kit upgrades are automatic.");
  if(isCollection){
    const names=body.collectionSpecies,collection=pyramidCollectionView(p);
    if(body.rewardDraft!==PYRAMID_REWARD_DRAFT_VERSION||body.ids!==undefined||body.builds!==undefined)throw Error("Choose starters from the Pyramid collection only.");
    if(!Array.isArray(names)||names.length!==3||new Set(names).size!==3)throw Error("Choose three different Pyramid species.");
    owned=names.map(name=>collection.find(m=>m.species===name));
    if(owned.some(m=>!m))throw Error("Choose only unlocked Pyramid species.");
    selectedKit=pyramidStarterKitView(p,collection).filter(k=>k.unlocked).at(-1)||selectedKit;
    if(body.starterChoices!==undefined){
      if(!body.starterChoices||typeof body.starterChoices!=="object"||Array.isArray(body.starterChoices))throw Error("Invalid starter choices.");
      for(const [species,choice] of Object.entries(body.starterChoices)){
        const row=owned.find(m=>m.species===species);
        if(!row||!choice||typeof choice!=="object"||Array.isArray(choice)||Object.keys(choice).some(k=>!["nature","abilitySlot","memoryMove"].includes(k)))throw Error("Choose starter customizations only for your selected species.");
        const nature=choice.nature??"Hardy",abilitySlot=choice.abilitySlot??0,memoryMove=choice.memoryMove??null;
        if(!row.natures.includes(nature)||!row.abilities.some(a=>a.slot===abilitySlot&&a.available)||memoryMove!==null&&!row.memories.some(m=>m.move===memoryMove&&m.unlocked))throw Error("Choose only unlocked, legal starter mastery options.");
        starterChoices[species]={nature,abilitySlot,memoryMove};
      }
    }
  }else{
    // Internal compatibility for legacy saved-run fixtures; the authenticated
    // start endpoint accepts only the separate collection protocol.
    const ids=body?.ids;
    if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3)throw Error("Choose 3 different owned Pokémon.");
    owned=ids.map(id=>p.party.find(c=>c.id===id));
    if(owned.some(c=>!c))throw Error("Choose Pokémon from your collection.");
    if(ids.some(id=>!available(p,id)))throw Error("A chosen Pokémon is away on an expedition, at Day Care or Training Camp.");
    builds=pickBuilds(p,ids,body.builds);
  }
  const daily=body.rewardDraft===PYRAMID_REWARD_DRAFT_VERSION;
  // An upgraded account cannot bypass one daily paid attempt by using an
  // older app to start legacy runs. Existing legacy runs remain resumable.
  if(!daily&&p.tower?.pyramid?.dailyEntry)throw Error("Update the app to start another Battle Pyramid run.");
  const entry=pyramidDailyEntry(p,now);
  const starterProblem=daily&&entry.eligible&&pyramidRankedStarterProblem(owned);
  if(starterProblem)throw Error(starterProblem);
  const free=daily?!!p.simulated||!entry.eligible:pyramidFreeToday(p,now);
  if(!free&&!(p.tickets>=1))throw Error(daily?"You need 1 expedition ticket for today’s first Pyramid climb.":"You need 1 expedition ticket for another run today.");
  const id=`pyr-${now}-${crypto.randomUUID()}`;
  const rand=rng(seed);
  const team=owned.map((c,i)=>{
    if(isCollection){
      const choice=starterChoices[c.species]||{},source={species:c.species,nickname:c.nickname,nature:choice.nature||"Hardy",abilitySlot:choice.abilitySlot??0,ivs:Object.fromEntries(STAT_KEYS.map(k=>[k,c.iv]))};
      return {...makeMon(source,c.species,5,`${id}-${i}`,rand,true),masterySpecies:c.species,...(c.nickname?{nickname:c.nickname}:{}),acquiredMoves:[],...(choice.memoryMove?{memoryMove:choice.memoryMove}:{})};
    }
    const source=applyBuild(p,c,builds[c.id]),preview=pyramidEntryPreview(source);
    const choice=builds[c.id],buildId=typeof choice==="object"?choice.buildId:choice;
    const build=buildId?p.builds?.find(b=>b.id===buildId&&b.pokemonId===c.id):null;
    return {...makeMon(source,preview.species,preview.level,`${id}-${i}`,rand,true),sourceId:c.id,...(build?{sourceBuildId:build.id,sourceBuildName:build.name}:{})};
  });
  if(new Set(team.map(m=>m.species)).size!==3)throw Error("Choose three different evolutionary families.");
  const run={id,revision:1,startedAt:now,...(isCollection?{collectionVersion:PYRAMID_COLLECTION_VERSION,randomVersion:PYRAMID_RANDOM_VERSION,eliteVersion:1,eliteLeaders:[],progressionVersion:PYRAMID_PROGRESSION_VERSION,mastery:[],starterKit:selectedKit.id}:{}),...(daily?{rewardDraft:PYRAMID_REWARD_DRAFT_VERSION,entryDay:entry.day,rewardEligible:entry.eligible}:{}),floor:1,act:1,actFloor:1,room:1,cleared:0,clearedAct:0,champions:[],boons:[],boonOffers:[],boonUses:{},relics:[],phase:"boon",team,nodes:[],reward:null,
    supplies:{...(isCollection?selectedKit.supplies:PYRAMID_START_SUPPLIES)},money:0,moneyEarned:0,moneySpent:0,bankedBP:0,unbankedBP:0,cappedBP:0,history:[]};
  const state=pyramidOf(p);
  if(isCollection)collectionRecords(p);
  p.pyramidPrivate={seed:seed>>>0,floorLedger:{floor:1,complete:true,rooms:[]}};
  beginAct(p,run);
  if(daily){if(!free)p.tickets--;state.dailyEntry={day:entry.day};}
  else if(!p.simulated){if(free)state.free={day:gameDay(now)};else p.tickets--;}
  state.run=run;
  if(isCollection)state.lastStarterTeam={species:owned.map(c=>c.species),choices:structuredClone(starterChoices)};
  return run;
}
export function requirePyramidRun(p,id,revision) {
  const run=p.tower?.pyramid?.run;
  if(!run||run.id!==id)throw Error("That Pyramid run is no longer active.");
  if(run.revision!==revision)throw Error("The Pyramid has already changed. Refresh and try again.");
  return run;
}
// Generated rosters follow the room's deterministic seed and are only revealed
// when the node commits. Wild candidates are ordinary species with a catch rate.
const totalStats=s=>Object.values(s.baseStats).reduce((sum,x)=>sum+x,0);
const opponentPool=(floor,connected=false)=>speciesList.filter(s=>!legendaryNames.has(s.name)&&s.name!=="Shedinja"&&s.name!=="Ditto"&&s.name!=="Smeargle"&&
  totalStats(s)>=Math.min(450,180+Math.max(0,floor-2)*20)&&totalStats(s)<=Math.min(600,310+floor*28)&&
  // Early daily-route teams start at Lv5, often with only Normal attacks.
  // Keep encounters at natural base stage until players can develop moves;
  // the first two floors avoid common hard immunities/resistances.
  (!connected||floor>4||!parents.has(s.name))&&(!connected||floor>2||!s.types.some(t=>["Ghost","Steel","Rock"].includes(t))));
// Regional specialists use the existing official in-game trainer portraits,
 // but their Pyramid identities never carry story gym IDs or badge rewards.
const eliteTypes={
  kanto:["Rock","Water","Electric","Grass","Poison","Psychic","Fire","Ground"],
  johto:["Flying","Bug","Normal","Ghost","Fighting","Steel","Ice","Dragon"],
  hoenn:["Rock","Fighting","Electric","Fire","Normal","Flying","Psychic","Water"],
  sinnoh:["Rock","Grass","Ghost","Fighting","Water","Steel","Ice","Electric"]
};
const eliteLeaders=Object.entries(eliteTypes).flatMap(([region,types])=>gymLeadersOf(region).map((gym,i)=>({id:gym.id,name:gym.name,pic:gym.pic,region,specialty:types[i]})));
function chooseElite(p,run,node,pool,count){
  const available=eliteLeaders.filter(g=>pool.filter(s=>s.types.includes(g.specialty)).length>=count);
  const unused=available.filter(g=>!run.eliteLeaders?.includes(g.id));
  const candidates=unused.length?unused:available;
  if(!candidates.length)return null;
  return candidates[floorRandom(p,run,0x1e880120,node)(candidates.length)];
}

// Minimum feasible stage, computed along the family tree.  Non-level
// evolutions follow Pyramid's existing friendship and token thresholds;
// move-known evolutions use the parent's actual learn level where available.
const stageMinimums=new Map();
function stageMinimum(name,seen=new Set()){
  if(stageMinimums.has(name))return stageMinimums.get(name);
  if(seen.has(name))return 5;
  const parent=parents.get(name);
  if(!parent)return 5;
  const e=(speciesData(parent)?.evolutions||[]).find(x=>x.target===name);
  const requirement=e?.method.startsWith("level")?Number(e.parameter)||5:
    e?.method.startsWith("friendship")?10:e?.method==="know_move"?
    (naturals(parent).find(x=>x.move===e.parameter)?.level||16):16;
  const level=Math.max(requirement,stageMinimum(parent,new Set([...seen,name])));
  stageMinimums.set(name,level);return level;
}
const slowOpponentPool=(run,kind,level)=>{
  const floor=run.floor,act=pyramidAct(floor),boss=kind==="champion";
  const min=boss?[285,355,440][act-1]:Math.min(425,180+Math.max(0,floor-2)*8);
  const max=boss?[410,515,600][act-1]:Math.min(600,300+floor*10);
  return speciesList.filter(s=>!legendaryNames.has(s.name)&&!["Shedinja","Ditto","Smeargle"].includes(s.name)&&
    totalStats(s)>=min&&totalStats(s)<=max&&stageMinimum(s.name)<=level&&
    (floor>4||!parents.has(s.name))&&(floor>2||!s.types.some(t=>["Ghost","Steel","Rock"].includes(t))));
};

function foeTeam(p,run,kind,node) {
  const rand=floorRandom(p,run,0x2232b21f,node);
  const average=Math.round(run.team.reduce((sum,m)=>sum+m.level,0)/3);
  const act=pyramidAct(run.floor);
  const modern=slowProgression(run);
  const level=modern
    ?kind==="champion"?Math.min(runLevelCap(run),Math.max([20,38,60][act-1],average+(act===1?1:2))):
      Math.min(runLevelCap(run),Math.max(5,average+(kind==="elite"?1:-1)))
    :Math.min(PYRAMID_LEVEL_CAP,Math.max(5,average+(kind==="champion"?(run.rewardDraft?[1,3,5][act-1]:3+act):kind==="elite"?1:kind==="guardian"?2:-1)));
  const count=kind==="wild"?1:kind==="champion"?3:kind==="trainer"?(run.floor<5?1:act===3?3:2):kind==="elite"?(act===1?2:3):run.floor>=7?3:run.floor>=3?2:1;
  const pool=(modern?slowOpponentPool(run,kind,level):opponentPool(run.floor,!!run.rewardDraft)).filter(s=>(modern||kind!=="champion"||totalStats(s)>=425+25*act&&(!run.rewardDraft||act===3||totalStats(s)<=[520,560][act-1]))&&naturalMoves(s.name,level).some(id=>catalog.moves[id]?.power>0));
  const elite=kind==="elite"&&run.eliteVersion===1?chooseElite(p,run,node,pool,count):null;
  const themed=elite?pool.filter(s=>s.types.includes(elite.specialty)):pool;
  const chosen=[];
  for(let i=0;i<count;i++){
    const choices=themed.filter(s=>!chosen.some(m=>m.species===s.name));
    // Champions prefer type diversity instead of three of the same lead type.
    const diverse=kind==="champion"?choices.filter(s=>!chosen.some(m=>dataOf(m).types[0]===s.types[0])):[];
    const candidates=diverse.length?diverse:choices;
    const s=candidates[rand(candidates.length)];
    const mon=makeMon(null,s.name,level,`${run.id}-foe-${run.floor}-${run.room}-${i}`,rand);
    if(kind==="champion"){
      const held=(act===1?heldBasic:heldAdvanced).filter(item=>!chosen.some(m=>m.item===item));
      mon.item=held[rand(held.length)];
    }
    chosen.push(mon);
  }
  return {foes:chosen,elite};
}
const heldBasic=["oranberry","sitrusberry","cheriberry","chestoberry","lumberry","blackbelt","charcoal","mysticwater","magnet","miracleseed","sharpbeak","silkscarf","hardstone","nevermeltice"];
const heldAdvanced=["leftovers","shellbell","expertbelt","lifeorb","choicescarf","choiceband","choicespecs","focussash","scopeLens".toLowerCase(),"wiseglasses","muscleband","lightclay"];
const traitSupplyNames={natureMint:"Nature Mint",abilityPill:"Ability Pill"};
export const pyramidFleeChance=(attempts,reduction=0)=>Math.max(5,Math.min(75,15*(Math.max(0,attempts)+1))-reduction)/100;
const fleeChance=(run,attempts)=>pyramidFleeChance(attempts,(hasBoon(run,"calming")?10:0)+(hasRelic(run,"relic-apricornCharm")?5:0)+(hasRelic(run,"relic-smokeTag")?10:0));
function addRelic(p,run,relic,source){
  if(!relicOf(relic.id)||hasRelic(run,relic.id))throw Error("You already have that Pyramid Relic.");
  (run.relics??=[]).push({...relicOf(relic.id),rarity:relic.rarity||"common",source,floor:run.floor});
  const state=pyramidOf(p);state.relicJournal??={};state.relicJournal[relic.id]=Math.min(Number.MAX_SAFE_INTEGER,safeCount(state.relicJournal[relic.id])+1);
  record(run,`Gained Pyramid Relic: ${relic.label}.`);
}
function relicOffers(p,run,kind,reward){
  const pool=unownedRelics(run);
  if(!pool.length)return;
  const rand=floorRandom(p,run,0x118d3779);
  if(!(kind==="champion"&&run.floor<PYRAMID_FLOORS||kind==="elite"&&(run.rewardDraft||run.floor>=2&&rand(5)===0)||kind==="event"&&run.floor>=3&&rand(8)===0))return;
  const offers=[];
  while(offers.length<2&&pool.length){
    // Imported legacy runs preserve their original seeded eight-item draws.
    const index=run.collectionVersion?weightedRelicIndex(rand,pool,pyramidRarityWeights(run.floor,kind)):rand(pool.length);
    const pick=pool.splice(index,1)[0];offers.push({...pick});
  }
  reward.relicOffers=offers;reward.relicSource=kind;
}

function rewardFor(p,run,kind) {
  const rand=floorRandom(p,run,0xc82db003);
  const reward={items:[],moves:[],evolutions:[],catch:null,catchOutcome:null,recruit:null,evolved:[],shop:null,moneyEarned:0,relicOffers:[],relicSource:null};
  if(!run.rewardDraft&&kind!=="supply"&&(["elite","guardian","champion"].includes(kind)||rand(3)===0)){
    const pool=run.floor>=5?heldBasic.concat(heldAdvanced):heldBasic;
    reward.items.push(pool[rand(pool.length)]);
    if(kind==="champion"||kind==="elite"&&run.floor>=5){const extra=heldAdvanced[rand(heldAdvanced.length)];if(!reward.items.includes(extra))reward.items.push(extra);}
  }
  return reward;
}
function supply(run,key,n=1){run.supplies[key]=Math.min(9,(run.supplies[key]||0)+n);}
function traitLoot(p,run,kind){
  // No guaranteed trait drops. Rare discoveries reward an Elite challenge
  // or shrine visit; Supply Shops sell their own very limited stock.
  const rand=floorRandom(p,run,0xd3784bc1);
  if(!((kind==="elite"&&run.floor>=2&&rand(12)===0)||(kind==="event"&&run.floor>=3&&rand(10)===0)))return;
  const key=rand(2)===0?"natureMint":"abilityPill";
  if(!(run.supplies[key]>=9)){supply(run,key);record(run,`Rare find: a run-only ${traitSupplyNames[key]}.`);}
}
// Earned and spent exclusively inside the current run. Never add it to
// p.money (or use an outside currency field in a result/settlement).
export function pyramidBattleMoney(floor,kind){
  const rates={wild:[60,20],trainer:[100,30],elite:[160,40],guardian:[140,35],champion:[220,45]};
  const rate=rates[kind];
  return rate ? rate[0]+Math.max(1,Math.min(PYRAMID_FLOORS,floor))*rate[1] : 0;
}
const SHOP_BASE={
  ball:{label:"Poké Ball",price:60},potion:{label:"Potion",price:80},ether:{label:"Ether",price:110},
  antidote:{label:"Status Cure",price:70},revive:{label:"Revive",price:190},
  evolutionToken:{label:"Evolution shard",price:260},natureMint:{label:"Nature Mint",price:400},
  abilityPill:{label:"Ability Pill",price:450},
};
function openSupplyShop(p,run){
  const rand=floorRandom(p,run,0x5a77b12e),items=[];
  const discount=(hasBoon(run,"merchant")?15:0)+(hasRelic(run,"relic-merchantToken")?10:0);
  const add=(id,stock,relic=null)=>{
    const base=relic?{label:relic.label,price:700}:SHOP_BASE[id];
    const listPrice=Math.ceil(base.price*(100+8*(run.floor-1)+20*(pyramidAct(run.floor)-1))/500)*5;
    const specialized=(!relic&&["ball","potion"].includes(id)&&hasRelic(run,"relic-bargainTicket")?10:0)+(!relic&&id==="revive"&&hasRelic(run,"relic-stockLedger")?15:0);
    const price=Math.ceil(listPrice*(100-Math.min(40,discount+specialized))/100);
    items.push({id,label:base.label,price,stock,...(price!==listPrice?{listPrice}: {}),...(relic?{kind:"relic",description:relic.description,icon:relic.icon,rarity:relic.rarity}:{})});
  };
  add("ball",2+rand(3)+(hasRelic(run,"relic-traderBadge")?1:0));add("potion",2+rand(2));add("ether",1+rand(2));add("antidote",1+rand(2));add("revive",1);
  if(run.floor>=2){
    add("evolutionToken",1);
    if(rand(3)===0)add(rand(2)===0?"natureMint":"abilityPill",1);
  }
  const relicRand=floorRandom(p,run,0xe47251ae),pool=unownedRelics(run);
  if(!run.rewardDraft&&run.floor>=3&&pool.length&&relicRand(6)===0){const relic=pool[relicRand(pool.length)];add(relic.id,1,relic);}
  return {items};
}
function shopPurchase(p,run,body){
  const row=run.reward?.shop?.items.find(item=>item.id===body.item);
  const qty=body.quantity===undefined?1:body.quantity;
  const relic=row?.kind==="relic"?relicOf(row.id):null;
  if(!row||(!relic&&!Object.hasOwn(SHOP_BASE,row.id)))throw Error("That item is not in this Supply Shop.");
  if(!Number.isSafeInteger(qty)||qty<1||qty>row.stock)throw Error("Choose a quantity available in this shop.");
  if(relic){if(qty!==1||hasRelic(run,relic.id))throw Error("You can carry only one of each Pyramid Relic.");}
  else if((run.supplies[row.id]||0)+qty>9)throw Error("Your run bag can hold at most 9 of each supply.");
  const total=row.price*qty;
  if(!Number.isSafeInteger(total)||total<=0||(run.money||0)<total)throw Error("Not enough run Pokédollars.");
  run.money-=total;run.moneySpent=(run.moneySpent||0)+total;row.stock-=qty;
  if(relic)addRelic(p,run,{...relic,rarity:row.rarity||"common"},"shop");
  else supply(run,row.id,qty);
  record(run,`Bought ${qty} × ${row.label} for ₽${total}.`);
  evolveOffers(run,run.reward);
}

function growth(run,kind,reward) {
  // New climbs have a slower depth curve. A small catch-up bonus makes
  // strategically chosen recovery/shop rooms viable without awarding XP for
  // noncombat or letting a single draft skip an Act's level ceiling.
  const step=(slowProgression(run)?(kind==="wild"?2:3):run.rewardDraft?(kind==="elite"||kind==="champion"?6:kind==="trainer"?5:4):(kind==="elite"||kind==="champion"?3:kind==="guardian"||kind==="trainer"?2:1))+(isBoss(kind)&&hasBoon(run,"scholar")?1:0)+(kind==="elite"&&hasRelic(run,"relic-oakJournal")?1:0);
  const cap=runLevelCap(run);
  const scholar=kind==="trainer"&&hasRelic(run,"relic-fieldScholar")?run.team.filter(m=>m.hp>0).sort((a,b)=>a.level-b.level)[0]:null;
  for(const m of run.team){
    if(m.hp<=0)continue;
    const old=m.level,catchUp=slowProgression(run)?Math.min(2,Math.max(0,cap-old-step-2)):0;
    const newLevel=Math.max(old,Math.min(cap,old+step+catchUp+(m===scholar?1:0)));
    if(newLevel===old)continue;
    const gain=totalExperience(m.species,newLevel)-totalExperience(m.species,old);
    m.earnedXP+=gain;
    m.level=newLevel;
    const next=maxhp(m);
    m.hp=Math.min(next,m.hp+Math.max(0,next-m.maxhp));m.maxhp=next;refreshTraitView(m);
    for(const {move,level} of naturals(m.species))if(level>old&&level<=newLevel&&!m.learned.includes(move)&&catalog.moves[move]){
      m.learned.push(move);
      if(!run.rewardDraft)reward.moves.push({id:m.id,move});
    }
    record(run,`${m.name} grew to Lv. ${m.level} (+${gain} XP).`);
  }
}
const supplyRarity=Object.freeze({revive:"uncommon",evolutionToken:"uncommon",natureMint:"rare",abilityPill:"rare",greatBall:"uncommon",superpotion:"uncommon",ultraBall:"rare",hyperpotion:"rare",maxpotion:"rare",maxether:"rare",maxrevive:"rare"});
const rareHeld=new Set(["leftovers","lifeorb","choicescarf","choiceband","choicespecs","focussash"]);
const uncommonHeld=new Set(["sitrusberry","lumberry","shellbell","expertbelt","scopelens","wiseglasses","muscleband","lightclay"]);
const rareMoves=new Set(["dragonrage","sonicboom","fissure","guillotine","horndrill","sheercold","swordsdance","dragondance","nastyplot","calmmind","bellydrum","recover","roost","slackoff","softboiled","milkdrink","rest","synthesis","moonlight","morningsun","substitute","spore"]);
const uncommonMoves=new Set(["agility","rockpolish","bulkup","curse","amnesia","barrier","irondefense","willowisp","thunderwave","toxic","hypnosis","sleeppowder","leechseed","protect","detect","lightscreen","reflect","trickroom","encore","taunt","stealthrock","spikes","toxicspikes","seismictoss","nightshade","counter","mirrorcoat"]);
function draftRarity(offer){
  if(offer.kind==="supply")return supplyRarity[offer.item]||"common";
  if(offer.kind==="held")return rareHeld.has(offer.item)?"rare":uncommonHeld.has(offer.item)?"uncommon":"common";
  if(offer.kind==="growth"){
    const levels=Math.max(0,...offer.targets.map(x=>x.levels));
    return levels>=3?"rare":levels>=2?"uncommon":"common";
  }
  if(offer.kind==="move"){
    const power=catalog.moves[offer.move]?.power||0;
    return rareMoves.has(offer.move)||power>=90?"rare":uncommonMoves.has(offer.move)||power>=60?"uncommon":"common";
  }
  if(offer.kind==="heal")return offer.percent>=50?"uncommon":"common";
  if(offer.kind==="pp")return offer.quantity>=3?"uncommon":"common";
  if(offer.kind==="money")return offer.quantity>=190?"uncommon":"common";
  return "common";
}
function weightedDraftChoice(rand,pools,weights){
  const tier=weightedTier(rand,weights,pools.flatMap(pool=>pool.map(draftRarity)));
  const eligible=pools.map((pool,index)=>({index,candidates:pool.filter(offer=>draftRarity(offer)===tier)})).filter(x=>x.candidates.length);
  const selected=eligible[rand(eligible.length)];
  pools.splice(selected.index,1);
  return selected.candidates[rand(selected.candidates.length)];
}
// Draft pools use one private deterministic shuffle per victory. Each offer
// is an attainable, distinct category; choices are persisted before shown.
function draftOffers(p,run,kind){
  const rand=floorRandom(p,run,0x56cd882f),major=kind==="elite"||kind==="champion",pools=[];
  const offerSupply=(item,quantity)=>{
    quantity=Math.min(quantity,9-(run.supplies[item]||0));
    if(quantity<=0)return null;
    const label=SHOP_BASE[item].label;
    return {kind:"supply",item,quantity,label:`+${quantity} ${label}${quantity>1?"s":""}`,description:"Add this supply to your run-only Bag."};
  };
  const ordinary=[offerSupply("ball",major?3:2),offerSupply("potion",major?2:1),offerSupply("ether",major?2:1),offerSupply("antidote",1),offerSupply("revive",1)];
  if(run.floor>=3)ordinary.push(offerSupply("evolutionToken",1));
  if(major&&run.floor>=3&&rand(12)===0)ordinary.push(offerSupply(rand(2)===0?"natureMint":"abilityPill",1));
  const supplies=ordinary.filter(Boolean);if(supplies.length)pools.push(supplies);
  const held=(run.floor>=5||major?heldBasic.concat(heldAdvanced):heldBasic).map(item=>{
    const targets=run.team.filter(m=>m.item!==item).map(m=>m.id);
    return targets.length?{kind:"held",item,targets,label:ITEMS[item]?.name||item,description:"Equip one run Pokémon, replacing its current held item."}:null;
  }).filter(Boolean);if(held.length)pools.push(held);
  const levels=major?3:2,cap=runLevelCap(run);
  const targets=run.team.filter(m=>m.hp>0&&m.level<cap).map(m=>{
    const levelAfter=Math.min(cap,m.level+levels);
    return {id:m.id,levels:levelAfter-m.level,levelAfter,xp:totalExperience(m.species,levelAfter)-totalExperience(m.species,m.level)};
  });
  const trainingPool=targets.length?[{kind:"growth",levels,targets,label:`Training · up to +${levels} Lv.`,description:"Choose one living Pokémon for bonus run XP, up to this floor's level cap."}]:[];if(trainingPool.length)pools.push(trainingPool);
  const moves=run.team.flatMap(m=>[...new Set(naturals(m.species).filter(row=>row.level<=m.level).map(row=>row.move))].filter(move=>catalog.moves[move]&&!m.moves.some(x=>x.id===move)&&!run.reward?.memoryOffers?.some(o=>o.id===m.id&&o.move===move)).map(move=>({kind:"move",targetId:m.id,move,label:catalog.moves[move].name,description:`${m.name} can learn this legal move.`})));
  if(moves.length)pools.push(moves);
  const wounded=run.team.filter(m=>m.hp>0&&m.hp<m.maxhp).map(m=>m.id);
  if(wounded.length)pools.push([{kind:"heal",percent:major?50:35,targets:wounded,label:"Field recovery",description:`Restore ${major?50:35}% max HP to one injured Pokémon.`}]);
  const depleted=run.team.filter(m=>m.hp>0&&m.moves.some(x=>x.pp<x.maxpp)).map(m=>m.id);
  if(depleted.length)pools.push([{kind:"pp",quantity:major?3:2,targets:depleted,label:"Move reserve",description:`Restore ${major?3:2} PP to each known move on one Pokémon.`}]);
  const quantity=major?180+run.floor*12:80+run.floor*8;
  pools.push([{kind:"money",quantity,label:`₽${quantity} bonus`,description:"Add bonus Pokédollars to your run-only wallet."}]);
  const offers=[];
  // Never teach a move automatically. If the living team has no varied
  // damaging option yet, reserve one early draft slot for a legal move it
  // can actually learn at its current level (if such a move exists).
  const variedAttack=id=>catalog.moves[id]?.power>0&&!["Normal","Fighting"].includes(catalog.moves[id].type);
  if(run.floor<=4&&!run.team.some(m=>m.hp>0&&m.moves.some(x=>variedAttack(x.id)))){
    const early=moves.filter(o=>variedAttack(o.move)&&run.team.some(m=>m.id===o.targetId&&m.hp>0));
    if(early.length){
      offers.push(early[rand(early.length)]);
      const i=pools.indexOf(moves);if(i>=0)pools.splice(i,1);
    }
  }
  const reserve=pool=>{
    const i=pools.indexOf(pool);
    if(i>=0&&offers.length<3){offers.push(pool[rand(pool.length)]);pools.splice(i,1);}
  };
  if(hasRelic(run,"relic-studyLens"))reserve(trainingPool);
  if(hasRelic(run,"relic-moveArchive"))reserve(moves);
  const weights=pyramidRarityWeights(run.floor,kind);
  while(offers.length<3&&pools.length){
    if(run.collectionVersion)offers.push(weightedDraftChoice(rand,pools,weights));
    else{const choices=pools.splice(rand(pools.length),1)[0];offers.push(choices[rand(choices.length)]);}
  }
  // Held and money are always viable. In the unlikely case that every supply
  // is capped and every move/HP/PP/level is full, add a second distinct held
  // item rather than make a dead option or mutate existing items.
  while(offers.length<3){
    const alternatives=held.filter(x=>!offers.some(o=>o.item===x.item));
    if(run.collectionVersion)offers.push(weightedDraftChoice(rand,[alternatives],weights));
    else offers.push(alternatives[rand(alternatives.length)]);
  }
  return offers.map((offer,i)=>({...offer,rarity:draftRarity(offer),id:`${run.floor}-${run.room}-draft-${i+1}`}));
}
function resolveDraft(p,run,reward,body){
  if(!run.rewardDraft||!reward.draftOffers?.length||reward.draftClaimed||reward.draftSkipped)throw Error("There is no pending reward choice.");
  if(body.action==="draft"){
    const offer=reward.draftOffers.find(x=>x.id===body.offerId);
    if(!offer)throw Error("Choose one of the offered rewards.");
    let target,receipt={...offer,rarity:offer.rarity||"common"};
    if(["held","growth","heal","pp","move"].includes(offer.kind)){
      target=member(run,body.targetId||offer.targetId);
      const allowed=offer.targetId===target.id||offer.targets?.some(x=>(typeof x==="string"?x:x.id)===target.id);
      if(!allowed)throw Error("Choose an eligible Pokémon for this reward.");
      receipt={...receipt,targetId:target.id,targetName:target.name};
    }
    if(offer.kind==="supply"){
      if((run.supplies[offer.item]||0)+offer.quantity>9)throw Error("Your run bag cannot hold this reward.");
      supply(run,offer.item,offer.quantity);
    }else if(offer.kind==="held"){
      if(target.item===offer.item)throw Error("That Pokémon already holds this item.");
      target.item=offer.item;
    }else if(offer.kind==="growth"){
      const row=offer.targets.find(x=>x.id===target.id),before=target.level,oldMax=target.maxhp;
      if(target.hp<=0||row.levelAfter<=before||row.levelAfter>runLevelCap(run))throw Error("That Pokémon cannot gain these levels.");
      const gain=totalExperience(target.species,row.levelAfter)-totalExperience(target.species,before);
      target.level=row.levelAfter;target.earnedXP+=gain;
      target.maxhp=maxhp(target);target.hp=Math.min(target.maxhp,target.hp+Math.max(0,target.maxhp-oldMax));refreshTraitView(target);
      receipt={...receipt,levelBefore:before,levelAfter:target.level,xpGained:gain};
      autoEvolveAfterGrowth(run,reward,new Set([target.id]));
    }else if(offer.kind==="move"){
      if(target.moves.some(x=>x.id===offer.move)||!naturals(target.species).some(row=>row.move===offer.move&&row.level<=target.level))throw Error("That move is no longer available.");
      if(target.moves.length>=4){
        const i=target.moves.findIndex(x=>x.id===body.replace);if(i<0)throw Error("Choose a move to replace.");
        receipt.replace=body.replace;target.moves[i]=moveRow(offer.move);
      }else target.moves.push(moveRow(offer.move));
      if(!target.learned.includes(offer.move))target.learned.push(offer.move);
      if(run.collectionVersion&& !target.acquiredMoves?.includes(offer.move))(target.acquiredMoves??=[]).push(offer.move);
    }else if(offer.kind==="heal"){
      if(target.hp<=0||target.hp>=target.maxhp)throw Error("Choose an injured Pokémon.");
      const old=target.hp;target.hp=Math.min(target.maxhp,target.hp+Math.ceil(target.maxhp*offer.percent/100));receipt.hpRestored=target.hp-old;
    }else if(offer.kind==="pp"){
      if(target.hp<=0||!target.moves.some(x=>x.pp<x.maxpp))throw Error("Choose a Pokémon with missing PP.");
      let restored=0;for(const move of target.moves){const old=move.pp;move.pp=Math.min(move.maxpp,move.pp+offer.quantity);restored+=move.pp-old;}receipt.ppRestored=restored;
    }else if(offer.kind==="money"){run.money+=offer.quantity;run.moneyEarned+=offer.quantity;}
    else throw Error("Unknown reward.");
    reward.draftClaimed=receipt;record(run,`Chose reward: ${offer.label}.`);
    evolveOffers(run,reward);
  }else{reward.draftSkipped=true;record(run,"Skipped the reward draft.");}
  reward.draftOffers=[];
}
// Only after the optional catch/swap decision has resolved is the reward
// draft generated. This guarantees every target belongs to the actual
// current team (a recruit may have replaced an original member).
function offerDraftAfterCatch(p,run,reward){
  if(!run.rewardDraft||!reward.draftPending||reward.catch||reward.recruit)return;
  reward.draftPending=false;
  reward.draftOffers=draftOffers(p,run,"wild");
  delete p.pyramidPrivate.meta;
}
const healPercent=(m,percent)=>{if(m.hp>0)m.hp=Math.min(m.maxhp,m.hp+Math.ceil(m.maxhp*percent/100));};
function periodicRelicSupply(run,id,interval,item){
  if(!hasRelic(run,id))return;
  const uses=run.relicUses??={};uses[id]=(uses[id]||0)+1;
  if(uses[id]%interval===0){supply(run,item);record(run,`${relicOf(id).label} found a ${SHOP_BASE[item].label}.`);}
}
function winBoons(p,run,kind){
  const hpPercent=(hasBoon(run,"medic")?8:0)+(hasRelic(run,"relic-healingStone")?5:0);
  const ppBonus=(hasBoon(run,"reserves")?1:0)+(isBoss(kind)&&hasRelic(run,"relic-ppCharm")?2:0);
  for(const m of run.team)if(m.hp>0){
    if(hpPercent)m.hp=Math.min(m.maxhp,m.hp+Math.max(1,Math.ceil(m.maxhp*hpPercent/100)));
    if(ppBonus)for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+ppBonus);
    if(isBoss(kind)&&hasBoon(run,"herbal")||kind==="elite"&&hasRelic(run,"relic-sunBadge")){m.status="";m.sleepTime=0;}
  }
  if((kind==="elite"||kind==="champion")&&hasRelic(run,"relic-sitrusCrest")){
    const injured=run.team.filter(m=>m.hp>0&&m.hp<m.maxhp).sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];if(injured)healPercent(injured,12);
  }
  if(hasRelic(run,"relic-leppaTalisman")){
    const move=run.team.filter(m=>m.hp>0).flatMap(m=>m.moves).filter(x=>x.pp<x.maxpp).sort((a,b)=>a.pp/a.maxpp-b.pp/b.maxpp)[0];if(move)move.pp++;
  }
  if(kind==="wild"&&hasRelic(run,"relic-cleanseSeal")){
    const ill=run.team.find(m=>m.hp>0&&m.status);if(ill){ill.status="";ill.sleepTime=0;}
  }
  if(kind==="wild")periodicRelicSupply(run,"relic-ballScrip",3,"ball");
  if(kind==="trainer")periodicRelicSupply(run,"relic-ironRation",2,"potion");
  periodicRelicSupply(run,"relic-amberFlask",3,"ether");
  if(kind==="elite"&&hasRelic(run,"relic-antidoteKit"))supply(run,"antidote");
  if(kind==="elite"&&hasBoon(run,"forager")){
    const rand=floorRandom(p,run,0x6d57f10e),key=["potion","ether","ball","antidote"][rand(4)];
    supply(run,key);record(run,`Forager found an extra ${key}.`);
  }
  if(isBoss(kind)&&hasRelic(run,"relic-supplyCompass")){const rand=floorRandom(p,run,0xc37de52),key=["potion","ether","ball","antidote"][rand(4)];supply(run,key);record(run,`Supply Compass found an extra ${key}.`);}
  if(isBoss(kind)&&hasBoon(run,"rescue")&&!run.boonUses?.[run.act]){
    const fallen=run.team.find(m=>m.hp<=0);
    if(fallen){fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*.25));fallen.status="";fallen.sleepTime=0;(run.boonUses??={})[run.act]=true;record(run,`Rescue Instinct revived ${fallen.name}.`);}
  }
}
function evolveOptions(run,m){
    const evolutions=(dataOf(m).evolutions||[]).concat(m.species==="Nincada"?[{method:"pyramid_shedinja",parameter:"20",target:"Shedinja"}]:[]);
    const costs={};
    for(const e of evolutions){
      const min=Number(e.parameter)||0;
      if(!speciesData(e.target)||run.team.some(x=>x.id!==m.id&&x.species===e.target))continue;
      if((e.method==="level_male"||e.method==="item_male")&&m.gender!=="M")continue;
      if((e.method==="level_female"||e.method==="item_female")&&m.gender!=="F")continue;
      if(e.method.startsWith("level")||e.method==="pyramid_shedinja"){
        if(m.level<min)continue;
        if(e.method==="level_silcoon"&&(m.personality>>>16)%10>4)continue;
        if(e.method==="level_cascoon"&&(m.personality>>>16)%10<=4)continue;
        // Tyrogue's three traditional stat-dependent forms use run stats.
        if(e.method.startsWith("level_atk_")){
          const a=runStat(m,"atk"),d=runStat(m,"def");
          if(e.method==="level_atk_gt_def"&&a<=d||e.method==="level_atk_lt_def"&&a>=d||e.method==="level_atk_eq_def"&&a!==d)continue;
        }
        costs[e.target]=0;
      }else if(e.method.startsWith("friendship")){
        if(m.level>=10)costs[e.target]=0;
      }else if(e.method==="know_move"&&m.moves.some(x=>x.id===e.parameter)){
        costs[e.target]=0;
      }else if(m.level>=16&&run.supplies.evolutionToken>0)costs[e.target]=1;
    }
    return {id:m.id,targets:Object.keys(costs),costs};
}
// Every actual evolution can teach at most one distinct legal move. Prefer
// newly available evolved-form moves, recent learnset entries and coverage;
// never use TM/tutor/egg moves or entries above the evolution's present level.
export function pyramidEvolutionMoveChoices(from,mon){
  const previous=new Set(naturals(from).filter(row=>row.level<=mon.level).map(row=>row.move));
  const known=new Set(mon.moves.map(m=>m.id)),eligible=new Map();
  for(const row of naturals(mon.species)){
    if(row.level>mon.level||!catalog.moves[row.move]||known.has(row.move))continue;
    eligible.set(row.move,Math.max(eligible.get(row.move)||0,row.level));
  }
  const choice=[],types=new Set();
  while(choice.length<3&&eligible.size){
    const ranked=[...eligible.keys()].map(id=>{
      const move=catalog.moves[id],distinct=!previous.has(id),damage=(move.power||0)>0;
      // The species-specific move always takes precedence over generic recall.
      // Within its tier, prioritize a useful attack and a different move type.
      return {id,score:(distinct?1000:0)+(damage?100:0)+(!types.has(move.type)?50:0)+Math.min(20,eligible.get(id))/4+(move.power||0)/2};
    }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    const id=ranked[0].id;choice.push(id);types.add(catalog.moves[id].type);eligible.delete(id);
  }
  return choice;
}
function pruneEvolutionMoveOffers(run,reward){
  if(!Array.isArray(reward.evolutionMoveOffers))return;
  reward.evolutionMoveOffers=reward.evolutionMoveOffers.flatMap(offer=>{
    const m=run.team.find(row=>row.id===offer.targetId&&row.species===offer.to);
    if(!m)return [];
    const known=new Set(m.moves.map(move=>move.id));
    const legal=new Set(naturals(m.species).filter(row=>row.level<=Math.min(m.level,offer.level)).map(row=>row.move));
    const moves=offer.moves.filter(move=>legal.has(move)&&!known.has(move));
    return moves.length?[{...offer,moves}]:[];
  });
}
function resolveEvolutionMove(run,reward,body){
  if(reward.catch||reward.recruit||reward.draftPending||reward.draftOffers?.length)throw Error("Resolve the encounter before learning an evolution move.");
  const offer=reward.evolutionMoveOffers?.find(x=>x.id===body.offerId&&x.targetId===body.targetId);
  if(!offer)throw Error("That evolution move choice is no longer available.");
  const m=member(run,offer.targetId);
  if(m.species!==offer.to)throw Error("That evolved Pokémon is no longer on the team.");
  const receipt={...offer,name:m.name,skipped:body.action==="skipEvolutionMove"};
  if(!receipt.skipped){
    if(!offer.moves.includes(body.move)||m.moves.some(x=>x.id===body.move)||!naturals(m.species).some(row=>row.move===body.move&&row.level<=Math.min(m.level,offer.level)))throw Error("Choose an offered legal evolution move.");
    if(m.moves.length>=4){
      const i=m.moves.findIndex(x=>x.id===body.replace);
      if(i<0)throw Error("Choose a move to replace.");
      receipt.replace=body.replace;m.moves[i]=moveRow(body.move);
    }else{
      if(body.replace!==undefined)throw Error("Learn this move in an empty slot.");
      m.moves.push(moveRow(body.move));
    }
    receipt.move=body.move;
    if(!m.learned.includes(body.move))m.learned.push(body.move);
    if(run.collectionVersion&&!m.acquiredMoves?.includes(body.move))(m.acquiredMoves??=[]).push(body.move);
    // Legacy level-up offers and remembered moves remain independent; an
    // already learned move is merely removed from its duplicate offer.
    reward.moves=(reward.moves||[]).filter(row=>row.id!==m.id||row.move!==body.move);
    record(run,`${m.name} learned ${catalog.moves[body.move].name} after evolving.`);
  }
  reward.evolutionMoveOffers=reward.evolutionMoveOffers.filter(x=>x.id!==offer.id);
  (reward.evolutionMoveReceipts??=[]).push(receipt);
  evolveOffers(run,reward);
}
function evolveOffers(run,reward){
  memoryOffers(run,reward);
  pruneEvolutionMoveOffers(run,reward);
  reward.evolutions=run.team.filter(m=>m.hp>0&&!reward.evolved?.includes(m.id)).map(m=>evolveOptions(run,m)).filter(x=>x.targets.length);
}
// Preserve player agency for alternate forms requiring shards, even when
// a free branch is the only presently eligible target.
function discretionaryEvolution(m){
  const possible=(dataOf(m).evolutions||[]).filter(e=>speciesData(e.target)&&
    (!["level_male","item_male"].includes(e.method)||m.gender==="M")&&
    (!["level_female","item_female"].includes(e.method)||m.gender==="F"));
  return possible.length>1&&!possible.every(e=>e.method.startsWith("level_atk_")||["level_silcoon","level_cascoon"].includes(e.method));
}
function evolveMember(run,reward,m,species,cost,automatic=false){
  const from=m.species,oldMax=m.maxhp,oldStats=Object.fromEntries(STAT_KEYS.map(key=>[key,runStat(m,key)]));
  const fromForm=m.form;
  run.supplies.evolutionToken-=cost;m.species=species;if(!m.nickname&&m.name===from)m.name=m.species;
  if(hasForms(m.species))m.form=formOf(m.species,m.form);else delete m.form;
  const d=dataOf(m);m.ability=d.abilities[m.abilitySlot]||d.abilities[0];
  if(m.species==="Shedinja")m.gender="N";
  // Evolution increases max HP without fully healing; never revive a KO.
  m.maxhp=maxhp(m);m.hp=m.hp<=0?0:Math.max(1,Math.min(m.maxhp,m.hp+Math.max(0,m.maxhp-oldMax)));refreshTraitView(m);
  for(const move of naturalMoves(m.species,m.level))if(!m.learned.includes(move)){m.learned.push(move);if(!run.rewardDraft)reward.moves.push({id:m.id,move});}
  record(run,`${from} evolved into ${m.species}.`);
  (reward.evolved??=[]).push(m.id);
  const receipt={id:m.id,from,to:m.species,fromForm,form:m.form,shiny:m.shiny,gender:m.gender,level:m.level,
    stats:Object.fromEntries(STAT_KEYS.map(key=>[key,m.stats[key]-oldStats[key]])),automatic};
  (reward.evolutionReceipts??=[]).push(receipt);
  const moves=pyramidEvolutionMoveChoices(from,m);
  if(moves.length)(reward.evolutionMoveOffers??=[]).push({id:`${run.floor}-${run.room}-evolution-move-${reward.evolutionReceipts.length}`,targetId:m.id,from,to:m.species,level:m.level,moves});
}
function autoEvolveAfterGrowth(run,reward,memberIds){
  for(const m of run.team){
    if(!memberIds.has(m.id)||m.hp<=0||reward.evolved?.includes(m.id)||discretionaryEvolution(m))continue;
    const offer=evolveOptions(run,m);
    if(offer.targets.length===1&&offer.costs[offer.targets[0]]===0)evolveMember(run,reward,m,offer.targets[0],0,true);
  }
}

function bank(p,run,now){
  if(run.rewardEligible===false){run.unbankedBP=0;return 0;}
  const before=run.unbankedBP, paid=grantBattlePoints(p,before,now);
  run.bankedBP+=paid;run.cappedBP+=before-paid;run.unbankedBP=0;
  record(run,`Secured ${paid} BP${before-paid?` · ${before-paid} over the daily cap`:""}.`);
  return paid;
}
function finish(p,run,reason,now,secure=false){
  const state=pyramidOf(p);
  if(secure)bank(p,run,now);
  state.best=Math.max(state.best||0,run.cleared);state.bestAct=Math.max(state.bestAct||0,run.clearedAct||0);
  state.lastRun={id:run.id,...(run.collectionVersion?{collectionVersion:run.collectionVersion,mastery:structuredClone(run.mastery),starterKit:run.starterKit||"tier1"}:{}),...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),cleared:run.cleared,act:run.act,clearedAct:run.clearedAct,champions:[...run.champions],boons:run.boons.map(boon=>({...boon})),relics:run.relics.map(relic=>({...relic})),bankedBP:run.bankedBP,forfeitedBP:run.unbankedBP,cappedBP:run.cappedBP,moneyEarned:run.moneyEarned||0,moneySpent:run.moneySpent||0,moneyDiscarded:run.money||0,reason,at:now};
  state.run=null;delete p.pyramidPrivate;
  return state.lastRun;
}
function completeRoom(p,run,kind,now,reward=rewardFor(p,run,kind),combat=false){
  run.phase="reward";run.reward=reward;run.nodes=[];
  if(combat){
    const priorLevels=new Map(run.team.map(m=>[m.id,m.level]));
    growth(run,kind,reward);
    autoEvolveAfterGrowth(run,reward,new Set(run.team.filter(m=>m.level>priorLevels.get(m.id)).map(m=>m.id)));
    const money=Math.floor(pyramidBattleMoney(run.floor,kind)*(100+(hasBoon(run,"prospector")?20:0)+(hasRelic(run,"relic-goldenPurse")?10:0)+(hasRelic(run,"relic-victorPurse")&&(kind==="elite"||kind==="champion")?10:0))/100);
    run.money=(run.money||0)+money;run.moneyEarned=(run.moneyEarned||0)+money;reward.moneyEarned=money;
    record(run,`Earned ₽${money} for this run.`);
    const rand=floorRandom(p,run,0x618aa11);
    if(!run.rewardDraft&&isBoss(kind)){supply(run,"potion",kind==="champion"?2:1);if(run.floor%2===0&&run.floor<PYRAMID_FLOORS)supply(run,"evolutionToken");if(run.floor%3===0||kind==="champion")supply(run,"revive");else supply(run,rand(2)===0?"ether":"ball");}
    else if(!run.rewardDraft&&kind==="wild"){if(rand(3)===0)supply(run,"ball");}
    else if(!run.rewardDraft)supply(run,["potion","ether","ball","antidote"][rand(4)],kind==="elite"?2:1);
    winBoons(p,run,kind);
  }
  if(!run.rewardDraft||!combat)traitLoot(p,run,kind);
  let paid=0;
  const cappedBefore=run.cappedBP;
  if(isBoss(kind)||run.rewardDraft){
    run.cleared=run.floor;
    recordMasteryFloor(p,run,kind,reward);
    if(run.rewardEligible!==false)run.unbankedBP+=PYRAMID_BP[run.floor-1];
    const state=pyramidOf(p);state.best=Math.max(state.best||0,run.cleared);
    if(kind==="champion"){
      run.clearedAct=run.act;run.champions.push(run.act);
      state.bestAct=Math.max(state.bestAct||0,run.clearedAct);
      state.champions=[...new Set([...(state.champions||[]),run.act])].sort((a,b)=>a-b);
      record(run,`Defeated the Act ${ACT_ROMAN[run.act-1]} Champion.`);
    }
    if(run.cleared===10)state.symbols.silver=true;
    if(run.cleared===PYRAMID_FLOORS){state.symbols.silver=true;state.symbols.gold=true;}
    if(PYRAMID_CHECKPOINTS.includes(run.cleared)){paid=bank(p,run,now);if(hasRelic(run,"relic-evolutionSeal"))supply(run,"evolutionToken");}
    if(run.rewardDraft)reward.floorAward={rewardEligible:run.rewardEligible!==false,potentialBP:PYRAMID_BP[run.floor-1],bpEarned:run.rewardEligible===false?0:PYRAMID_BP[run.floor-1],bpSecured:paid,bpCapped:run.cappedBP-cappedBefore,bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,checkpoint:PYRAMID_CHECKPOINTS.includes(run.floor)};
  }
  recordPyramidSeasonProgress(p,run,{combat,kind},now);
  relicOffers(p,run,kind,reward);
  evolveOffers(run,reward);

  return paid;
}
function nonCombat(p,run,kind,now){
  const rand=floorRandom(p,run,0x9bc1142);
  const before={supplies:{...run.supplies},money:run.money||0,team:run.team.map(m=>({id:m.id,hp:m.hp,status:m.status,pp:m.moves.reduce((sum,v)=>sum+v.pp,0)}))};
  const reward=rewardFor(p,run,kind);
  let title,description;
  if(kind==="supply"){
    title="Supply Shop";description="A traveling merchant offers supplies for your climb.";
    reward.shop=openSupplyShop(p,run);
    if(hasRelic(run,"relic-safePassage"))for(const m of run.team)healPercent(m,10);
    record(run,"Found a Supply Shop. Buy supplies with your earned run Pokédollars.");
  }else if(kind==="recovery"){
    title="Recovery room";description="A peaceful chamber lets your team rest and recover.";
    const hp=35+(hasRelic(run,"relic-restStone")?15:0),pp=20+(hasRelic(run,"relic-etherRing")?10:0);
    for(const m of run.team)if(m.hp>0){healPercent(m,hp);m.status="";m.sleepTime=0;for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+Math.ceil(move.maxpp*pp/100));}
    record(run,`Recovered ${hp}% HP, ${pp}% max PP and cleared status.`);
    if(hasRelic(run,"relic-campfireToken")&&run.relicUses?.campfireAct!==run.act){
      const fallen=run.team.find(m=>m.hp<=0);if(fallen){fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*.25));fallen.status="";fallen.sleepTime=0;(run.relicUses??={}).campfireAct=run.act;record(run,`Campfire Token revived ${fallen.name}.`);}
    }
  }else{
    const i=rand(3);
    if(i===0){title="Ancient shrine";description="A glowing stone rests on an old altar.";supply(run,"evolutionToken");record(run,"An ancient shrine yielded an Evolution shard.");}
    else if(i===1){title="Hidden cache";description="An abandoned satchel holds useful supplies.";supply(run,"ball",2);supply(run,"potion");record(run,"Found 2 Poké Balls and a Potion.");}
    else{title="Ancient trap";description="A crumbling floor gives way, but you discover a Revive.";const damage=hasRelic(run,"relic-ancientMap")?5:10;for(const m of run.team)if(m.hp>0)m.hp=Math.max(1,m.hp-Math.ceil(m.maxhp*damage/100));supply(run,"revive");record(run,`An ancient trap took ${damage}% HP, but yielded a Revive.`);}
  }
  if(kind==="event"&&hasRelic(run,"relic-shrinePurse")){
    const money=80+5*run.floor;run.money+=money;run.moneyEarned+=money;reward.moneyEarned=money;record(run,`Shrine Purse found ₽${money}.`);
  }
  completeRoom(p,run,kind,now,reward);
  // Immutable receipt measures the actual applied deltas after all room
  // effects, relics and checkpoint rewards; a full pouch never overstates loot.
  const stats={hpRestored:0,hpLost:0,ppRestored:0,statusCured:0,revived:[]};
  for(const m of run.team){
    const old=before.team.find(t=>t.id===m.id);if(!old)continue;
    const diff=m.hp-old.hp;
    if(old.hp<=0&&m.hp>0)stats.revived.push({id:m.id,name:m.name,species:m.species});
    else if(diff>0)stats.hpRestored+=diff;
    else if(diff<0)stats.hpLost-=diff;
    stats.ppRestored+=Math.max(0,m.moves.reduce((sum,v)=>sum+v.pp,0)-old.pp);
    if(old.status&&!m.status)stats.statusCured++;
  }
  reward.roomReceipt={kind,title,description,supplies:Object.entries(run.supplies).map(([id,n])=>({id,quantity:n-(before.supplies[id]||0)})).filter(x=>x.quantity>0),moneyEarned:(run.money||0)-before.money,...stats};
}

export function pyramidSet(m){
  return {rivalsId:m.id,name:m.name,species:formSpecies(m.species,m.form),level:m.level,gender:m.gender,nature:m.nature,ability:m.ability,
    ivs:{...m.ivs},evs:Object.fromEntries(STAT_KEYS.map(k=>[k,0])),moves:m.moves.map(x=>x.id),item:m.item||"",shiny:m.shiny,happiness:128};
}
export function pyramidBattleSetup(p,run,nodeId,lead,now=Date.now()){
  if(run.phase!=="route")throw Error("Choose a new room only after finishing this one.");
  const node=run.nodes.find(n=>n.id===nodeId);
  if(!node)throw Error("Choose one of the displayed paths.");
  const kind=node.kind;
  if(["supply","event","recovery"].includes(kind)){commitMapNode(run,node);run.selected=node;nonCombat(p,run,kind,now);change(run);return null;}
  const healthy=run.team.filter(m=>m.hp>0);
  const first=lead?healthy.find(m=>m.id===lead):healthy[0];
  if(!first)throw Error("Choose a healthy Pokémon to lead.");
  const {foes,elite}=foeTeam(p,run,kind,node);
  const trainer={id:`pyramid-${run.floor}-${run.room}`,name:kind==="champion"?championName(run.floor):kind==="guardian"?`Pyramid Guardian ${run.floor}`:kind==="elite"?(elite?.name||"Elite Explorer"):kind==="wild"?"Wild Pokémon":"Pyramid Explorer",pic:kind==="champion"?CHAMPIONS[run.act-1].pic:kind==="guardian"?"sinnoh_veteran":kind==="elite"?(elite?.pic||"sinnoh_ace_trainer_male"):"sinnoh_ruin_maniac",...(kind==="champion"?{kind:"champion",pyramidChampion:true,pyramidAct:run.act}:{}),...(elite?{pyramidElite:true,region:elite.region,specialty:elite.specialty}: {})};
  const setup={node,trainer,foes,playerTeam:[first,...run.team.filter(m=>m.id!==first.id)].map(pyramidSet),opponentTeam:foes.map(pyramidSet),
    ai:kind==="wild"?AI.CHECK_BAD_MOVE:trainerAiFlags({kind:isBoss(kind)?"champion":"elite"})|(kind==="champion"?AI.TOWER_MATCHUP|AI.SETUP_FIRST_TURN:0)};
  commitMapNode(run,node);if(elite)(run.eliteLeaders??=[]).push(elite.id);run.phase="battle";run.nodes=[];run.selected=node;run.reward=null;change(run);
  p.pyramidPrivate.meta={trainer,node,foes,ai:setup.ai};
  return setup;
}
export function applyPyramidConditions(b,run){
  applyTowerState(b,{team:run.team.map(m=>({id:m.id,state:{hp:m.hp,maxhp:m.maxhp,pp:Object.fromEntries(m.moves.map(x=>[x.id,x.pp])),status:m.status}}))});
  for(const mon of b.p1.pokemon){const m=run.team.find(x=>x.id===mon.set.rivalsId);if(m?.status==="slp"&&mon.statusState)m.sleepTime&&(mon.statusState.time=m.sleepTime);}
  // Active opening stages are ordinary simulator stages, not permanent
  // stat changes. Each encounter can qualify for one room-specific crest
  // plus the low-HP Speed relic; a restored battle is never re-armed.
  if(!b.rivalsPyramidOpeningApplied){
    b.rivalsPyramidOpeningApplied=true;
    const lead=b.p1.active?.[0],kind=run.selected?.kind;
    const crest={wild:["relic-hunterCrest","atk"],trainer:["relic-tacticianSeal","spa"],elite:["relic-bulwarkBadge","def"],champion:["relic-championWard","spd"]}[kind];
    const boost=(id,stat)=>{
      const relic=relicOf(id);if(lead?.hp>0&&hasRelic(run,id))b.boost({[stat]:1},lead,lead,{id:"pyramidrelic",name:relic.label,fullname:"Pyramid Relic: "+relic.label,effectType:"Condition"});
    };
    if(crest)boost(...crest);
    if(lead?.hp>0&&lead.hp*3<=lead.maxhp)boost("relic-desperateFeather","spe");
  }
}
export function syncPyramidConditions(run,b){
  for(const m of run.team){
    const mon=b.p1.pokemon.find(x=>x.set.rivalsId===m.id);
    if(!mon)continue;
    m.hp=mon.hp;m.maxhp=mon.maxhp;m.status=mon.hp>0?(mon.status||""):"";
    m.sleepTime=m.status==="slp"?mon.statusState?.time||1:0;
    m.item=mon.item||null;
    for(const move of m.moves){const actual=mon.baseMoveSlots.find(x=>x.id===move.id);if(actual){move.pp=actual.pp;move.maxpp=actual.maxpp;}}
  }
}
// Track only real battle settlements. The private ledger is persisted in the
// same transaction as room rewards, is bounded to three rooms, and excludes
// spending, caught recruits, shop purchases and unclaimed reward offers.
// Old mid-floor saves lack the earlier snapshots: disclose no floor total
// until their next complete floor rather than inventing historical gains.
function trackFloorSummary(p,run,summary){
  const priv=p.pyramidPrivate;
  if(priv.floorLedger?.floor!==run.floor)
    priv.floorLedger={floor:run.floor,complete:run.room===1,rooms:[]};
  const ledger=priv.floorLedger;
  if(ledger.rooms.some(room=>room.room===summary.room))return;
  ledger.rooms.push(structuredClone(summary));
  if(run.rewardDraft||!isBoss(summary.kind)||!ledger.complete)return;
  const team=new Map(),supplies=new Map();
  for(const room of ledger.rooms){
    for(const m of room.team){
      const old=team.get(m.id);
      team.set(m.id,old?{...m,levelBefore:old.levelBefore,xpGained:old.xpGained+m.xpGained}:{...m});
    }
    for(const x of room.supplies)supplies.set(x.id,(supplies.get(x.id)||0)+x.quantity);
  }
  const sum=key=>ledger.rooms.reduce((n,room)=>n+room[key],0);
  summary.floorTotals={combatOnly:true,battles:ledger.rooms.length,team:[...team.values()],
    moneyEarned:sum("moneyEarned"),supplies:[...supplies].map(([id,quantity])=>({id,quantity})),evolutionReceipts:ledger.rooms.flatMap(room=>room.evolutionReceipts||[]),
    bpEarned:sum("bpEarned"),bpSecured:sum("bpSecured"),bpCapped:sum("bpCapped"),
    bankedBP:summary.bankedBP,unbankedBP:summary.unbankedBP,checkpoint:summary.checkpoint};
}
export function settlePyramidBattle(p,e,now=Date.now()){
  const run=p.tower?.pyramid?.run;
  if(!run||run.phase!=="battle"||!e.battle.ended||e.settled)return false;
  e.settled=true;
  if(run.rewardEligible!==false)eggWin(p); // Practice is run-only, not an unlimited external resource farm.
  const won=e.battle.p2.pokemon.every(m=>m.fainted)&&e.battle.p1.pokemon.some(m=>!m.fainted);
  const boss=p.pyramidPrivate.meta?.node?.kind==="champion";
  syncPyramidConditions(run,e.battle);
  recordMasteryDamage(p,run,e.battle);
  const before={team:run.team.map(m=>({id:m.id,level:m.level,earnedXP:m.earnedXP||0})),supplies:{...run.supplies},bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,cappedBP:run.cappedBP};
  change(run);
  if(!won){const last=finish(p,run,"defeat",now);e.result={tower:{...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),lost:true,won:false,cleared:last.cleared,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:last.clearedAct,champions:last.champions,bp:0,bankedBP:last.bankedBP,forfeitedBP:last.forfeitedBP,facility:"pyramid"}};return true;}
  if(run.rewardEligible!==false)noteCoopCounter(p,"frontier",1,now);
  const meta=p.pyramidPrivate.meta,kind=meta.node.kind;
  const reward=rewardFor(p,run,kind);
  if(kind==="wild"){
    const foe=meta.foes[0],target=e.battle.p2.pokemon[0];
    for(const move of foe.moves){const actual=target.baseMoveSlots.find(x=>x.id===move.id);if(actual)move.pp=actual.pp;}
    const bonus=(hasRelic(run,"relic-apricornCharm") ? .05 : 0)+(hasRelic(run,"relic-captureSeal") ? .08 : 0);
    const chances=Object.fromEntries(PYRAMID_BALL_TYPES.map(b=>[b.id,Math.min(.95,catchChance(foe.species,{hp:0,maxhp:target.maxhp,status:""},b.ball)+bonus)]));
    reward.catch={species:foe.species,level:foe.level,chance:chances.ball,chances,attempts:0,fleeChance:fleeChance(run,0)};
  }
  const paid=completeRoom(p,run,kind,now,reward,true);
  delete p.pyramidPrivate.battleData;
  // Only the private wild recruit candidate survives the battle; no future
  // opponent is sent to the client.
  // Loot from this victory may itself award a ball. Decide eligibility
  // after settlement, but never manufacture an offer at zero stock.
  if(kind==="wild"&&!pyramidBallCount(run)){reward.catch=null;reward.catchOutcome=null;}
  // Persist only the public on-field Pokémon, not the private simulator/log.
  // A reload can reopen that exact defeated encounter without replaying a fight.
  if(reward.catch){
    const {self,opponent}=snapshot(e.battle);
    reward.captureScene={self,opponent};
    Object.assign(reward.catch,{...(opponent?.form!==undefined?{form:opponent.form}:{}),...(opponent?.gender!==undefined?{gender:opponent.gender}:{}),shiny:!!opponent?.shiny});
  }
  if(run.rewardDraft){
    // Recruitment comes first, with the balls already owned at settlement.
    // A Poké Ball drafted later can only be used on a future wild Pokémon.
    reward.draftPending=!!reward.catch;
    reward.draftOffers=reward.draftPending?[]:draftOffers(p,run,kind);
  }
  if(!reward.catch)delete p.pyramidPrivate.meta;
  reward.summary={
    floor:run.floor,room:run.room,kind,won:true,
    team:run.team.map(m=>{
      const prior=before.team.find(x=>x.id===m.id);
      return {id:m.id,species:m.species,...(m.form!==undefined?{form:m.form}:{}),name:m.name,shiny:m.shiny,gender:m.gender,
        levelBefore:prior.level,levelAfter:m.level,xpGained:(m.earnedXP||0)-prior.earnedXP};
    }),
    moneyEarned:reward.moneyEarned,
    bpEarned:run.rewardEligible!==false&&(isBoss(kind)||run.rewardDraft)?PYRAMID_BP[run.floor-1]:0,
    ...(run.entryDay?{rewardEligible:run.rewardEligible,potentialBP:PYRAMID_BP[run.floor-1]}:{}),bpSecured:run.bankedBP-before.bankedBP,bpCapped:run.cappedBP-before.cappedBP,
    bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,checkpoint:(isBoss(kind)||!!run.rewardDraft)&&PYRAMID_CHECKPOINTS.includes(run.floor),
    supplies:Object.entries(run.supplies).map(([id,n])=>({id,quantity:n-(before.supplies[id]||0)})).filter(x=>x.quantity>0),
    evolutionReceipts:structuredClone(reward.evolutionReceipts||[]),heldItems:[...reward.items],moves:structuredClone(reward.moves),evolutions:structuredClone(reward.evolutions),relicOffers:structuredClone(reward.relicOffers),
  };
  trackFloorSummary(p,run,reward.summary);
  e.result={tower:{...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),won:true,lost:false,cleared:run.cleared,floor:run.floor,room:run.room,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:run.clearedAct,champions:[...run.champions],bp:paid,bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,runMoneyEarned:reward.moneyEarned,runMoney:run.money,summary:reward.summary,facility:"pyramid"}};
  return true;
}
const member=(run,id)=>{const m=run.team.find(x=>x.id===id);if(!m)throw Error("Choose a Pokémon from this run.");return m;};
function itemAction(run,body){
  const m=member(run,body.targetId),k=body.item;
  if(!["potion","superpotion","hyperpotion","maxpotion","ether","maxether","revive","maxrevive","antidote","natureMint","abilityPill"].includes(k)||!(run.supplies[k]>0))throw Error("You don't have that run supply.");
  if(["potion","superpotion","hyperpotion","maxpotion"].includes(k)){
    if(m.hp<=0||m.hp===m.maxhp)throw Error("Choose an injured Pokémon that can still battle.");
    const healed=k==="maxpotion"?m.maxhp:k==="hyperpotion"?Math.max(120,Math.ceil(m.maxhp*.75)):k==="superpotion"?Math.max(50,Math.ceil(m.maxhp*.5)):Math.max(20,Math.ceil(m.maxhp*(hasRelic(run,"relic-medicBadge") ? .4 : .3)));
    m.hp=Math.min(m.maxhp,m.hp+healed);
  }
  else if(k==="revive"||k==="maxrevive"){if(m.hp>0)throw Error("Choose a fainted Pokémon.");m.hp=k==="maxrevive"?m.maxhp:Math.max(1,Math.ceil(m.maxhp*(hasRelic(run,"relic-firstAidBadge") ? .75 : .5)));if(k==="maxrevive"){m.status="";m.sleepTime=0;}}
  else if(k==="antidote"){if(m.hp<=0||!m.status)throw Error("Choose a Pokémon with a status condition.");m.status="";m.sleepTime=0;if(hasRelic(run,"relic-purifyCharm"))healPercent(m,10);}
  else if(k==="natureMint"){
    if(!NATURE_NAMES.includes(body.nature)||body.nature===m.nature)throw Error("Choose a different valid nature.");
    m.nature=body.nature;if(run.collectionVersion)m.mintedNature=m.nature;refreshTraitView(m);
    run.supplies[k]--;record(run,`${m.name} now has a ${m.nature} nature for this run.`);
    if(run.reward)evolveOffers(run,run.reward);
    return;
  }else if(k==="abilityPill"){
    const abilities=dataOf(m).abilities,slot=abilities.indexOf(body.ability);
    if(slot<0||body.ability===m.ability)throw Error("Choose a different ability available to this Pokémon.");
    m.ability=body.ability;m.abilitySlot=slot;if(run.collectionVersion)m.pilledAbilitySlot=slot;refreshTraitView(m);
    run.supplies[k]--;record(run,`${m.name} now has ${m.ability} for this run.`);
    return;
  }else{const move=m.moves.find(x=>x.id===body.move);if(!move||move.pp>=move.maxpp)throw Error("Choose a move with missing PP.");move.pp=k==="maxether"?move.maxpp:Math.min(move.maxpp,move.pp+(hasRelic(run,"relic-reserveCapsule")?15:10));}
  run.supplies[k]--;record(run,`Used ${ITEMS[k]?.name||k} on ${m.name}.`);
}
function canExtract(run){return (run.phase==="reward"&&(run.rewardDraft||run.room===3)&&run.cleared===run.floor)||(["route","boon"].includes(run.phase)&&run.room===1&&run.cleared>0&&run.cleared===run.floor-1);}
export function pyramidAction(p,body,now=Date.now()){
  const run=requirePyramidRun(p,body.id,body.revision), action=body.action;
  if(action==="abandon")return finish(p,run,"abandoned",now);
  if(action==="nickname"){
    if(run.phase==="battle")throw Error("Finish this battle first.");
    const m=member(run,body.targetId);
    if(typeof body.nickname!=="string")throw Error("Enter a nickname.");
    const value=body.nickname.trim().normalize("NFC");
    if([...value].length>12||/[\p{Cc}\p{Cf}<>|]/u.test(value))throw Error("Use a nickname of up to 12 characters.");
    // Only the separate Pyramid family record is changed. Legacy runs without
    // a family record can rename their run copy, but never their owned Pokémon.
    const row=run.collectionVersion===PYRAMID_COLLECTION_VERSION&&m.masterySpecies?collectionRecords(p)[m.masterySpecies]:null;
    if(row){if(value)row.nickname=value;else delete row.nickname;}
    const affected=row?run.team.filter(x=>x.masterySpecies===m.masterySpecies):[m];
    for(const target of affected){
      if(value)target.nickname=value;else delete target.nickname;
      target.name=value||target.species;
    }
    if(row&&run.reward?.recruit?.masterySpecies===m.masterySpecies){
      const recruit=run.reward.recruit;
      if(value)recruit.nickname=value;else delete recruit.nickname;
      recruit.name=value||recruit.species;
    }
    return change(run);
  }
  if(run.rewardDraft&&run.reward?.draftPending&&!["catch","recruit","skipCatch"].includes(action))throw Error("Resolve the defeated wild Pokémon before choosing a reward.");
  if(run.rewardDraft&&run.reward?.draftOffers?.length&&!["draft","skipDraft","draftSkip"].includes(action))throw Error("Choose or skip one reward before continuing.");
  if(run.rewardDraft&&["catch","recruit","skipCatch"].includes(action)&&!run.reward?.draftPending)throw Error("No defeated wild Pokémon is available.");
  if(run.phase==="battle")throw Error("Finish this battle first.");
  if(action==="extract"){if(!canExtract(run))throw Error("Clear the current floor before extracting.");return finish(p,run,run.cleared===PYRAMID_FLOORS?"victory":"extracted",now,true);}
  if(action==="item"){itemAction(run,body);return change(run);}
  if(action==="boon"){selectBoon(p,run,body);return change(run);}
  if(run.phase==="boon")throw Error("Choose a Boon before entering this Act.");
  if(run.phase!=="reward")throw Error("Finish a room before claiming its rewards.");
  const reward=run.reward;
  if(action==="descend"){
    if((run.rewardDraft||run.room===3)&&run.floor===PYRAMID_FLOORS)return finish(p,run,"victory",now,true);
    if(!run.rewardDraft&&run.room<3)run.room++;
    else{run.floor++;run.room=1;p.pyramidPrivate.floorLedger={floor:run.floor,complete:true,rooms:[]};}
    delete p.pyramidPrivate.meta;
    if(run.room===1&&pyramidActFloor(run.floor)===1)beginAct(p,run);else refreshRoute(p,run);
    return change(run);
  }
  if(action==="draft"||action==="skipDraft"||action==="draftSkip"){
    resolveDraft(p,run,reward,body);
  }else if(action==="relic"){
    const relic=reward.relicOffers?.find(x=>x.id===body.relicId);
    if(!relic||hasRelic(run,relic.id))throw Error("Choose one of the offered Pyramid Relics.");
    addRelic(p,run,relic,reward.relicSource);reward.relicClaimed={id:relic.id,label:relic.label,description:relic.description,icon:relic.icon,rarity:relic.rarity||"common"};reward.relicOffers=[];
  }else if(action==="buy"){
    shopPurchase(p,run,body);
  }else if(action==="loot"){
    const i=reward.items.indexOf(body.item);if(i<0)throw Error("That loot is not available.");
    const m=member(run,body.targetId);m.item=body.item;reward.items.splice(i,1);record(run,`${m.name} equipped ${body.item}.`);
  }else if(action==="learnMemory"){
    const m=member(run,body.targetId),offer=reward.memoryOffers?.find(x=>x.id===m.id&&x.move===body.move);
    if(!offer||m.memoryLearned||m.moves.some(x=>x.id===body.move))throw Error("That remembered move is not available yet.");
    if(m.moves.length>=4){const i=m.moves.findIndex(x=>x.id===body.replace);if(i<0)throw Error("Choose a move to replace.");m.moves[i]=moveRow(offer.move);}
    else m.moves.push(moveRow(offer.move));
    m.memoryLearned=true;if(!m.learned.includes(offer.move))m.learned.push(offer.move);
    record(run,`${m.name} relearned ${catalog.moves[offer.move].name} from its memory.`);evolveOffers(run,reward);
  }else if(action==="learn"){
    const i=reward.moves.findIndex(x=>x.id===body.targetId&&x.move===body.move);
    if(i<0)throw Error("That move was not offered.");
    const m=member(run,body.targetId);
    if(m.moves.some(x=>x.id===body.move))throw Error("That move is already known.");
    if(m.moves.length===4){const j=m.moves.findIndex(x=>x.id===body.replace);if(j<0)throw Error("Choose a move to replace.");m.moves[j]=moveRow(body.move);}
    else m.moves.push(moveRow(body.move));
    reward.moves.splice(i,1);record(run,`${m.name} learned ${catalog.moves[body.move].name}.`);evolveOffers(run,reward);
  }else if(action==="learnEvolutionMove"||action==="skipEvolutionMove"){
    resolveEvolutionMove(run,reward,body);
  }else if(action==="evolve"){
    const offer=reward.evolutions.find(x=>x.id===body.targetId),cost=offer?.costs?.[body.species];
    if(cost===undefined||run.supplies.evolutionToken<cost)throw Error("That evolution is not available.");
    const m=member(run,body.targetId);
    evolveMember(run,reward,m,body.species,cost);evolveOffers(run,reward);
  }else if(action==="catch"){
    if(!reward.catch||!p.pyramidPrivate.meta?.foes?.[0])throw Error("No defeated wild Pokémon is available.");
    if(!pyramidBallCount(run))throw Error("Find a Poké Ball in the Pyramid first.");
    const option=body.ball===undefined?pyramidBallOptions(run)[0]:pyramidBallOptions(run).find(b=>b.id===body.ball);
    if(!option)throw Error("Choose an available Poké Ball from your run bag.");
    run.supplies[option.id]--;
    const offer=reward.catch,attempts=offer.attempts||0;
    // Each paid throw gets its own private deterministic pair of rolls. A
    // retry at the same persisted revision cannot spend a second ball, and a
    // refresh or server restart cannot reroll either capture or flee.
    const rand=floorRandom(p,run,(0xfa810213^Math.imul(attempts,0x3b9aca07))>>>0);
    const fleeRisk=fleeChance(run,attempts);
    if(rand(1000000)<Math.floor(option.chance*1000000)){
      const recruit=structuredClone(p.pyramidPrivate.meta.foes[0]);recruit.id=`${run.id}-recruit-${run.floor}-${run.room}`;
      recruit.hp=Math.max(1,Math.ceil(recruit.maxhp*(hasRelic(run,"relic-nestSigil") ? .75 : .5)));recruit.item=null;refreshTraitView(recruit);
      reward.collectionUnlock=unlockPyramidSpecies(p,recruit.species);
      if(run.collectionVersion===PYRAMID_COLLECTION_VERSION){recruit.masterySpecies=reward.collectionUnlock.species;recruit.acquiredMoves=recruit.moves.map(m=>m.id);const nickname=collectionRecords(p)[recruit.masterySpecies]?.nickname;if(nickname){recruit.nickname=nickname;recruit.name=nickname;}}
      reward.recruit=recruit;reward.catchOutcome="caught";reward.catch=null;
      record(run,reward.collectionUnlock.new?`Caught ${recruit.species}. Unlocked ${reward.collectionUnlock.species} in the Pyramid collection.`:`Caught ${recruit.species} for this run.`);
    }else if(rand(100)<Math.round(fleeRisk*100)){
      reward.catchOutcome="fled";reward.catch=null;
      record(run,`${offer.species} broke free and fled.`);
    }else if(!pyramidBallCount(run)){
      reward.catchOutcome="exhausted";reward.catch=null;
      record(run,`${offer.species} broke free. No Poké Balls remain.`);
    }else{
      offer.attempts=attempts+1;offer.fleeChance=fleeChance(run,offer.attempts);
      reward.catchOutcome="failed";
      record(run,`${offer.species} broke free but is still nearby. Try another Poké Ball or leave.`);
    }
  }else if(action==="recruit"){
    if(!reward.recruit)throw Error("There is no caught Pokémon to recruit.");
    const i=run.team.findIndex(m=>m.id===body.targetId);if(i<0)throw Error("Choose a member to swap.");
    if(run.team.some((m,j)=>j!==i&&m.species===reward.recruit.species))throw Error("You already have that species on the run team.");
    const old=run.team[i];run.team[i]=reward.recruit;reward.recruit=null;
    reward.moves=reward.moves.filter(x=>x.id!==old.id);record(run,`${run.team[i].species} replaced ${old.name}.`);evolveOffers(run,reward);
  }else if(action==="skipCatch"){if(!reward.catch&&!reward.recruit)throw Error("There is no wild Pokémon to leave.");reward.catch=null;reward.recruit=null;reward.catchOutcome="left";}
  else throw Error("Unknown Pyramid action.");
  if(run.rewardDraft&&["catch","recruit","skipCatch"].includes(action)){
    if(!reward.catch)delete p.pyramidPrivate.meta;
    offerDraftAfterCatch(p,run,reward);
  }
  return change(run);
}
export function abandonPyramid(p,now=Date.now()){
  const run=p.tower?.pyramid?.run;return run?finish(p,run,"abandoned",now):null;
}
