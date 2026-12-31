import { PYRAMID_ASCENSION_VERSION, pyramidAscensionRank, pyramidTrioKey, validatePyramidAscension, completePyramidAscension, pyramidFloorBP, pyramidAscensionEV, pyramidAscensionLevelBonus, earnedPyramidSummitBonus } from "./pyramid-ascension.js";
export { PYRAMID_BP } from "./pyramid-ascension.js";
import {PYRAMID_NEW_BOONS,expandedBoonActive as hasNewBoon} from "./pyramid-boons.js";
import {reachableRelics,tacticalRelics,noteRelic} from "./pyramid-refinements.js";
import { revisedExpedition,expeditionAverageLevel,expeditionWildMoves,expeditionWildPick,spendRevivalOpportunity,expeditionDangerReviveChance,pyramidExpeditionKit,expeditionRelic,expeditionBoon } from "./pyramid-expedition-balance.js";
import { recordPyramidSeasonProgress } from "./pyramid-seasons.js";
import { pyramidStarterTechniques,starterTechniqueProgress } from "./pyramid-starter-techniques.js";
import { PYRAMID_STARTING_LOADOUT_VERSION,validStartingLoadout,legacyStartingLoadout } from "./pyramid-starting-loadout.js";
import { noteCoopCounter } from "./cooperative-research.js";
// Battle Pyramid: all Pokémon, progress, loot and battle state belong only to
// one disposable expedition. Outside the run only entry tickets, marks, BP
// and the compact attempt record change. The seed and simulator checkpoint
// live in a separate server-private field, never in the player response.
import { gymLeadersOf,leagueStepsOf,rivalStepsOf,routeTrainers } from "./trainers.js";
import { catalog, speciesData, tutorMoveIds } from "./game-data.js";
import { movesFor, snapshot } from "./battle.js";
import { totalExperience } from "./pokemon-growth.js";
import { applyBuild, pickBuilds } from "./builds.js";
import { idleReservationIds, frontierRosterProblem } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { regionChampion } from "./region-content.js";
import { transferPyramidSecuredBP } from "./pyramid-bp.js";
import { towerOf, rng, reserveBattlePoints, bpLeftToday, applyTowerState } from "./battle-tower.js";
import { gameDay, nextReset } from "./reset-clock.js";
import { randomTraits, STAT_KEYS } from "./individuals.js";
import { catchChance } from "./economy.js";
import { ITEMS } from "./items.js";
import { eggWin } from "./eggs.js";
import { NATURE_NAMES, natureEffect } from "./natures.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";
import { hasForms, formOf, formSpecies, BATTLE_ONLY } from "./forms.js";

export const PYRAMID_VERSION = 1;
export const PYRAMID_EXPEDITION_VERSION=1;
export const pyramidRoster=run=>run?.expeditionVersion===1?[...(run.team||[]),...(run.reserve||[])]:run?.team||[];
export const pyramidLineupReady=run=>run?.expeditionVersion!==1||(run.team.length===Math.min(3,pyramidRoster(run).filter(m=>m.hp>0).length)&&run.team.length>0&&run.team.every(m=>m.hp>0));
// Remove fainted battlers between encounters, preserving survivors' order.
// Living reserves are selected by the player, not promoted automatically.
export function autoBenchPyramidFainted(run){
  if(run?.expeditionVersion!==1||run.phase==="battle")return false;
  const fallen=run.team.filter(m=>m.hp<=0);
  if(!fallen.length)return false;
  run.team=run.team.filter(m=>m.hp>0);
  run.reserve=[...(run.reserve||[]),...fallen];
  for(const mon of fallen)record(run,`${mon.name} moved to reserves (fainted).`,{kind:"lineup",mon:logMon(mon),status:"Moved to reserves · fainted"});
  return true;
}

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
// Separate, versioned identity streams never perturb the room's existing
// foe, loot, catch, or path PRNGs. Save the chosen leaders with the climb.
const PYRAMID_REGIONS=["kanto","johto","hoenn","sinnoh"];
const trainerIdentity=({id,name,pic})=>({id,name,pic});
const uniqueNames=rows=>[...new Map(rows.filter(x=>x?.id&&x.name&&x.pic).map(x=>[x.name,trainerIdentity(x)])).values()];
const leaguePool=PYRAMID_REGIONS.flatMap(region=>leagueStepsOf(region));
const summitLeaders=uniqueNames([...leaguePool.filter(x=>x.kind==="champion"),...rivalStepsOf("hoenn").filter(x=>x.id==="hoenn-steven")]);
const actLeaders=uniqueNames(leaguePool.filter(x=>x.kind==="elite"&&!summitLeaders.some(m=>m.name===x.name)));
const explorerPool=uniqueNames(Object.values(routeTrainers).flat());
function pyramidSeedProfile(seed){
 const rand=rng((seed^0xa286d14f)>>>0),available=[...actLeaders];
 const champions=[available.splice(rand(available.length),1)[0],available.splice(rand(available.length),1)[0],summitLeaders[rand(summitLeaders.length)]];
 const rates=rng((seed^0x66de92ad)>>>0),rare=rates(3)-1,common=rates(5)-2;
 return {seedContentVersion:1,championLineup:champions,lootBias:{common,uncommon:-common-rare,rare},trainerVisits:[]};
}
const championFor=(run,floor)=>run?.seedContentVersion===1&&run.championLineup?.[pyramidAct(floor)-1]||CHAMPIONS[pyramidAct(floor)-1];
const championName=(floor,run)=>`Act ${ACT_ROMAN[pyramidAct(floor)-1]} Champion · ${championFor(run,floor).name}`;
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
export const PYRAMID_EXPANDED_BOONS=Object.freeze([...PYRAMID_BOONS,...PYRAMID_NEW_BOONS]);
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
  {id:"relic-shrinePurse",rarity:"common",category:"Exploration",label:"Shrine Purse",description:"Mystery events also yield ₽80 + ₽5 per floor in run money.",icon:"bigmushroom"},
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
  {id:"relic-ancientMap",rarity:"common",category:"Exploration",label:"Ancient Map",description:"Mystery event hazards deal half their usual HP damage.",icon:"hardstone"},
  {id:"relic-stockLedger",rarity:"common",category:"Economy",label:"Stock Ledger",description:"Future Supply Shop Revives cost 15% less, stacked with other discounts (40% total cap).",icon:"revive"},
  {id:"relic-safePassage",rarity:"common",category:"Exploration",label:"Safe Passage",description:"Visiting a Supply Shop restores 10% max HP to living teammates, even without a purchase.",icon:"shellbell"},
  {id:"relic-reserveCapsule",rarity:"common",category:"Supplies",label:"Reserve Capsule",description:"Run Ethers restore 15 PP to a selected move instead of 10.",icon:"ether"},
  {id:"relic-relayPin",rarity:"uncommon",category:"Combat",label:"Relay Pin",description:"Field at least two teammates in a victory to restore 5% HP to living allies.",icon:"quickclaw"},
  {id:"relic-sageBell",rarity:"uncommon",category:"Combat",label:"Sage Bell",description:"Win after a successful status move to restore 1 PP per move to living allies.",icon:"shellbell"},
  {id:"relic-prismStone",rarity:"rare",category:"Combat",label:"Prism Stone",description:"Deal damage with two different move types in a victory to heal living allies by 6%.",icon:"hardstone"},
  {"id":"relic-bareGuard","rarity":"rare","category":"Combat","label":"Unburdened Crest","description":"A lead without a held item gains +1 Defense and Special Defense at battle start.","icon":"metalpowder"},
  {"id":"relic-riskBanner","rarity":"uncommon","category":"Combat","label":"Vanguard Ribbon","description":"In Trainer and Elite battles, your lead starts with +1 Attack and −1 Defense.","icon":"muscleband"},
  {"id":"relic-stillwaterLens","rarity":"uncommon","category":"Combat","label":"Stillwater Lens","description":"In Trainer and Elite battles, your lead starts with +1 Special Attack and −1 Speed.","icon":"powerlens"},
  {"id":"relic-cleanFinish","rarity":"common","category":"Economy","label":"Clean Finish","description":"Win without taking damage to earn ₽60 extra (before Floor 29).","icon":"stardust"},
  {"id":"relic-steadyHand","rarity":"uncommon","category":"Recovery","label":"Steady Hand","description":"Use two different successful status moves in a victory to heal the most injured living teammate by 8%.","icon":"quickpowder"},
  {"id":"relic-comebackRibbon","rarity":"common","category":"Recovery","label":"Comeback Ribbon","description":"After a victory, the most injured living active Pokémon at 25% HP or less heals 12% max HP.","icon":"focussash"},
  {"id":"relic-reserveBlanket","rarity":"common","category":"Recovery","label":"Reserve Blanket","description":"After Trainer or Elite victories, living reserves recover 8% max HP.","icon":"aspearberry"},
  {"id":"relic-precisionToken","rarity":"uncommon","category":"Recovery","label":"Precision Token","description":"Deal damage using three different move types in a victory to restore 1 PP per move on the most depleted living Pokémon.","icon":"zoomlens"},
  {"id":"relic-salvagePouch","rarity":"common","category":"Economy","label":"Salvage Pouch","description":"Skip a floor reward before Floor 29 to receive ₽35 + ₽3 per floor.","icon":"tinymushroom"},
  {"id":"relic-poulticeRoll","rarity":"uncommon","category":"Recovery","label":"Poultice Roll","description":"Healing an injured Pokémon with a Potion also clears its status.","icon":"whiteherb"},
  {"id":"relic-secondCast","rarity":"uncommon","category":"Capture","label":"Second Cast Charm","description":"After a failed first throw, if the wild Pokémon remains, later throws gain 5 catch percentage points (up to 95%).","icon":"quickball"},
  {"id":"relic-marketLedger","rarity":"uncommon","category":"Supplies","label":"Market Ledger","description":"The first medicine purchase at each shop grants a Status Cure if the bag has space.","icon":"luxuryball"},
]);
// Milestones unlock the chance of finding relics, not ownership or a guaranteed drop.
// Existing discoveries are grandfathered. Prior checkpoint-family run counts are
// a safe lower bound for historical qualifying climbs (never sum across families).
export const PYRAMID_RELIC_MILESTONES=Object.freeze([
 {id:"threeClimbs",kind:"climbs",goal:3,label:"Reach Floor 3 in 3 climbs",relics:["relayPin","nestSigil","stockLedger","reserveBlanket","secondCast"]},
 {id:"actI",kind:"floor",goal:10,label:"Defeat the Act I Champion",relics:["sageBell","studyLens","medicBadge","steadyHand","poulticeRoll"]},
 {id:"actII",kind:"floor",goal:20,label:"Defeat the Act II Champion",relics:["prismStone","moveArchive","healingStone","precisionToken"]},
 {id:"summit",kind:"floor",goal:30,label:"Conquer the summit",relics:["campfireToken","fieldScholar","evolutionSeal","bareGuard"]},
]);
const historicalRelicClimbs=state=>Math.max(0,...Object.values(state?.collection||{}).map(m=>safeCount(m?.runs)));
function relicClimbCount(state){return Number.isSafeInteger(state?.relicQualifiedClimbs)?safeCount(state.relicQualifiedClimbs):historicalRelicClimbs(state);}
export function pyramidRelicMilestoneView(p){
 const state=p?.tower?.pyramid||{},floor=Math.max(safeCount(state.best),...Object.values(state.collection||{}).map(m=>safeCount(m?.bestFloor)),0);
 const values={climbs:relicClimbCount(state),floor};
 return PYRAMID_RELIC_MILESTONES.map(m=>{
  const progress=Math.min(m.goal,values[m.kind]),met=progress>=m.goal;
  return {...m,relics:m.relics.map(key=>{const r=PYRAMID_RELICS.find(x=>x.id==="relic-"+key);return {id:r.id,label:r.label,icon:r.icon,rarity:r.rarity,unlocked:met||safeCount(state.relicJournal?.[r.id])>0};}),progress,met};
 });
}
export function pyramidRelicDropPool(p,{legacy=false}={}){
 const locked=new Set(pyramidRelicMilestoneView(p).flatMap(m=>m.relics.filter(r=>!r.unlocked).map(r=>r.id)));
 return (legacy?PYRAMID_RELICS.slice(0,44):PYRAMID_RELICS).filter(r=>!locked.has(r.id)).map(r=>r.id);
}
const hasRefinements=run=>run.refinementVersion===1;
const freshLoot=run=>run.lootVersion===1;
const hasRelic=(run,id)=>!!run.relics?.some(relic=>relic.id===id);
const relicOf=id=>PYRAMID_RELICS.find(relic=>relic.id===id);
// Existing imported/legacy runs retain their original seeded eight-item
// pool. The separate collection mode is the expanded current experience.
const unownedRelics=run=>(run.collectionVersion?(hasRefinements(run)?(freshLoot(run)?PYRAMID_RELICS:PYRAMID_RELICS.slice(0,44)).filter(r=>!Array.isArray(run.relicDropPool)||run.relicDropPool.includes(r.id)):PYRAMID_RELICS.slice(0,41)):PYRAMID_RELICS.slice(0,8)).filter(relic=>!hasRelic(run,relic.id)).map(relic=>expeditionRelic(run,relic));
// Tiers are selected before candidates, so having more common items in a
// catalog never changes the roll percentages. If the current viable pool
// lacks a tier, only that tier's weight is omitted (not a wasted offer).
export function pyramidRarityWeights(floor,kind,run){
  const act=Math.max(1,Math.min(3,pyramidAct(floor))),major=kind==="elite"||kind==="champion";
  const weights=major?[[60,30,10],[54,34,12],[49,36,15]][act-1]:[[70,25,5],[65,28,7],[60,31,9]][act-1];
  // Shared doubles is deliberately a separate balance mode, not ranked daily solo.
  const bias=run?.seedContentVersion===1&&run.lootVersion===1&&!run.coopMode?run.lootBias:null;
  return {common:weights[0]+(bias?.common||0),uncommon:weights[1]+(bias?.uncommon||0),rare:weights[2]+(bias?.rare||0)};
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
const maxhp = m => m.species==="Shedinja" ? 1 : Math.floor((2*dataOf(m).baseStats.hp+(m.ivs?.hp??0)+Math.floor((m.ascensionEVs?.hp||0)/4))*m.level/100)+m.level+10;
// Generation IV combat stats, outside temporary battle boosts/held-item effects.
// The Pyramid never imports an owned EV allocation, so its run copies use EV 0.
function runStat(m,key){
  if(key==="hp")return maxhp(m);
  const {plus,minus}=natureEffect(m.nature);
  const base=Math.floor((2*dataOf(m).baseStats[key]+(m.ivs?.[key]??0)+Math.floor((m.ascensionEVs?.[key]||0)/4))*m.level/100)+5;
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
// Mode-specific entry entitlements are separate from the shared Frontier
// reserveBattlePoints ledger. Preserve legacy history until the first
// successful start writes the new ledger. Legacy co-op provenance can be
// supplied by the authenticated room store (including committed old rooms).
const latestPyramidDay=(...days)=>days.filter(day=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)).sort().at(-1);
const earnedEntryDay=run=>run?.rewardEligible===true?run.entryDay:undefined;
function pyramidEntryLedger(state,legacyDoublesDay){
 const canonical=state?.dailyEntries?.version===1?state.dailyEntries:null;
 const oldDay=state?.dailyEntry?.day;
 if(canonical&&(!oldDay||oldDay===canonical.solo?.day||oldDay===canonical.doubles?.day))return canonical;
 const doublesDay=latestPyramidDay(canonical?.doubles?.day,legacyDoublesDay,earnedEntryDay(state?.coopRecords?.lastRun));
 const soloDay=latestPyramidDay(canonical?.solo?.day,oldDay!==doublesDay?oldDay:undefined,state?.free?.day,earnedEntryDay(state?.run),earnedEntryDay(state?.lastRun));
 return {version:1,...(soloDay?{solo:{day:soloDay}}:{}),...(doublesDay?{doubles:{day:doublesDay}}:{})};
}
export function pyramidDailyEntry(p,now=Date.now(),mode="solo",legacyDoublesDay){
 if(mode!=="solo"&&mode!=="doubles")throw Error("Unknown Pyramid daily mode.");
 const day=gameDay(now),state=p.tower?.pyramid,ledger=pyramidEntryLedger(state,legacyDoublesDay);
 const used=ledger[mode]?.day===day;
 return {day,used,eligible:!used,resetAt:nextReset(now)};
}
export function markPyramidDailyEntry(p,mode,now=Date.now(),legacyDoublesDay){
 const state=pyramidOf(p),day=gameDay(now),ledger=pyramidEntryLedger(state,legacyDoublesDay);
 if(mode!=="solo"&&mode!=="doubles")throw Error("Unknown Pyramid daily mode.");
 state.dailyEntries={...ledger,[mode]:{day}};
 // The legacy alias remains a conservative same-day marker if an older
 // server is restored. The versioned mode ledger is the authority here;
 // older app clients receive the correct mode via pyramidAccess.
 state.dailyEntry={day};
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
  if(choice.memoryMove&&!row.startingLoadout?.includes(choice.memoryMove)&&row.memories.some(m=>m.move===choice.memoryMove&&m.unlocked))out.memoryMove=choice.memoryMove;
  if(!row.startingLoadout&&choice.starterMove&&row.starterTechniques.some(m=>m.move===choice.starterMove&&m.unlocked)&&choice.starterMove!==out.memoryMove&&(row.startingMoves.length<4||row.startingMoves.includes(choice.starterReplace))){out.starterMove=choice.starterMove;if(row.startingMoves.length>=4)out.starterReplace=choice.starterReplace;}
  if(Object.keys(out).length)choices[name]=out;
 }
 return {species:[...species],choices};
}
export function pyramidAccess(p,now=Date.now(),{mode="solo",legacyDoublesDay}={}) {
 const collection=pyramidCollectionView(p),relicJournal=pyramidRelicJournal(p),starterKits=pyramidStarterKitView(p,collection,relicJournal);
 const starterKit=starterKits.filter(k=>k.unlocked).at(-1)||starterKits[0];
 const expeditionStarterKits=starterKits.map(pyramidExpeditionKit),expeditionStarterKit=pyramidExpeditionKit(starterKit),expeditionRelicJournal=relicJournal.map(relic=>expeditionRelic({expeditionVersion:1},relic));
 const dailyEntry=pyramidDailyEntry(p,now,mode,legacyDoublesDay),entryTickets=!p.simulated&&dailyEntry.eligible?1:0,active=p.tower?.pyramid?.run;
 return {...(active?{run:{...active,heldStash:{...(active.heldStash||{})}}}:{}),lootVersion:1,ascensionVersion:PYRAMID_ASCENSION_VERSION,expeditionVersion:PYRAMID_EXPEDITION_VERSION,masteryVersion:PYRAMID_FULL_MASTERY_VERSION,startingLoadoutVersion:PYRAMID_STARTING_LOADOUT_VERSION,startSupplies:starterKit.supplies,starterKitVersion:PYRAMID_STARTER_KIT_VERSION,starterKits,starterKit,relicJournal,relicMilestones:pyramidRelicMilestoneView(p),relicDropCount:pyramidRelicDropPool(p).length,expeditionStarterKits,expeditionStarterKit,expeditionRelicJournal,lastStarterTeam:lastStarterTeam(p,collection),collectionVersion:PYRAMID_COLLECTION_VERSION,collection,dailySeedVersion:PYRAMID_DAILY_SEED_VERSION,dailyModesVersion:1,dailyMode:mode,dailyEntry,doublesDailyEntry:pyramidDailyEntry(p,now,"doubles",legacyDoublesDay),rewardDraftVersion:PYRAMID_REWARD_DRAFT_VERSION,unlocked:pyramidUnlocked(p),freeToday:entryTickets===0,entryTickets,canAffordEntry:entryTickets===0||p.tickets>=entryTickets,bpLeft:bpLeftToday(p,now)};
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
  const starterTechniques=pyramidStarterTechniques(species,clean),startingMoves=naturalMoves(species,5);
  const starterRow={...clean,rank,memories};
  const startingLoadout=validStartingLoadout(species,starterRow,row.startingLoadout)?[...row.startingLoadout]:null;
  return {...clean,...(typeof row.nickname==="string"&&row.nickname?{nickname:row.nickname}:{}),rank,iv:Math.min(31,11+2*rank),natures,abilities,memories,starterTechniques,startingMoves,starterTechniqueProgress:starterTechniqueProgress(clean),startingLoadoutVersion:PYRAMID_STARTING_LOADOUT_VERSION,startingLoadoutRevision:safeCount(row.startingLoadoutRevision),...(startingLoadout?{startingLoadout}:{})};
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
  return [...names].map(species=>{
    const row=masteryView(species,records[species]),old=p.tower?.pyramid?.lastStarterTeam?.choices?.[species];
    if(!row.startingLoadout&&old?.starterMove){const legacy=legacyStartingLoadout(species,row,old);if(legacy.includes(old.starterMove))row.legacyStartingLoadout=legacy;}
    return row;
  }).sort((a,b)=>speciesData(a.species).id.localeCompare(speciesData(b.species).id));
}
function migrateLegacyStartingLoadouts(p,collection=pyramidCollectionView(p)){
  const legacy=collection.filter(m=>!m.startingLoadout&&m.legacyStartingLoadout);
  if(!legacy.length)return;
  const records=collectionRecords(p);
  for(const row of legacy)records[row.species].startingLoadout=[...row.legacyStartingLoadout];
}
// Independent per-family preference; no run, ticket, BP or main Collection
// write. Validation precedes record allocation and handles stale app tabs.
export function savePyramidStartingLoadout(p,body){
  if(!pyramidUnlocked(p))throw Error("Defeat the Sinnoh Champion to unlock the Pyramid.");
  if(!body||typeof body.species!=="string")throw Error("Choose an unlocked Pyramid family.");
  const row=pyramidCollectionView(p).find(m=>m.species===body.species);
  if(!row)throw Error("Choose an unlocked Pyramid family.");
  if(!Number.isSafeInteger(body.revision)||body.revision!==row.startingLoadoutRevision)throw Error("This starting moveset has changed. Reopen the family and try again.");
  if(!validStartingLoadout(row.species,row,body.moves))throw Error("Choose one to four different unlocked base-form level-up moves.");
  migrateLegacyStartingLoadouts(p);
  const record=collectionRecords(p)[row.species];
  record.startingLoadout=[...body.moves];
  record.startingLoadoutRevision=row.startingLoadoutRevision+1;
  // Leave nature/ability and prior memory selections intact except a newly
  // equipped move cannot also be selected as a later remembered move.
  const previous=p.tower?.pyramid?.lastStarterTeam?.choices?.[row.species];
  if(previous){delete previous.starterMove;delete previous.starterReplace;if(body.moves.includes(previous.memoryMove))delete previous.memoryMove;}
  return record;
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
function recordMasteryDamage(p,run,b,side="p1"){
  if(run.collectionVersion!==PYRAMID_COLLECTION_VERSION||b.rivalsBreakdown?.hpUnit!=="hp")return;
  const records=collectionRecords(p),countedMemories=new Set();
  for(const mon of b[side].pokemon){
    const member=run.team.find(m=>m.id===mon.set.rivalsId),species=member?.masterySpecies;
    const row=b.rivalsBreakdown.rows[mon.rivalsBreakdownId];
    if(!species||!Object.hasOwn(records,species)||row?.side!==side)continue;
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
    if(!total.starterTechniqueAnnounced&&starterTechniqueProgress(total).unlocked){
      const options=pyramidStarterTechniques(species,total);
      if(options.length){total.starterTechniqueAnnounced=true;(reward.starterTechniqueUnlocks??=[]).push({species,kind:"starterTechnique",value:"starterTechnique",label:options.map(m=>m.name).join(", ")});}
    }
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
  reward.memoryOffers=pyramidRoster(run).filter(m=>m.hp>0&&m.memoryMove&&!m.memoryLearned&&!m.moves.some(x=>x.id===m.memoryMove)).flatMap(m=>{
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
  daycare:{label:"Day Care",description:"Train a reserve, learn a move, or restore one Pokémon"},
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
      return {id:`${offset+depth}-1-lane-${column}`,kind,...draftBranchDefs[kind],...(kind==="event"&&run.eventVersion===1?{label:"Mystery event",description:"An unexpected discovery, helpful encounter or hazard"}:{}),floor:offset+depth,room:1,column,nextIds:[],...(kind==="champion"?{label:championName(offset+depth,run)}:{})};
    });
    if(depth===shopRow||depth===restRow){
      const i=rand(row.length),kind=depth===shopRow?"supply":"recovery";
      row[i]={...row[i],kind,...draftBranchDefs[kind]};
      // Preserve at least one combat option on these economy/recovery levels.
      if(!row.some(n=>["wild","trainer","elite"].includes(n.kind))){const j=(i+1)%row.length;row[j]={...row[j],kind:"trainer",...draftBranchDefs.trainer};}
    }
    rooms.push(row);
  }
  // Opted-in expeditions get one optional Day Care per Act, sometimes
  // another. Do not replace the required combat rows, shops, or recovery.
  // Its own stream keeps ordinary map categories and edge RNG unchanged.
  if(run.expeditionVersion===1){
    const dcRandom=rng((p.pyramidPrivate.seed^Math.imul(act,0x1c56b571)^0x24e3e711)>>>0);
    const available=rooms.map((row,i)=>i+1).filter(depth=>offset+depth>=3&&depth<=9&&depth!==shopRow&&depth!==restRow&&!combatRows.has(depth));
    const count=available.length>1&&dcRandom(10)<3?2:1;
    for(let i=0;i<count&&available.length;i++){
      const depth=available.splice(dcRandom(available.length),1)[0],row=rooms[depth-1];
      const noncombat=row.filter(n=>["event","supply","recovery"].includes(n.kind));
      const candidates=noncombat.length?noncombat:row;
      const target=candidates[dcRandom(candidates.length)],index=row.indexOf(target);
      row[index]={...target,kind:"daycare",...draftBranchDefs.daycare};
    }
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
// A cleared connected floor can display its exact saved destinations before
// committing the ascent. Never infer a new Act, unrelated node or old route.
export function pyramidNextFloorNodes(run){
  if(!run?.rewardDraft||run.phase!=="reward"||run.cleared!==run.floor||run.floor>=30||pyramidActFloor(run.floor)===10||run.map?.act!==run.act||!Array.isArray(run.map.nodes)||!Array.isArray(run.map.visited))return [];
  const last=run.map.nodes.find(n=>n.id===run.map.visited.at(-1));
  if(!last||last.floor!==run.floor||run.selected?.id!==last.id)return [];
  return run.map.nodes.filter(n=>n.floor===run.floor+1&&last.nextIds?.includes(n.id)&&!run.map.visited.includes(n.id));
}
// Validate the destination against the currently persisted path before
// advancing. One authenticated request then performs the existing two
// mutations and is saved only once by the server; no intermediate route write.
export function pyramidAscendToRoom(p,run,body,now=Date.now()){
  const node=pyramidNextFloorNodes(run).find(n=>n.id===body.nodeId);
  if(!node)throw Error("Choose a connected room on the next floor.");
  if(!pyramidLineupReady(run))throw Error("Choose healthy reserves for the active lineup before ascending.");
  if(run.reward?.draftPending||run.reward?.draftOffers?.length||run.reward?.catch||run.reward?.recruit)throw Error("Resolve the encounter reward before ascending.");
  if(run.reward?.evolutionMoveOffers?.some(o=>o.moves?.length&&pyramidRoster(run).some(m=>m.id===o.targetId&&m.species===o.to)))throw Error("Choose or skip the evolution move before ascending.");
  if(node.kind==="daycare"&&run.expeditionVersion!==1)throw Error("Day Care is unavailable for this expedition.");
  if(!["supply","event","recovery","daycare"].includes(node.kind)){
    if(!run.team.some(m=>m.hp>0&&(!body.lead||m.id===body.lead)))throw Error("Choose a healthy active Pokémon to lead.");
  }
  pyramidAction(p,{...body,action:"descend"},now);
  return pyramidBattleSetup(p,run,node.id,body.lead,now);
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
  return kinds.map(kind=>({id:`${run.floor}-${run.room}-${kind}`,kind,...branchDefs[kind],...(kind==="champion"?{label:championName(run.floor,run)}:{})}));
}
function record(run,message,detail){run.history.push({floor:run.floor,room:run.room,text:message,...(detail?{detail:JSON.parse(JSON.stringify(detail))}:{})});}
const logMon=m=>m&&({species:m.species,name:m.nickname||m.name,form:m.form,gender:m.gender,shiny:!!m.shiny});
const rewardLogDetail=(receipt,target)=>({kind:"reward",reward:{id:receipt.id,kind:receipt.kind,label:receipt.label,item:receipt.item,move:receipt.move,quantity:receipt.quantity,targetName:receipt.targetName,target:logMon(target),stashed:receipt.stashed,replacedItem:receipt.replacedItem,xpGained:receipt.xpGained,levelBefore:receipt.levelBefore,levelAfter:receipt.levelAfter,hpRestored:receipt.hpRestored,ppRestored:receipt.ppRestored,replace:receipt.replace,supplies:receipt.supplies,statusCured:receipt.statusCured}});
function preserveCurrentRewardLog(run){
 const receipt=run.reward?.draftClaimed;
 if(!receipt||run.history.some(r=>r.floor===run.floor&&r.room===run.room&&r.detail?.kind==="reward"&&r.detail.reward?.id===receipt.id))return;
 const target=pyramidRoster(run).find(m=>m.id===receipt.targetId);
 const detail=rewardLogDetail(receipt,target),text=`Chose reward: ${receipt.label}.`;
 const prior=run.history.findLast(r=>r.floor===run.floor&&r.room===run.room&&r.text===text);
 if(prior)prior.detail=JSON.parse(JSON.stringify(detail));else record(run,text,detail);
}
function syncAct(run){run.act=pyramidAct(run.floor);run.actFloor=pyramidActFloor(run.floor);}
function refreshRoute(p,run) { syncAct(run);run.phase="route";run.reward=null;run.selected=null;run.nodes=route(p,run);run.boonOffers=[]; }
function beginAct(p,run){
  syncAct(run);
  // Deal a private seeded permutation once across all three Acts: neither
  // chosen nor unchosen offers can repeat, and reloading cannot reroll them.
  const deck=(run.boonDeckVersion===1?PYRAMID_EXPANDED_BOONS:PYRAMID_BOONS).map(boon=>({...expeditionBoon(run,boon)})),rand=rng((p.pyramidPrivate.seed^0x7fa5c0de)>>>0);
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
const hasOtherRun=p=>p.tournament?.run||p.gymRun?.active||p.leagueRun?.active||p.encounter;
export function startPyramid(p,body,seed,now=Date.now(),{mode="solo",legacyDoublesDay}={}) {
  if(!pyramidUnlocked(p))throw Error("Become Sinnoh Champion first.");
  if(hasOtherRun(p)||p.tower?.pyramid?.run)throw Error("Finish your current run or encounter first.");
  if(body?.startingLoadoutVersion!==undefined&&body.startingLoadoutVersion!==PYRAMID_STARTING_LOADOUT_VERSION)throw Error("Update the app to use this starting moveset.");
  if(body?.rewardDraft!==undefined&&body.rewardDraft!==PYRAMID_REWARD_DRAFT_VERSION)throw Error("Update the app to use this Pyramid reward mode.");
  const isCollection=body?.collectionSpecies!==undefined,newLoadout=body?.startingLoadoutVersion===PYRAMID_STARTING_LOADOUT_VERSION;
  if(body.expeditionVersion!==undefined&&(body.expeditionVersion!==1||!isCollection||body.rewardDraft!==1))throw Error("Update the app to start this expedition.");
  const newExpedition=body.expeditionVersion===1;
  if(body.lootVersion!==undefined&&(body.lootVersion!==1||!newExpedition))throw Error("Update the app to use this loot version.");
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
        if(!row||!choice||typeof choice!=="object"||Array.isArray(choice)||Object.keys(choice).some(k=>!["nature","abilitySlot","memoryMove","starterMove","starterReplace"].includes(k)))throw Error("Choose starter customizations only for your selected species.");
        const nature=choice.nature??"Hardy",abilitySlot=choice.abilitySlot??0,memoryMove=choice.memoryMove??null,starterMove=choice.starterMove??null,starterReplace=choice.starterReplace??null;
        if(!row.natures.includes(nature)||!row.abilities.some(a=>a.slot===abilitySlot&&a.available)||memoryMove!==null&&!row.memories.some(m=>m.move===memoryMove&&m.unlocked))throw Error("Choose only unlocked, legal starter mastery options.");
        if(starterMove!==null&&(!row.starterTechniques.some(m=>m.move===starterMove&&m.unlocked)||starterMove===memoryMove))throw Error("Choose only an unlocked starter technique distinct from the remembered move.");
        if(starterMove===null&&starterReplace!==null||starterMove!==null&&(row.startingMoves.length>=4?!row.startingMoves.includes(starterReplace):starterReplace!==null))throw Error("Choose which starting move to replace only if all four slots are occupied.");
        starterChoices[species]={nature,abilitySlot,memoryMove:row.startingLoadout?.includes(memoryMove)?null:memoryMove,...(!row.startingLoadout&&starterMove?{starterMove,...(starterReplace?{starterReplace}:{})}:{})};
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
    const reserved=frontierRosterProblem(p,ids,"pyramid");if(reserved)throw Error(reserved);
    builds=pickBuilds(p,ids,body.builds);
  }
  const startingFamilies=isCollection?owned.map(c=>earliestPyramidSpecies(c.species)).sort():null;
  const ascension=validatePyramidAscension(body,p.tower?.pyramid?.ascensions,startingFamilies);
  const daily=body.rewardDraft===PYRAMID_REWARD_DRAFT_VERSION;
  // An upgraded account cannot bypass one daily paid attempt by using an
  // older app to start legacy runs. Existing legacy runs remain resumable.
  if(!daily&&(p.tower?.pyramid?.dailyEntry||p.tower?.pyramid?.dailyEntries))throw Error("Update the app to start another Battle Pyramid run.");
  const entry=pyramidDailyEntry(p,now,mode,legacyDoublesDay);
  const starterProblem=daily&&entry.eligible&&pyramidRankedStarterProblem(owned);
  if(starterProblem)throw Error(starterProblem);
  const free=daily?!!p.simulated||!entry.eligible:pyramidFreeToday(p,now);
  if(!free&&!(p.tickets>=1))throw Error(daily?"You need 1 expedition ticket for today’s first Pyramid climb.":"You need 1 expedition ticket for another run today.");
  const id=`pyr-${now}-${crypto.randomUUID()}`;
  const rand=rng(seed);
  const team=owned.map((c,i)=>{
    if(isCollection){
      const choice=starterChoices[c.species]||{},source={species:c.species,nickname:c.nickname,nature:choice.nature||"Hardy",abilitySlot:choice.abilitySlot??0,ivs:Object.fromEntries(STAT_KEYS.map(k=>[k,c.iv]))};
      const mon=makeMon(source,c.species,5,`${id}-${i}`,rand,true);
      const savedMoves=c.startingLoadout||(newLoadout?c.legacyStartingLoadout:null);
      if(savedMoves){mon.moves=savedMoves.map(moveRow);mon.learned=mon.moves.map(m=>m.id);}
      else if(choice.starterMove){const move=moveRow(choice.starterMove);if(choice.starterReplace)mon.moves[mon.moves.findIndex(m=>m.id===choice.starterReplace)]=move;else mon.moves.push(move);if(!mon.learned.includes(move.id))mon.learned.push(move.id);mon.starterMove=move.id;}
      return {...mon,masterySpecies:c.species,...(c.nickname?{nickname:c.nickname}:{}),acquiredMoves:[],...(choice.memoryMove&&!mon.moves.some(m=>m.id===choice.memoryMove)?{memoryMove:choice.memoryMove}:{})};
    }
    const source=applyBuild(p,c,builds[c.id]),preview=pyramidEntryPreview(source);
    const choice=builds[c.id],buildId=typeof choice==="object"?choice.buildId:choice;
    const build=buildId?p.builds?.find(b=>b.id===buildId&&b.pokemonId===c.id):null;
    return {...makeMon(source,preview.species,preview.level,`${id}-${i}`,rand,true),sourceId:c.id,...(build?{sourceBuildId:build.id,sourceBuildName:build.name}:{})};
  });
  if(new Set(team.map(m=>m.species)).size!==3)throw Error("Choose three different evolutionary families.");
  const run={id,previousBest:pyramidOf(p).best||0,revision:1,startedAt:now,...(isCollection?{ascensionVersion:PYRAMID_ASCENSION_VERSION,ascension,startingFamilies}:{}),...(isCollection?{collectionVersion:PYRAMID_COLLECTION_VERSION,randomVersion:PYRAMID_RANDOM_VERSION,eliteVersion:1,eliteLeaders:[],progressionVersion:PYRAMID_PROGRESSION_VERSION,act1BalanceVersion:1,eventVersion:1,eventHistory:[],mastery:[],starterKit:selectedKit.id}:{}),...(daily?{rewardDraft:PYRAMID_REWARD_DRAFT_VERSION,entryDay:entry.day,rewardEligible:entry.eligible}:{}),floor:1,act:1,actFloor:1,room:1,cleared:0,clearedAct:0,champions:[],boons:[],boonOffers:[],boonUses:{},relics:[],phase:"boon",team,...(newExpedition?{...pyramidSeedProfile(seed),expeditionVersion:1,relicRewardVersion:1,boonDeckVersion:1,refinementVersion:1,...(body.lootVersion===1?{lootVersion:1}:{}),reserve:[]}:{}),nodes:[],reward:null,
    heldStash:{},supplies:{...(isCollection?(newExpedition?pyramidExpeditionKit(selectedKit).supplies:selectedKit.supplies):PYRAMID_START_SUPPLIES)},money:0,moneyEarned:0,moneySpent:0,bankedBP:0,pendingSecuredBP:0,unbankedBP:0,cappedBP:0,history:[]};
  const state=pyramidOf(p);
  if(isCollection){collectionRecords(p);if(newLoadout)migrateLegacyStartingLoadouts(p);}
  if(newExpedition){
    if(!Number.isSafeInteger(state.relicQualifiedClimbs))state.relicQualifiedClimbs=historicalRelicClimbs(state);
    run.relicDropPool=pyramidRelicDropPool(p,{legacy:!freshLoot(run)});
  }
  p.pyramidPrivate={seed:seed>>>0,floorLedger:{floor:1,complete:true,rooms:[]}};
  beginAct(p,run);
  if(daily){if(!free)p.tickets--;markPyramidDailyEntry(p,mode,now,legacyDoublesDay);}
  else if(!p.simulated){if(free)state.free={day:gameDay(now)};else p.tickets--;}
  state.run=run;
  if(isCollection)state.lastStarterTeam={species:owned.map(c=>c.species),choices:structuredClone(starterChoices)};
  return run;
}
export function requirePyramidRun(p,id,revision,expeditionVersion) {
  const run=p.tower?.pyramid?.run;
  if(!run||run.id!==id)throw Error("That Pyramid run is no longer active.");
  if(run.expeditionVersion===1&&expeditionVersion!==1)throw Error("Update the app to manage this expedition.");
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
const act1Balanced=run=>run.act1BalanceVersion===1&&run.floor<=10;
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
  const average=revisedExpedition(run)?expeditionAverageLevel(run):Math.round(run.team.reduce((sum,m)=>sum+m.level,0)/3);
  const act=pyramidAct(run.floor);
  const modern=slowProgression(run);
  const level=modern
    ?kind==="champion"?Math.min(runLevelCap(run),Math.max([20,38,60][act-1],average+(act===1?1:2))):
      Math.min(runLevelCap(run),Math.max(5,average+(kind==="elite"?1:-1)))
    :Math.min(PYRAMID_LEVEL_CAP,Math.max(5,average+(kind==="champion"?(run.rewardDraft?[1,3,5][act-1]:3+act):kind==="elite"?1:kind==="guardian"?2:-1)));
  // Wild encounters no longer share trainer species or attacking-move
  // selection. The separately seeded pool favors missing types/roles.
  if(kind==="wild"&&revisedExpedition(run)){
    const chosen=expeditionWildPick({run,level,rand,speciesList,stageMinimum,legendaryNames,totalStats,parents});
    if(chosen){
      const mon=makeMon(null,chosen.species.name,level,`${run.id}-foe-${run.floor}-${run.room}-0`,rand);
      mon.moves=expeditionWildMoves(mon.species,level,run.floor).map(moveRow);mon.learned=mon.moves.map(m=>m.id);
      return {foes:[mon],elite:null};
    }
  }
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
    const rank=kind==="wild"?0:pyramidAscensionRank(run.ascension);
    const enemyLevel=Math.min(100,level+pyramidAscensionLevelBonus(rank,run.floor));
    const mon=makeMon(null,s.name,enemyLevel,`${run.id}-foe-${run.floor}-${run.room}-${i}`,rand);
    if(rank){mon.ascensionEVs=Object.fromEntries(STAT_KEYS.map(k=>[k,pyramidAscensionEV(rank)]));mon.hp=mon.maxhp=maxhp(mon);refreshTraitView(mon);}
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
// The held-item bag is entirely run-local; its units are separate from
// consumable supplies and from equipped items. Legacy saved runs start empty.
const requirePyramidHeldItem=id=>{
 if(typeof id!=="string"||!Object.hasOwn(ITEMS,id)||ITEMS[id].kind!=="held")throw Error("Choose a valid run held item.");
 return id;
};
const heldQty=(run,id)=>{
 const count=run.heldStash?.[id];
 return Number.isSafeInteger(count)&&count>0?count:0;
};
export function addPyramidHeldItem(run,itemId,qty=1){
 requirePyramidHeldItem(itemId);
 const old=heldQty(run,itemId);
 if(!Number.isSafeInteger(qty)||qty<1||!Number.isSafeInteger(old+qty))throw Error("Choose a valid held item quantity.");
 (run.heldStash??={})[itemId]=old+qty;
 return old+qty;
}
function takePyramidHeldItem(run,id){
 requirePyramidHeldItem(id);
 const count=heldQty(run,id);
 if(!count)throw Error("That held item is not in your run Bag.");
 if(count===1)delete run.heldStash[id];else run.heldStash[id]=count-1;
}
function equipPyramidGrantedItem(run,target,id){
 requirePyramidHeldItem(id);
 if(target.item===id)throw Error("That Pokémon already holds this item.");
 const replaced=target.item||null;
 if(replaced)addPyramidHeldItem(run,replaced);
 target.item=id;
 return replaced;
}
function managePyramidHeldItem(run,body){
 const target=member(run,body.targetId);
 if(body.action==="heldUnequip"){
   if(!target.item)throw Error("That Pokémon has no held item.");
   const item=target.item;
   addPyramidHeldItem(run,item);target.item=null;
   record(run,`${ITEMS[item].name} returned to the Bag from ${target.name}.`);
 }else if(body.action==="heldEquip"){
   const item=requirePyramidHeldItem(body.item);
   if(!heldQty(run,item))throw Error("That held item is not in your run Bag.");
   equipPyramidGrantedItem(run,target,item);
   takePyramidHeldItem(run,item);
   record(run,`${target.name} equipped ${ITEMS[item].name} from the Bag.`);
 }else{
   const source=member(run,body.sourceId),item=requirePyramidHeldItem(body.item);
   if(source===target||source.item!==item)throw Error("Choose a different Pokémon holding that item.");
   equipPyramidGrantedItem(run,target,item);
   source.item=null;
   record(run,`${ITEMS[item].name} transferred from ${source.name} to ${target.name}.`);
 }
}
const traitSupplyNames={natureMint:"Nature Mint",abilityPill:"Ability Pill"};
export const pyramidFleeChance=(attempts,reduction=0)=>Math.max(5,Math.min(75,15*(Math.max(0,attempts)+1))-reduction)/100;
const fleeChance=(run,attempts)=>pyramidFleeChance(attempts,(hasBoon(run,"calming")?10:0)+(hasRelic(run,"relic-apricornCharm")?5:0)+(hasRelic(run,"relic-smokeTag")?10:0));
function addRelic(p,run,relic,source){
  if(!relicOf(relic.id)||hasRelic(run,relic.id))throw Error("You already have that Pyramid Relic.");
  (run.relics??=[]).push({...expeditionRelic(run,relicOf(relic.id)),rarity:relic.rarity||"common",source,floor:run.floor});
  const state=pyramidOf(p);state.relicJournal??={};state.relicJournal[relic.id]=Math.min(Number.MAX_SAFE_INTEGER,safeCount(state.relicJournal[relic.id])+1);
  record(run,`Gained Pyramid Relic: ${relic.label}.`,{kind:"relic",label:relic.label,icon:relicOf(relic.id).icon});
}
function relicOffers(p,run,kind,reward){
  // A new expedition finishes at the summit; all earlier major reward rules
  // remain unchanged. Do not retroactively remove a saved older offer.
  if(hasRefinements(run)&&kind==="champion"&&run.floor===PYRAMID_FLOORS)return;
  const all=unownedRelics(run);
  // The summit award is a permanent Journal discovery; never prune it by
  // future combat utility. Elsewhere keep enough unique options to honor the
  // two-Elite / three-Champion contract even on constrained late paths.
  const candidates=hasRefinements(run)&&run.floor<PYRAMID_FLOORS?reachableRelics(run,all):all;
  const minimum=run.relicRewardVersion===1&&kind==="champion"?3:2;
  const pool=[...candidates];
  if(pool.length<minimum)for(const relic of all)if(pool.length<minimum&&!pool.some(r=>r.id===relic.id))pool.push(relic);
  if(!pool.length)return;
  const rand=floorRandom(p,run,0x118d3779);
  // Three Champion offers on the first two Acts, and a 1-in-8 roll at every Mystery Event.
  // Saved b612 climbs still retain their original summit discovery.
  // Existing climbs retain their exact original seeded reward behavior.
  const expanded=run.relicRewardVersion===1;
  if(!(kind==="champion"&&(expanded||run.floor<PYRAMID_FLOORS)||kind==="elite"&&(run.rewardDraft||run.floor>=2&&rand(5)===0)||kind==="event"&&(expanded||run.floor>=3)&&rand(8)===0))return;
  const offers=[],limit=expanded&&kind==="champion"?3:2;
  if(hasRefinements(run)&&kind==="elite"&&run.floor===29){
    const finalBattle=pool.filter(r=>["relic-championWard","relic-desperateFeather"].includes(r.id));
    if(finalBattle.length){
      const pick=finalBattle[rand(finalBattle.length)];
      offers.push({...pick});pool.splice(pool.indexOf(pick),1);
    }
  }
  while(offers.length<limit&&pool.length){
    // Imported legacy runs preserve their original seeded eight-item draws.
    const weights=pyramidRarityWeights(run.floor,kind,run);
    if(hasRefinements(run)&&kind==="elite"&&run.eliteCommonPair&&offers.length===1&&offers[0].rarity==="common"&&pool.some(r=>r.rarity!=="common"))weights.common=0;
    const index=run.collectionVersion?weightedRelicIndex(rand,pool,weights):rand(pool.length);
    const pick=pool.splice(index,1)[0];offers.push({...pick});
  }
  if(hasRefinements(run)&&kind==="elite")run.eliteCommonPair=offers.every(o=>o.rarity==="common");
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
function expeditionReviveSupply(run){
  return spendRevivalOpportunity(run,()=>{if((run.supplies.revive||0)>=9)return false;supply(run,"revive");return true;});
}
function expeditionReviveFallen(run){
  return spendRevivalOpportunity(run,()=>{
    const fallen=[...run.team,...(run.reserve||[])].find(m=>m.hp<=0);if(!fallen)return false;
    fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*(hasRelic(run,"relic-firstAidBadge") ? .5 : .25)));fallen.status="";fallen.sleepTime=0;
    return fallen;
  });
}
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
  greatBall:{label:"Great Ball",price:100},ultraBall:{label:"Ultra Ball",price:160},
  superpotion:{label:"Super Potion",price:150},hyperpotion:{label:"Hyper Potion",price:250},maxpotion:{label:"Max Potion",price:360},maxether:{label:"Max Ether",price:210},
};
function openSupplyShop(p,run){
  const rand=floorRandom(p,run,0x5a77b12e),items=[];
  const discount=(hasBoon(run,"merchant")?15:0)+(hasRelic(run,"relic-merchantToken")?10:0);
  const add=(id,stock,relic=null,held=null)=>{
    const base=relic?{label:relic.label,price:700}:held||SHOP_BASE[id];
    const listPrice=Math.ceil(base.price*(100+8*(run.floor-1)+20*(pyramidAct(run.floor)-1))/500)*5;
    const specialized=(!relic&&["ball","potion"].includes(id)&&hasRelic(run,"relic-bargainTicket")?10:0)+(!relic&&(revisedExpedition(run)?["potion","ether","antidote"].includes(id):id==="revive")&&hasRelic(run,"relic-stockLedger")?15:0);
    const boonDiscount=!relic&&["potion","ether","antidote"].includes(id)&&hasNewBoon(run,"pocketTrader")?20:0;
    const price=Math.ceil(listPrice*(100-Math.min(40,discount+specialized+boonDiscount))/100);
    items.push({id,label:base.label,price,stock,...(price!==listPrice?{listPrice}: {}),...(relic?{kind:"relic",description:relic.description,icon:relic.icon,rarity:relic.rarity}:held?{kind:"held",rarity:held.rarity}:{}),...(held?.service?{kind:held.service,targets:held.targets,description:held.description}:{})});
  };
  if(hasRefinements(run)&&revisedExpedition(run)){
    // A shop always covers basic healing and catching, with at least one
    // additional utility. Optional goods and quantities rotate independently.
    // Store the unmodified assortment fingerprint (not remaining quantities)
    // so two consecutive shops never display identical rolled inventory.
    const roll=()=>{
      const rows=[["ball",1+rand(5)],["potion",2+rand(3)]],utility=rand(5);
      if(utility!==0)rows.push(["ether",1+rand(3)]);
      if(utility!==1)rows.push(["antidote",1+rand(3)]);
      if(run.floor>=2&&rand(2)===0)rows.push(["evolutionToken",1]);
      if(run.floor>=2&&rand(4)===0)rows.push([rand(2)===0?"natureMint":"abilityPill",1]);
      if(freshLoot(run)){
        const act=pyramidAct(run.floor);
        if(run.floor>=7&&rand(100)<[10,25,40][act-1])rows.push(["ultraBall",1+rand(2)]);
        else if(run.floor>=3&&rand(100)<45)rows.push(["greatBall",1+rand(3)]);
        if(act===3&&rand(100)<10)rows.push(["maxpotion",1]);
        else if(run.floor>=5&&rand(100)<[10,25,40][act-1])rows.push(["hyperpotion",1]);
        else if(rand(100)<40)rows.push(["superpotion",1+rand(2)]);
        if(run.floor>=5&&rand(100)<[12,25,35][act-1])rows.push(["maxether",1]);
        if(rand(100)<[30,45,55][act-1]){
          const candidates=(run.floor>=5?heldBasic.concat(heldAdvanced):heldBasic);
          if(candidates.length){const tier=weightedTier(rand,pyramidRarityWeights(run.floor,"trainer",run),candidates.map(item=>draftRarity({kind:"held",item})));const pool=candidates.filter(item=>draftRarity({kind:"held",item})===tier);rows.push([pool[rand(pool.length)],1,"held"]);}
        }
        // Paid services provide a meaningful alternative to buying all supplies.
        // A service is committed once for one targeted expedition member.
        const cap=runLevelCap(run),members=pyramidRoster(run).filter(m=>m.hp>0);
        if(run.floor>=3&&members.some(m=>m.level<cap)&&rand(100)<[45,60,65][act-1])rows.push(["shopTraining",1,"training"]);
        if(run.floor>=3&&members.some(m=>daycareLegalMoves(run,m).length)&&rand(100)<[45,55,65][act-1])rows.push(["shopTutor",1,"tutor"]);
      }
      return rows;
    };
    const fingerprint=rows=>rows.map(([id,stock])=>id+":"+stock).join("|");
    let rows=roll();
    for(let attempt=0;attempt<8&&fingerprint(rows)===run.lastShopAssortment;attempt++)rows=roll();
    // Total guarantee, even if a deterministic stream repeats every reroll.
    if(fingerprint(rows)===run.lastShopAssortment)rows[0][1]=rows[0][1]%5+1;
    run.lastShopAssortment=fingerprint(rows);
    for(const [id,stock,kind] of rows){
      const rarity=kind==="held"?draftRarity({kind,item:id}):null;
      let special=kind==="held"?{label:ITEMS[id]?.name||id,price:{common:450,uncommon:650,rare:900}[rarity],rarity}:null;
      if(kind==="training"){
        const levels=pyramidAct(run.floor)===1?1:2,cap=runLevelCap(run);
        special={service:kind,label:"Training session",price:550,description:`Train one living Pokémon up to ${levels} level${levels===1?"":"s"}, within the current floor cap.`,targets:pyramidRoster(run).filter(m=>m.hp>0&&m.level<cap).map(m=>({id:m.id,levelBefore:m.level,levelAfter:Math.min(cap,m.level+levels)}))};
      }
      if(kind==="tutor"){
        const randTutor=floorRandom(p,run,0x9d36ee21);
        special={service:kind,label:"Move Tutor",price:650,description:"Teach one offered legal move to a living Pokémon. Choose a move to replace if all four slots are filled.",targets:pyramidRoster(run).filter(m=>m.hp>0).flatMap(m=>{const pool=daycareLegalMoves(run,m);if(!pool.length)return [];const scored=pool.map(id=>({id,score:upgradeScore(m,id)})).sort((a,b)=>b.score-a.score),chosen=[];if(scored[0].score>0)chosen.push(scored[0].id);const rest=pool.filter(id=>!chosen.includes(id));while(chosen.length<3&&rest.length)chosen.push(rest.splice(randTutor(rest.length),1)[0]);return [{id:m.id,moves:chosen}];})};
      }
      add(id,stock+(id==="ball"&&hasRelic(run,"relic-traderBadge")?1:0),null,special);
    }
  }else{
    add("ball",2+rand(3)+(hasRelic(run,"relic-traderBadge")?1:0));add("potion",2+rand(2));add("ether",1+rand(2));add("antidote",1+rand(2));if(!revisedExpedition(run))add("revive",1);
    if(run.floor>=2){
      add("evolutionToken",1);
      if(rand(3)===0)add(rand(2)===0?"natureMint":"abilityPill",1);
    }
  }
  const relicRand=floorRandom(p,run,0xe47251ae),pool=unownedRelics(run);
  if(!run.rewardDraft&&run.floor>=3&&pool.length&&relicRand(6)===0){const relic=pool[relicRand(pool.length)];add(relic.id,1,relic);}
  return {items};
}
// PREVIEW STASH HELPER (integration patch omits; supplied by stash agent)
// END PREVIEW STASH HELPER
function shopPurchase(p,run,body){
  const row=run.reward?.shop?.items.find(item=>item.id===body.item);
  const qty=body.quantity===undefined?1:body.quantity;
  const relic=row?.kind==="relic"?relicOf(row.id):null;
  const held=row?.kind==="held"&&freshLoot(run);
  const service=freshLoot(run)&&["training","tutor"].includes(row?.kind);
  if(!row||(!relic&&!held&&!service&&!Object.hasOwn(SHOP_BASE,row.id)))throw Error("That item is not in this Supply Shop.");
  if(!Number.isSafeInteger(qty)||qty<1||qty>row.stock)throw Error("Choose a quantity available in this shop.");
  if(relic){if(qty!==1||hasRelic(run,relic.id))throw Error("You can carry only one of each Pyramid Relic.");}
  const target=service?member(run,body.targetId):null,offer=service?row.targets.find(x=>x.id===target.id):null;
  if((held||service)&&qty!==1)throw Error("Choose one purchase.");
  if(service&&(!offer||target.hp<=0))throw Error("Choose an eligible living Pokémon.");
  if(row.kind==="training"&&(target.level!==offer.levelBefore||offer.levelAfter>runLevelCap(run)||offer.levelAfter<=target.level))throw Error("That training is no longer available.");
  if(row.kind==="tutor"&&(!offer.moves.includes(body.move)||!daycareLegalMoves(run,target).includes(body.move)||target.moves.length>=4&&!target.moves.some(x=>x.id===body.replace)))throw Error("Choose an offered legal move and replacement if needed.");
  if(!held&&!relic&&!service&&(run.supplies[row.id]||0)+qty>9)throw Error("Your run bag can hold at most 9 of each supply.");
  const total=row.price*qty;
  if(!Number.isSafeInteger(total)||total<=0||(run.money||0)<total)throw Error("Not enough run Pokédollars.");
  if(held)addPyramidHeldItem(run,row.id,qty);
  run.money-=total;run.moneySpent=(run.moneySpent||0)+total;row.stock-=qty;
  if(relic)addRelic(p,run,{...relic,rarity:row.rarity||"common"},"shop");
  else if(row.kind==="training"){
    const old=target.level,oldMax=target.maxhp,gain=totalExperience(target.species,offer.levelAfter)-totalExperience(target.species,old);
    target.level=offer.levelAfter;target.earnedXP+=gain;target.maxhp=maxhp(target);target.hp=Math.min(target.maxhp,target.hp+Math.max(0,target.maxhp-oldMax));refreshTraitView(target);
    autoEvolveAfterGrowth(run,run.reward,new Set([target.id]));
    record(run,`Training: ${target.name} Lv. ${old} → ${target.level}.`,{kind:"growth",mon:logMon(target),level:target.level,xp:gain});
  }else if(row.kind==="tutor"){
    if(target.moves.length>=4)target.moves[target.moves.findIndex(x=>x.id===body.replace)]=moveRow(body.move);
    else target.moves.push(moveRow(body.move));
    if(!target.learned.includes(body.move))target.learned.push(body.move);
    if(!target.acquiredMoves?.includes(body.move))(target.acquiredMoves??=[]).push(body.move);
    record(run,`Move Tutor: ${target.name} learned ${catalog.moves[body.move].name}.`,{kind:"reward",reward:{kind:"move",label:catalog.moves[body.move].name,move:body.move,targetName:target.name,target:logMon(target),replace:body.replace}});
  }else if(!held&&!relic)supply(run,row.id,qty);
  if(freshLoot(run)&&hasRelic(run,"relic-marketLedger")&&["potion","superpotion","hyperpotion","maxpotion","ether","maxether","antidote"].includes(row.id)&&!run.reward.shop.ledgerUsed){
    run.reward.shop.ledgerUsed=true;if((run.supplies.antidote||0)<9){supply(run,"antidote");noteRelic(run,"marketLedger","+1 Status Cure");record(run,"Market Ledger found a Status Cure.");}
  }
  record(run,`Bought ${qty} × ${row.label} for ₽${total}.`,{kind:"purchase",item:row.id,icon:row.icon,label:row.label,quantity:qty,cost:total,target:logMon(target),service:service?row.kind:undefined});
  evolveOffers(run,run.reward);
}

function growth(run,kind,reward) {
  // New climbs have a slower depth curve. A small catch-up bonus makes
  // strategically chosen recovery/shop rooms viable without awarding XP for
  // noncombat or letting a single draft skip an Act's level ceiling.
  const step=(slowProgression(run)?(kind==="wild"?2:3):run.rewardDraft?(kind==="elite"||kind==="champion"?6:kind==="trainer"?5:4):(kind==="elite"||kind==="champion"?3:kind==="guardian"||kind==="trainer"?2:1))+(isBoss(kind)&&hasBoon(run,"scholar")?1:0)+(kind==="elite"&&hasRelic(run,"relic-oakJournal")?1:0);
  const cap=runLevelCap(run);
  const scholar=kind==="trainer"&&hasRelic(run,"relic-fieldScholar")?run.team.filter(m=>m.hp>0).sort((a,b)=>a.level-b.level)[0]:null;
  for(const m of pyramidRoster(run)){
    if(m.hp<=0)continue;
    const old=m.level,catchUp=slowProgression(run)?Math.min(2,Math.max(0,cap-old-step-2)):0;
    let newLevel=Math.max(old,Math.min(cap,old+step+catchUp+(m===scholar?1:0)));
    if(newLevel===old)continue;
    let gain=totalExperience(m.species,newLevel)-totalExperience(m.species,old);
    if(run.expeditionVersion===1){
      const base=totalExperience(m.species,old),carry=Math.max(0,Math.min(m.experienceCarry||0,totalExperience(m.species,old+1)-base-1));
      if(!run.team.includes(m))gain=Math.floor(gain*(hasNewBoon(run,"reserveTutor") ? .65 : .5));
      gain=Math.max(0,Math.min(gain,totalExperience(m.species,cap)-base-carry));
      const absolute=base+carry+gain;newLevel=old;
      while(newLevel<cap&&totalExperience(m.species,newLevel+1)<=absolute)newLevel++;
      m.experienceCarry=absolute-totalExperience(m.species,newLevel);
    }
    m.earnedXP+=gain;
    m.level=newLevel;
    const next=maxhp(m);
    m.hp=Math.min(next,m.hp+Math.max(0,next-m.maxhp));m.maxhp=next;refreshTraitView(m);
    for(const {move,level} of naturals(m.species))if(level>old&&level<=newLevel&&!m.learned.includes(move)&&catalog.moves[move]){
      m.learned.push(move);
      if(!run.rewardDraft)reward.moves.push({id:m.id,move});
    }
    record(run,`${m.name} grew to Lv. ${m.level} (+${gain} XP).`,{kind:"growth",mon:logMon(m),level:m.level,xp:gain});
  }
}
const supplyRarity=Object.freeze({revive:"uncommon",evolutionToken:"uncommon",natureMint:"rare",abilityPill:"rare",greatBall:"uncommon",superpotion:"uncommon",ultraBall:"rare",hyperpotion:"rare",maxpotion:"rare",maxether:"rare",maxrevive:"rare"});
const rareHeld=new Set(["leftovers","lifeorb","choicescarf","choiceband","choicespecs","focussash"]);
const uncommonHeld=new Set(["sitrusberry","lumberry","shellbell","expertbelt","scopelens","wiseglasses","muscleband","lightclay"]);
const rareMoves=new Set(["dragonrage","sonicboom","fissure","guillotine","horndrill","sheercold","swordsdance","dragondance","nastyplot","calmmind","bellydrum","recover","roost","slackoff","softboiled","milkdrink","rest","synthesis","moonlight","morningsun","substitute","spore"]);
const uncommonMoves=new Set(["agility","rockpolish","bulkup","curse","amnesia","barrier","irondefense","willowisp","thunderwave","toxic","hypnosis","sleeppowder","leechseed","protect","detect","lightscreen","reflect","trickroom","encore","taunt","stealthrock","spikes","toxicspikes","seismictoss","nightshade","counter","mirrorcoat"]);
function draftRarity(offer){
  if(offer.lootRarity)return offer.lootRarity;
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

// Run-only mentorship expands early reward pools beyond the sparse level-up
// table. Every listed attack must be a legal Gen IV TM/tutor move on the
// current form. The whitelist excludes fixed damage, OHKO, variable power,
// recoil/charge abuse and high-end attacks before their power tier.
const act1TutorAttacks=new Set([
 "waterpulse","gigadrain","shockwave","aerialace","swift","icywind","rocktomb","rocksmash","cut","mudslap",
 "magicalleaf","silverwind","ominouswind","ancientpower","chargebeam","pluck","psybeam","aircutter",
 "firepunch","icepunch","thunderpunch","brickbreak","rockslide","shadowclaw","secretpower","headbutt",
 "seedbomb","energyball","dragonclaw","xscissor","poisonjab","waterfall","zenheadbutt","darkpulse","ironhead",
 "signalbeam","drainpunch","shadowball","flashcannon","powergem",
 "steelwing","bugbite","bite"
]);
const mentorPowerLimit=floor=>floor<=2?50:floor<=5?60:floor<=8?75:80;
function act1MentorMoves(run,m,powerLimit=mentorPowerLimit(run.floor)){
  if(!act1Balanced(run)||m.hp<=0)return [];
  const s=dataOf(m),source=new Set([
    ...(s.gen3Learnable||[]).filter(e=>e.methods.includes("machine")||e.methods.includes("tutor")).map(e=>e.move),
    ...tutorMoveIds(m.species,m.form)
  ]);
  return [...source].filter(id=>act1TutorAttacks.has(id)&&catalog.moves[id]?.power>=35&&catalog.moves[id].power<=powerLimit);
}
// A catch should be a useful alternative immediately, not another Scratch-only
// bench warmer. Grant at most one legal curated Gen IV attack if natural
// attacks lack meaningful same-type damage. This bonus is run-only.
function recruitMoveIds(run,recruit){
  let moves=expeditionWildMoves(recruit.species,recruit.level,run.floor,{recruit:true});
  if(!moves.length)moves=recruit.moves.map(m=>m.id);
  const types=dataOf(recruit).types;
  const hasStab=moves.some(id=>{const m=catalog.moves[id];return m?.category!=="Status"&&m?.power>=35&&types.includes(m.type);});
  if(!hasStab&&run.floor<=10){
    const powerLimit=Math.max(55,mentorPowerLimit(run.floor));
    const score=id=>{const m=catalog.moves[id];const offense=m.category==="Physical"?dataOf(recruit).baseStats.atk:dataOf(recruit).baseStats.spa;return m.power*(m.accuracy||100)/100*(types.includes(m.type)?1.6:1)*(0.8+0.2*offense/Math.max(dataOf(recruit).baseStats.atk,dataOf(recruit).baseStats.spa,1));};
    const candidate=act1MentorMoves(run,recruit,powerLimit).filter(id=>!moves.includes(id)).sort((a,b)=>score(b)-score(a)||a.localeCompare(b))[0];
    if(candidate){
      const best=Math.max(0,...moves.filter(id=>catalog.moves[id]?.power>=35&&catalog.moves[id]?.category!=="Status").map(score));
      if(types.includes(catalog.moves[candidate].type)||score(candidate)>best+5)moves=[candidate,...moves.slice(0,3)];
    }
  }
  return moves.slice(0,4);
}
function draftLegalMoveIds(run,m){
  return [...new Set([...naturals(m.species).filter(row=>row.level<=m.level).map(row=>row.move),...act1MentorMoves(run,m)])];
}
function upgradeScore(m,id){
  const move=catalog.moves[id];if(!move||move.power<35||move.category==="Status")return 0;
  const types=dataOf(m).types;
  const score=id=>{
    const x=catalog.moves[id];if(!x||x.power<35||x.category==="Status")return 0;
    return x.power*(x.accuracy||100)/100*(types.includes(x.type)?1.5:1);
  };
  const bestType=Math.max(0,...m.moves.filter(x=>catalog.moves[x.id]?.type===move.type).map(x=>score(x.id)));
  const best=Math.max(0,...m.moves.map(x=>score(x.id)));
  const value=score(id);
  const gain=value-bestType;
  if(gain<12||value<35)return 0;
  // First, give under-equipped teammates a reliable attack, with a
  // same-type bonus. Then offer genuine coverage and damage improvements.
  return gain+Math.max(0,65-best)*1.1+(types.includes(move.type)?20:0)+(bestType===0&&move.type!=="Normal"?15:0);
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
  const finale=hasRefinements(run)&&run.floor===29;
  const ordinary=[!finale&&offerSupply("ball",major?3:2),offerSupply("potion",major?2:1),offerSupply("ether",major?2:1),offerSupply("antidote",1)];
  if(!revisedExpedition(run))ordinary.push(offerSupply("revive",1));
  if(run.floor>=3)ordinary.push(offerSupply("evolutionToken",1));
  if(major&&(!hasRefinements(run)||kind!=="champion")&&run.floor>=3&&rand(12)===0)ordinary.push(offerSupply(rand(2)===0?"natureMint":"abilityPill",1));
  if(freshLoot(run)){
    if(run.floor>=3&&!finale)ordinary.push(offerSupply("greatBall",major?2:1));
    if(run.floor>=4)ordinary.push(offerSupply("superpotion",1));
    if(run.floor>=11){ordinary.push(offerSupply("hyperpotion",1),offerSupply("maxether",1));if(!finale)ordinary.push(offerSupply("ultraBall",1));}
    if(run.floor>=21)ordinary.push(offerSupply("maxpotion",1));
  }
  const supplies=ordinary.filter(Boolean);if(supplies.length)pools.push(supplies);
  const held=(run.floor>=5||major?heldBasic.concat(heldAdvanced):heldBasic).map(item=>{
    const targets=pyramidRoster(run).filter(m=>m.item!==item).map(m=>m.id);
    return targets.length?{kind:"held",item,targets,label:ITEMS[item]?.name||item,description:"Equip a run Pokémon or store in the run Bag."}:null;
  }).filter(Boolean);if(held.length)pools.push(held);
  const levels=major?3:2,cap=runLevelCap(run);
  const targets=pyramidRoster(run).filter(m=>m.hp>0&&m.level<cap).map(m=>{
    const levelAfter=Math.min(cap,m.level+levels);
    return {id:m.id,levels:levelAfter-m.level,levelAfter,xp:totalExperience(m.species,levelAfter)-totalExperience(m.species,m.level)};
  });
  const trainingPool=targets.length?[{kind:"growth",levels,targets,label:`Training · up to +${levels} Lv.`,description:"Choose one living Pokémon for bonus run XP, up to this floor's level cap."}]:[];if(trainingPool.length)pools.push(trainingPool);
  const moves=pyramidRoster(run).filter(m=>!hasRefinements(run)||m.hp>0).flatMap(m=>draftLegalMoveIds(run,m).filter(move=>catalog.moves[move]&&!m.moves.some(x=>x.id===move)&&!run.reward?.memoryOffers?.some(o=>o.id===m.id&&o.move===move)).map(move=>({kind:"move",targetId:m.id,move,label:catalog.moves[move].name,description:`${m.name} can learn this legal ${act1MentorMoves(run,m).includes(move)?"TM/tutor ":""}move.`})));
  if(moves.length)pools.push(moves);
  const wounded=pyramidRoster(run).filter(m=>m.hp>0&&m.hp<m.maxhp).map(m=>m.id);
  if(wounded.length)pools.push([{kind:"heal",percent:major?50:35,targets:wounded,label:"Field recovery",description:`Restore ${major?50:35}% max HP to one injured Pokémon.`}]);
  const depleted=pyramidRoster(run).filter(m=>m.hp>0&&m.moves.some(x=>x.pp<x.maxpp)).map(m=>m.id);
  if(depleted.length)pools.push([{kind:"pp",quantity:major?3:2,targets:depleted,label:"Move reserve",description:`Restore ${major?3:2} PP to each known move on one Pokémon.`}]);
  if(freshLoot(run)){
    const roster=pyramidRoster(run).filter(m=>m.hp>0);
    if(wounded.length>=2)pools.push([{kind:"teamHeal",percent:major?20:12,lootRarity:"uncommon",label:"Camp rations",description:`Restore ${major?20:12}% max HP to each living Pokémon, including reserves.`}]);
    if(depleted.length>=2)pools.push([{kind:"teamPP",quantity:major?2:1,lootRarity:"uncommon",label:"Tactical reset",description:`Restore ${major?2:1} PP to every known move on each living Pokémon.`}]);
    const ill=roster.filter(m=>m.status).map(m=>m.id);
    if(ill.length)pools.push([{kind:"cleanse",percent:major?25:15,lootRarity:"common",targets:ill,label:"First aid",description:`Cure a status condition and restore ${major?25:15}% max HP to one living Pokémon.`}]);
    const both=wounded.filter(id=>depleted.includes(id));
    if(both.length)pools.push([{kind:"mend",percent:20,quantity:2,lootRarity:"uncommon",targets:both,label:"Second wind",description:"Restore 20% max HP and 2 PP to each known move on one Pokémon."}]);
    const kit=["potion","ether","antidote"].filter(id=>(run.supplies[id]||0)<9);
    if(kit.length===3)pools.push([{kind:"bundle",supplies:Object.fromEntries(kit.map(id=>[id,1])),lootRarity:"uncommon",label:"Field kit",description:"Add a Potion, Ether and Status Cure to your run bag."}]);
  }
  const quantity=major?180+run.floor*12:80+run.floor*8;
  if(!finale)pools.push([{kind:"money",quantity,label:`₽${quantity} bonus`,description:"Add bonus Pokédollars to your run-only wallet."}]);
  const offers=[];
  // Never teach a move automatically. If the living team has no varied
  // damaging option yet, reserve one early draft slot for a legal move it
  // can actually learn at its current level (if such a move exists).
  const variedAttack=id=>catalog.moves[id]?.power>0&&!["Normal","Fighting"].includes(catalog.moves[id].type);
  if(act1Balanced(run)&&run.floor<=4){
    const upgrades=moves.filter(o=>run.team.some(m=>m.id===o.targetId)).map(o=>({o,score:upgradeScore(run.team.find(m=>m.id===o.targetId),o.move)}))
      .filter(x=>{
        const member=run.team.find(m=>m.id===x.o.targetId);
        if(!(x.score>0&&member?.hp>0))return false;
        return !member.moves.some(({id})=>{
          const move=catalog.moves[id];
          return move?.power>=35&&(move.accuracy||100)>=85&&move.power*(dataOf(member).types.includes(move.type)?1.5:1)>=50;
        });
      });
    if(upgrades.length){
      const max=Math.max(...upgrades.map(x=>x.score));
      const good=upgrades.filter(x=>x.score>=max*.82);
      offers.push(good[rand(good.length)].o);
      pools.splice(pools.indexOf(moves),1);
    }
  }
  if(!offers.length&&run.floor<=4&&!run.team.some(m=>m.hp>0&&m.moves.some(x=>variedAttack(x.id)))){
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
  if(offers.some(o=>o.kind==="growth"))noteRelic(run,"studyLens","Training offered");
  if(offers.some(o=>o.kind==="move"))noteRelic(run,"moveArchive","Move offered");
  const weights=pyramidRarityWeights(run.floor,kind,run);
  while(offers.length<3&&pools.length){
    if(run.collectionVersion)offers.push(weightedDraftChoice(rand,pools,weights));
    else{const choices=pools.splice(rand(pools.length),1)[0];offers.push(choices[rand(choices.length)]);}
  }
  // On the last approach, money and balls have no use. If every supply
  // is capped and every move/HP/PP/level is full, add a second distinct held
  // item rather than make a dead option or mutate existing items.
  while(offers.length<3){
    const alternatives=held.filter(x=>!offers.some(o=>o.item===x.item));
    if(run.collectionVersion)offers.push(weightedDraftChoice(rand,[alternatives],weights));
    else offers.push(alternatives[rand(alternatives.length)]);
  }
  if(hasRefinements(run)){
    // Reserve a visible Champion card, independent of the rarity lottery.
    const roll=floorRandom(p,run,0x311c9347);
    if(kind==="champion"&&roll(20)===0){
      const traits=["natureMint","abilityPill"].filter(id=>id!=="abilityPill"||pyramidRoster(run).some(m=>m.hp>0&&dataOf(m).abilities.filter(Boolean).length>1))
        .map(id=>offerSupply(id,1)).filter(Boolean);
      const current=offers.findIndex(o=>o.kind==="supply");
      const index=current>=0?current:offers.findLastIndex(o=>!["move","growth"].includes(o.kind));
      if(traits.length&&index>=0)offers[index]=traits[roll(traits.length)];
    }
    // Preserve reserved move/training cards. Otherwise rescue a draft with
    // no immediate team benefit, even if the run wallet is already full.
    const fallback=pools.flat().find(o=>o.kind==="heal"&&pyramidRoster(run).some(m=>m.hp>0&&m.hp/m.maxhp<.65))||
      pools.flat().find(o=>o.kind==="pp"&&pyramidRoster(run).some(m=>m.hp>0&&m.moves.some(x=>x.pp===0)))||
      held.find(o=>o.item==="sitrusberry"&&pyramidRoster(run).some(m=>m.hp>0&&o.targets.includes(m.id)))||
      held.find(o=>o.item==="lumberry")||trainingPool[0];
    if(fallback&&!offers.some(o=>["growth","heal","pp","teamHeal","teamPP","cleanse","mend","bundle"].includes(o.kind)||
      ["potion","ether","revive","sitrusberry","lumberry","oranberry","leftovers","natureMint","abilityPill"].includes(o.item)||o.kind==="move"&&upgradeScore(pyramidRoster(run).find(m=>m.id===o.targetId),o.move)>0)){
      const same=offers.findIndex(o=>o.kind===fallback.kind);
      const replace=offers.findLastIndex(o=>!["move","growth"].includes(o.kind)&&!["abilityPill","natureMint"].includes(o.item));
      if(same>=0||replace>=0)offers[same>=0?same:replace]=fallback;
    }
  }
  return offers.map((offer,i)=>({...offer,rarity:draftRarity(offer),id:`${run.floor}-${run.room}-draft-${i+1}`}));
}
function resolveDraft(p,run,reward,body){
  if(!run.rewardDraft||!reward.draftOffers?.length||reward.draftClaimed||reward.draftSkipped)throw Error("There is no pending reward choice.");
  if(body.action==="draft"){
    const offer=reward.draftOffers.find(x=>x.id===body.offerId);
    if(!offer)throw Error("Choose one of the offered rewards.");
    let target,receipt={...offer,rarity:offer.rarity||"common"};
    if(offer.kind==="held"&&body.stash===true){
      if(body.targetId!=null)throw Error("Choose either a Pokémon or the run Bag.");
    }else if(["held","growth","heal","pp","move","cleanse","mend"].includes(offer.kind)){
      target=member(run,body.targetId||offer.targetId);
      const allowed=offer.targetId===target.id||offer.targets?.some(x=>(typeof x==="string"?x:x.id)===target.id);
      if(!allowed)throw Error("Choose an eligible Pokémon for this reward.");
      receipt={...receipt,targetId:target.id,targetName:target.name};
    }
    if(offer.kind==="supply"){
      if((run.supplies[offer.item]||0)+offer.quantity>9)throw Error("Your run bag cannot hold this reward.");
      supply(run,offer.item,offer.quantity);
    }else if(offer.kind==="held"){
      if(body.stash===true){
        addPyramidHeldItem(run,offer.item);receipt.stashed=true;
      }else{
        const replaced=equipPyramidGrantedItem(run,target,offer.item);
        if(replaced)receipt.replacedItem=replaced;
      }
    }else if(offer.kind==="growth"){
      const row=offer.targets.find(x=>x.id===target.id),before=target.level,oldMax=target.maxhp;
      if(target.hp<=0||row.levelAfter<=before||row.levelAfter>runLevelCap(run))throw Error("That Pokémon cannot gain these levels.");
      const gain=totalExperience(target.species,row.levelAfter)-totalExperience(target.species,before);
      target.level=row.levelAfter;target.earnedXP+=gain;
      target.maxhp=maxhp(target);target.hp=Math.min(target.maxhp,target.hp+Math.max(0,target.maxhp-oldMax));refreshTraitView(target);
      receipt={...receipt,levelBefore:before,levelAfter:target.level,xpGained:gain};
      autoEvolveAfterGrowth(run,reward,new Set([target.id]));
    }else if(offer.kind==="move"){
      if(target.moves.some(x=>x.id===offer.move)||!draftLegalMoveIds(run,target).includes(offer.move))throw Error("That move is no longer available.");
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
    }else if(["teamHeal","teamPP","cleanse","mend"].includes(offer.kind)){
      if(!freshLoot(run)||target&&target.hp<=0)throw Error("Choose a living Pokémon.");
      const list=target?[target]:pyramidRoster(run).filter(m=>m.hp>0);
      if(offer.kind==="cleanse"&&!target.status)throw Error("Choose a Pokémon with a status condition.");
      let hp=0,pp=0;for(const m of list){
        if(offer.percent){const before=m.hp;healPercent(m,offer.percent);hp+=m.hp-before;}
        if(offer.quantity)for(const move of m.moves){const before=move.pp;move.pp=Math.min(move.maxpp,move.pp+offer.quantity);pp+=move.pp-before;}
        if(offer.kind==="cleanse"){receipt.statusCured=m.status;m.status="";m.sleepTime=0;}
      }
      Object.assign(receipt,{hpRestored:hp,ppRestored:pp});
    }else if(offer.kind==="bundle"){
      if(!freshLoot(run)||Object.entries(offer.supplies).some(([id,n])=>(run.supplies[id]||0)+n>9))throw Error("Your run bag cannot hold this reward.");
      for(const [id,n] of Object.entries(offer.supplies))supply(run,id,n);
    }else if(offer.kind==="money"){run.money+=offer.quantity;run.moneyEarned+=offer.quantity;}
    else throw Error("Unknown reward.");
    reward.draftClaimed=receipt;record(run,`Chose reward: ${offer.label}.`,rewardLogDetail(receipt,target));
    evolveOffers(run,reward);
  }else{reward.draftSkipped=true;record(run,"Skipped the reward draft.");if(freshLoot(run)&&run.floor<29&&hasRelic(run,"relic-salvagePouch")){const money=35+3*run.floor;run.money+=money;run.moneyEarned+=money;noteRelic(run,"salvagePouch","+₽"+money);record(run,"Salvage Pouch found ₽"+money+".");}}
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
  if(uses[id]%interval===0&&(run.supplies[item]||0)<9){supply(run,item);noteRelic(run,id.slice(6),"+1 "+SHOP_BASE[item].label);record(run,`${relicOf(id).label} found a ${SHOP_BASE[item].label}.`);}
}
function winBoons(p,run,kind){
  let stoneHP=0,charmPP=0;
  const hpPercent=(hasBoon(run,"medic")?(freshLoot(run)?4:8):0)+(hasRelic(run,"relic-healingStone")?5:0);
  const ppBonus=(hasBoon(run,"reserves")?1:0)+(isBoss(kind)&&hasRelic(run,"relic-ppCharm")?2:0);
  for(const m of run.team)if(m.hp>0){
    if(hasRelic(run,"relic-healingStone"))stoneHP+=Math.min(m.maxhp,m.hp+Math.ceil(m.maxhp*hpPercent/100))-Math.min(m.maxhp,m.hp+Math.ceil(m.maxhp*(hpPercent-5)/100));
    if(ppBonus>=2)for(const move of m.moves)charmPP+=Math.min(2,Math.max(0,move.maxpp-move.pp-(ppBonus-2)));
    if(hpPercent)m.hp=Math.min(m.maxhp,m.hp+Math.max(1,Math.ceil(m.maxhp*hpPercent/100)));
    if(ppBonus)for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+ppBonus);
    if(isBoss(kind)&&hasBoon(run,"herbal")||kind==="elite"&&hasRelic(run,"relic-sunBadge")){m.status="";m.sleepTime=0;}
  }
  if(hasNewBoon(run,"trailRations"))for(const m of run.reserve||[])healPercent(m,10);
  if(kind==="trainer"&&hasNewBoon(run,"secondWind")){
    const injured=run.team.filter(m=>m.hp>0&&m.hp<m.maxhp).sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];if(injured)healPercent(injured,15);
  }
  if(["wild","trainer"].includes(kind)&&hasNewBoon(run,"moveFocus")){
    const move=run.team.filter(m=>m.hp>0).flatMap(m=>m.moves).filter(x=>x.pp<x.maxpp).sort((a,b)=>a.pp/a.maxpp-b.pp/b.maxpp)[0];if(move)move.pp=Math.min(move.maxpp,move.pp+3);
  }
  if(kind==="wild"&&hasNewBoon(run,"ballwright")){
    const uses=run.boonUses??={};uses.ballwright=(uses.ballwright||0)+1;
    if(uses.ballwright%2===0){supply(run,"ball");record(run,"Ballwright found a Poké Ball.");}
  }
  if(stoneHP)noteRelic(run,"healingStone","+"+stoneHP+" team HP");
  if(charmPP)noteRelic(run,"ppCharm","+"+charmPP+" PP");
  if((kind==="elite"||kind==="champion")&&hasRelic(run,"relic-sitrusCrest")){
    const injured=run.team.filter(m=>m.hp>0&&m.hp<m.maxhp).sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];if(injured){const hp=injured.hp;healPercent(injured,12);noteRelic(run,"sitrusCrest","+"+(injured.hp-hp)+" HP");}
  }
  if(hasRelic(run,"relic-leppaTalisman")){
    const move=run.team.filter(m=>m.hp>0).flatMap(m=>m.moves).filter(x=>x.pp<x.maxpp).sort((a,b)=>a.pp/a.maxpp-b.pp/b.maxpp)[0];if(move){move.pp++;noteRelic(run,"leppaTalisman","+1 PP");}
  }
  if(kind==="wild"&&hasRelic(run,"relic-cleanseSeal")){
    const ill=run.team.find(m=>m.hp>0&&m.status);if(ill){ill.status="";ill.sleepTime=0;noteRelic(run,"cleanseSeal",ill.name+" cured");}
  }
  if(kind==="wild")periodicRelicSupply(run,"relic-ballScrip",3,"ball");
  if(kind==="trainer")periodicRelicSupply(run,"relic-ironRation",2,"potion");
  periodicRelicSupply(run,"relic-amberFlask",3,"ether");
  if(kind==="elite"&&hasRelic(run,"relic-antidoteKit")&&(run.supplies.antidote||0)<9){supply(run,"antidote");noteRelic(run,"antidoteKit","+1 Status Cure");}
  if(kind==="elite"&&hasBoon(run,"forager")){
    const rand=floorRandom(p,run,0x6d57f10e),key=["potion","ether","ball","antidote"][rand(4)];
    supply(run,key);record(run,`Forager found an extra ${key}.`);
  }
  if(isBoss(kind)&&hasRelic(run,"relic-supplyCompass")){const rand=floorRandom(p,run,0xc37de52),key=["potion","ether","ball","antidote"][rand(4)];supply(run,key);record(run,`Supply Compass found an extra ${key}.`);}
  if(isBoss(kind)&&hasBoon(run,"rescue")){
    if(revisedExpedition(run)){
      if(!run.boonUses?.rescueClimb){const revived=expeditionReviveFallen(run);if(revived){(run.boonUses??={}).rescueClimb=true;record(run,`Rescue Instinct revived ${revived.name}.`);}}
    }else if(!run.boonUses?.[run.act]){
      const fallen=run.team.find(m=>m.hp<=0);
      if(fallen){fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*.25));fallen.status="";fallen.sleepTime=0;(run.boonUses??={})[run.act]=true;record(run,`Rescue Instinct revived ${fallen.name}.`);}
    }
  }
  if(revisedExpedition(run)&&expeditionDangerReviveChance(kind)>0&&floorRandom(p,run,0x7e12a8b5)(100)<expeditionDangerReviveChance(kind)&&expeditionReviveSupply(run))record(run,"Found a rare Revive after the dangerous victory.");
}
function evolveOptions(run,m){
    const evolutions=(dataOf(m).evolutions||[]).concat(m.species==="Nincada"?[{method:"pyramid_shedinja",parameter:"20",target:"Shedinja"}]:[]);
    const costs={};
    for(const e of evolutions){
      const min=Number(e.parameter)||0;
      if(!speciesData(e.target)||pyramidRoster(run).some(x=>x.id!==m.id&&x.species===e.target))continue;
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
    const m=pyramidRoster(run).find(row=>row.id===offer.targetId&&row.species===offer.to);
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
  reward.evolutions=pyramidRoster(run).filter(m=>m.hp>0&&!reward.evolved?.includes(m.id)).map(m=>evolveOptions(run,m)).filter(x=>x.targets.length);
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
  record(run,`${from} evolved into ${m.species}.`,{kind:"evolution",from:{species:from,form:fromForm,gender:m.gender,shiny:!!m.shiny},mon:logMon(m)});
  (reward.evolved??=[]).push(m.id);
  const receipt={id:m.id,from,to:m.species,fromForm,form:m.form,shiny:m.shiny,gender:m.gender,level:m.level,
    stats:Object.fromEntries(STAT_KEYS.map(key=>[key,m.stats[key]-oldStats[key]])),automatic};
  (reward.evolutionReceipts??=[]).push(receipt);
  const moves=pyramidEvolutionMoveChoices(from,m);
  if(moves.length)(reward.evolutionMoveOffers??=[]).push({id:`${run.floor}-${run.room}-evolution-move-${reward.evolutionReceipts.length}`,targetId:m.id,from,to:m.species,level:m.level,moves});
}
function autoEvolveAfterGrowth(run,reward,memberIds){
  for(const m of pyramidRoster(run)){
    if(!memberIds.has(m.id)||m.hp<=0||reward.evolved?.includes(m.id)||discretionaryEvolution(m))continue;
    const offer=evolveOptions(run,m);
    if(offer.targets.length===1&&offer.costs[offer.targets[0]]===0)evolveMember(run,reward,m,offer.targets[0],0,true);
  }
}

function bank(p,run,now){
  if(run.rewardEligible===false){run.unbankedBP=0;return 0;}
  const before=run.unbankedBP, paid=reserveBattlePoints(p,before,now);
  // Existing active saves had already credited bankedBP to the wallet.
  // Only reservations made by this implementation are pending transfer.
  run.pendingSecuredBP=(run.pendingSecuredBP||0)+paid;
  run.bankedBP+=paid;run.cappedBP+=before-paid;run.unbankedBP=0;
  record(run,`Secured ${paid} BP${before-paid?` · ${before-paid} over the daily cap`:""}.`);
  return paid;
}
function finish(p,run,reason,now,secure=false){
  const state=pyramidOf(p);
  if(secure)bank(p,run,now);
  // Reservations consumed their daily allowance when earned, which may
  // have been yesterday. Settlement credits only the pending amount, never
  // consumes the allowance again and never repeats a pre-update checkpoint.
  const tower=towerOf(p),walletBefore=tower.bp||0;
  const ordinaryTransfer=transferPyramidSecuredBP(tower,run);
  const summitBonusBP=earnedPyramidSummitBonus(run,reason);
  if(summitBonusBP)tower.bp=(tower.bp||0)+summitBonusBP;
  const bpTransfer=summitBonusBP?{amount:(ordinaryTransfer?.amount||0)+summitBonusBP,before:walletBefore,after:tower.bp}:ordinaryTransfer;
  // Pre-feature active collection runs may still have their immutable entry
  // trio saved as the last successfully started team. Do not infer historical
  // completed trios from a final team containing captures/evolutions.
  const oldFamilies=!run.ascensionVersion&&run.collectionVersion&&state.lastStarterTeam?.species;
  const ascensionRun=oldFamilies&&pyramidTrioKey(oldFamilies)?{...run,ascensionVersion:1,ascension:0,startingFamilies:[...oldFamilies].sort()}:run;
  const ascensionUnlock=run.coopMode?null:completePyramidAscension(state,ascensionRun,reason);
  state.best=Math.max(state.best||0,run.cleared);state.bestAct=Math.max(state.bestAct||0,run.clearedAct||0);
  state.lastRun={id:run.id,...(ascensionRun.ascensionVersion===1?{ascensionVersion:1,ascension:pyramidAscensionRank(ascensionRun.ascension),startingFamilies:[...ascensionRun.startingFamilies],...(ascensionUnlock?{ascensionUnlock}:{})}:{}),...(Number.isFinite(run.previousBest)?{newBest:run.cleared>run.previousBest}:{}),...(run.collectionVersion?{collectionVersion:run.collectionVersion,mastery:structuredClone(run.mastery),starterKit:run.starterKit||"tier1"}:{}),...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),cleared:run.cleared,endedFloor:run.floor,act:run.act,clearedAct:run.clearedAct,finalTeam:pyramidRoster(run).map(m=>({id:m.id,species:m.species,form:m.form,gender:m.gender,shiny:!!m.shiny,level:m.level,hp:m.hp,maxhp:m.maxhp})),champions:[...run.champions],boons:run.boons.map(boon=>({...boon})),relics:run.relics.map(relic=>({...relic})),bankedBP:run.bankedBP,forfeitedBP:run.unbankedBP,cappedBP:run.cappedBP,moneyEarned:run.moneyEarned||0,moneySpent:run.moneySpent||0,moneyDiscarded:run.money||0,reason,at:now,...(summitBonusBP?{summitBonusBP}:{}),...(bpTransfer?{bpTransfer}:{})};
  if(run.collectionVersion&&run.cleared>=3){
    state.relicQualifiedClimbs=Number.isSafeInteger(state.relicQualifiedClimbs)?Math.min(Number.MAX_SAFE_INTEGER,state.relicQualifiedClimbs+1):historicalRelicClimbs(state);
  }
  if(Array.isArray(run.relicDropPool)){
    const added=pyramidRelicDropPool(p,{legacy:!freshLoot(run)}).filter(id=>!run.relicDropPool.includes(id)).map(id=>relicOf(id));
    if(added.length)state.lastRun.relicUnlocks=added.map(({id,label,icon,rarity})=>({id,label,icon,rarity}));
  }
  state.run=null;delete p.pyramidPrivate;
  return state.lastRun;
}
function completeRoom(p,run,kind,now,reward=rewardFor(p,run,kind),combat=false){
  run.phase="reward";run.reward=reward;run.nodes=[];
  if(combat){
    const priorLevels=new Map(pyramidRoster(run).map(m=>[m.id,m.level]));
    growth(run,kind,reward);
    autoEvolveAfterGrowth(run,reward,new Set(pyramidRoster(run).filter(m=>m.level>priorLevels.get(m.id)).map(m=>m.id)));
    const money=Math.floor(pyramidBattleMoney(run.floor,kind)*(100+(hasBoon(run,"prospector")?20:0)+(hasRelic(run,"relic-goldenPurse")?10:0)+(hasRelic(run,"relic-victorPurse")&&(kind==="elite"||kind==="champion")?10:0))/100);
    const extra=Math.floor(pyramidBattleMoney(run.floor,kind)/10);
    if(extra)noteRelic(run,"goldenPurse","+₽"+extra);
    if(extra&&["elite","champion"].includes(kind))noteRelic(run,"victorPurse","+₽"+extra);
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
    if(run.rewardEligible!==false)run.unbankedBP+=pyramidFloorBP(run.floor,run.ascension);
    const state=pyramidOf(p);state.best=Math.max(state.best||0,run.cleared);
    if(kind==="champion"){
      run.clearedAct=run.act;run.champions.push(run.act);
      state.bestAct=Math.max(state.bestAct||0,run.clearedAct);
      state.champions=[...new Set([...(state.champions||[]),run.act])].sort((a,b)=>a-b);
      record(run,`Defeated the Act ${ACT_ROMAN[run.act-1]} Champion.`);
    }
    if(run.cleared===10)state.symbols.silver=true;
    if(run.cleared===PYRAMID_FLOORS){state.symbols.silver=true;state.symbols.gold=true;}
    if(PYRAMID_CHECKPOINTS.includes(run.cleared)){paid=bank(p,run,now);if(hasRelic(run,"relic-evolutionSeal"))supply(run,"evolutionToken");
      if(run.cleared<PYRAMID_FLOORS&&hasNewBoon(run,"checkpointCache")){supply(run,"potion");supply(run,"ether");record(run,"Checkpoint Cache found a Potion and an Ether.");}
    }
    if(run.rewardDraft)reward.floorAward={rewardEligible:run.rewardEligible!==false,potentialBP:pyramidFloorBP(run.floor,run.ascension),bpEarned:run.rewardEligible===false?0:pyramidFloorBP(run.floor,run.ascension),bpSecured:paid,bpCapped:run.cappedBP-cappedBefore,bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,checkpoint:PYRAMID_CHECKPOINTS.includes(run.floor)};
  }
  recordPyramidSeasonProgress(p,run,{combat,kind},now);
  if(!(hasRefinements(run)&&combat&&run.rewardDraft&&run.floor===29))relicOffers(p,run,kind,reward);
  evolveOffers(run,reward);

  return paid;
}

// Event outcomes are a separate committed-node random domain. Remember
// discoveries instead of repeatedly drawing from three identical shrines.
// Events grant only run resources; the separate trait/relic rolls stay intact.
const eventKinds=[
 {id:"ancientShrine",group:"supplies",title:"Ancient shrine",description:"A glowing stone rests on an old altar.",apply:r=>supply(r,"evolutionToken")},
 {id:"hiddenCache",group:"supplies",title:"Hidden cache",description:"An abandoned satchel holds useful expedition supplies.",apply:r=>{supply(r,"ball",2);supply(r,"potion");}},
 {id:"lostCourier",group:"supplies",title:"Lost courier",description:"A Pelipper drops off a parcel left behind by another explorer.",apply:r=>{supply(r,"potion");supply(r,"ether");}},
 {id:"apricornGrove",group:"supplies",title:"Apricorn grove",description:"A volunteer Poké Ball maker shares a fresh batch.",apply:r=>{supply(r,"ball",r.floor>=11?1:3);if(r.floor>=11)supply(r,"greatBall",2);}},
 {id:"shuckleRemedy",group:"supplies",title:"Shuckle's remedy",description:"A helpful Shuckle shares medicinal berry juice.",apply:r=>{supply(r,"antidote",2);supply(r,"potion");}},
 {id:"berryGrove",group:"recovery",title:"Berry grove",description:"Your Pokémon snack on ripe berries in a sheltered grove.",apply:r=>eventHeal(r,18,"potion")},
 {id:"chanseyAid",group:"recovery",title:"Chansey's aid",description:"Chansey tends the most injured teammate and treats status conditions.",apply:r=>{
   const injured=r.team.filter(m=>m.hp>0&&m.hp<m.maxhp).sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];if(injured)healPercent(injured,40);
   const ill=eventCure(r);if(!injured&&!ill)supply(r,"antidote");
 }},
 {id:"leppaPatch",group:"recovery",title:"Leppa Berry patch",description:"Wild Leppa Berries help your team restore exhausted moves.",apply:r=>{if(!eventPP(r,20))supply(r,"ether");}},
 {id:"rescueCamp",group:"recovery",title:"Rescue camp",description:"A friendly rescue team offers emergency care.",apply:r=>{
   const fallen=r.team.find(m=>m.hp<=0);if(fallen){fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*.25));fallen.status="";fallen.sleepTime=0;}
   else eventHeal(r,15,"potion");
 }},
 {id:"meowthPayday",group:"money",title:"Meowth's Pay Day",description:"A playful Meowth scatters coins for the expedition.",apply:r=>eventMoney(r,120+r.floor*6)},
 {id:"nuggetDeposit",group:"money",title:"Nugget deposit",description:"A glittering nugget can fund the next supply stop.",apply:r=>eventMoney(r,160+r.floor*4)},
 {id:"collectorCache",group:"money",title:"Collector's gift",description:"A traveling collector shares spare funds and a Poké Ball.",apply:r=>{eventMoney(r,90+r.floor*5);supply(r,"ball");}},
 {id:"ancientTrap",group:"hazard",title:"Ancient trap",description:"A crumbling floor gives way, but you discover a Revive.",apply:r=>{eventDamage(r,10);supply(r,"revive");}},
 {id:"diglettTunnel",group:"hazard",title:"Diglett tunnel",description:"Diglett's tunnel saves time, though falling stones scrape the team.",apply:r=>{eventDamage(r,5);supply(r,"ether");supply(r,"ball",2);}},
 {id:"sableyeStash",group:"hazard",title:"Sableye's stash",description:"Your team escapes a jagged crystal chamber with a valuable gemstone.",apply:r=>{eventDamage(r,8);eventMoney(r,190+r.floor*7);}},
 {id:"rotomSurge",group:"hazard",title:"Rotom's surge",description:"A surge of energy refreshes moves but leaves your team jolted.",apply:r=>{eventDamage(r,6);if(!eventPP(r,30))supply(r,"ether");}},
 {id:"unownMural",group:"rare",minFloor:5,title:"Unown mural",description:"An ancient puzzle reveals an Evolution shard and an Ether.",apply:r=>{supply(r,"evolutionToken");supply(r,"ether");}},
 {id:"delibirdDelivery",group:"rare",title:"Delibird delivery",description:"Delibird brings a useful package from farther up the Pyramid.",apply:r=>{supply(r,r.floor>=21?"ultraBall":"greatBall",2);supply(r,r.floor>=21?"hyperpotion":"superpotion");}},
];
export const PYRAMID_EVENT_COUNT=eventKinds.length;
const eventWeights={supplies:30,recovery:20,money:15,hazard:30,rare:5};
const expeditionEventKinds=eventKinds.map(e=>e.id==="rescueCamp"?{...e,description:"A friendly rescue team treats living Pokémon's injuries.",apply:r=>eventHeal(r,15,"potion")}:e.id==="ancientTrap"?{...e,description:"A crumbling floor gives way, but you discover an Ether.",apply:r=>{eventDamage(r,10);supply(r,"ether");}}:e).concat({
 id:"revivalShrine",group:"rare",minFloor:5,title:"Revival shrine",description:"A hidden altar holds a rare Revive.",apply:r=>{if(!expeditionReviveSupply(r))supply(r,"ether");}
});
function eventMoney(run,amount){run.money=(run.money||0)+amount;run.moneyEarned=(run.moneyEarned||0)+amount;}
function eventDamage(run,percent){
  const damage=percent*(hasRelic(run,"relic-ancientMap") ? .5 : hasNewBoon(run,"wayfinder") ? .75 : 1);
  for(const m of pyramidRoster(run))if(m.hp>0)m.hp=Math.max(1,m.hp-Math.ceil(m.maxhp*damage/100));
}
function eventHeal(run,percent,fallback){
  let healed=false;for(const m of pyramidRoster(run)){const hp=m.hp;healPercent(m,percent);healed ||=m.hp>hp;}
  if(!healed&&fallback)supply(run,fallback);
}
function eventCure(run){let cured=false;for(const m of pyramidRoster(run))if(m.hp>0&&m.status){m.status="";m.sleepTime=0;cured=true;}return cured;}
function eventPP(run,percent){
  let restored=false;for(const m of pyramidRoster(run))if(m.hp>0)for(const move of m.moves){const pp=move.pp;move.pp=Math.min(move.maxpp,move.pp+Math.ceil(move.maxpp*percent/100));restored ||=move.pp>pp;}return restored;
}
function selectPyramidEvent(run,rand){
  const history=run.eventHistory??=[],eligible=(revisedExpedition(run)?expeditionEventKinds:eventKinds).filter(e=>run.floor>=(e.minFloor||1)&&(e.id!=="revivalShrine"||(run.supplies.revive||0)<9));
  // Use each event once until the eligible catalog is exhausted, then keep
  // a three-event cooldown. Avoid three events of one group in a row too.
  const recent=history.slice(-3).map(x=>x.id),unused=eligible.filter(e=>!history.some(x=>x.id===e.id));
  let candidates=unused.length?unused:eligible.filter(e=>!recent.includes(e.id));
  const last=history.at(-1),prior=history.at(-2);
  if(last&&prior&&last.group===prior.group&&candidates.some(e=>e.group!==last.group))candidates=candidates.filter(e=>e.group!==last.group);
  const groups=Object.keys(eventWeights).filter(g=>candidates.some(e=>e.group===g));
  let roll=rand(groups.reduce((sum,g)=>sum+eventWeights[g],0)),group=groups.at(-1);
  for(const g of groups){roll-=eventWeights[g];if(roll<0){group=g;break;}}
  const pool=candidates.filter(e=>e.group===group),event=pool[rand(pool.length)];
  history.push({id:event.id,group:event.group,floor:run.floor,room:run.room});
  return event;
}


const daycareMembers=run=>[...run.team,...(run.reserve||[])];
const daycarePending=run=>run.reward?.daycare&&!run.reward.daycare.claimed&&!run.reward.daycare.skipped;
// A room's teacher offers a few real Gen IV moves, limited by the Act's
// progression rather than allowing a low-level starter to learn anything.
function daycareLegalMoves(run,m){
  const tier=run.floor<=5?60:run.floor<=10?80:run.floor<=20?90:95;
  const s=dataOf(m),source=new Set([
    ...(naturals(m.species)||[]).filter(x=>x.level<=m.level).map(x=>x.move),
    ...(s.gen3Learnable||[]).filter(x=>x.methods.includes("machine")||x.methods.includes("tutor")).map(x=>x.move),
    ...tutorMoveIds(m.species,m.form)
  ]);
  // Natural support moves are valid; the extra tutor pool is explicitly
  // curated to exclude fixed-damage, OHKO, variable-power and charge abuse.
  const natural=new Set(naturals(m.species).filter(x=>x.level<=m.level).map(x=>x.move));
  return [...source].filter(id=>{
    const move=catalog.moves[id];
    if(!move||m.moves.some(x=>x.id===id)||["dragonrage","sonicboom","fissure","guillotine","horndrill","sheercold","nightshade","seismictoss"].includes(id))return false;
    return natural.has(id)?move.power<=tier:act1TutorAttacks.has(id)&&move.power>=35&&move.power<=tier;
  });
}
function daycareHealPreview(m){
  return {id:m.id,hp:Math.min(m.maxhp-m.hp,Math.ceil(m.maxhp*.4)),pp:m.moves.reduce((sum,move)=>sum+Math.min(move.maxpp-move.pp,Math.ceil(move.maxpp*.25)),0)};
}
function dayCareOffers(p,run){
  const rand=floorRandom(p,run,0x782f5391),members=daycareMembers(run),cap=runLevelCap(run);
  const train=(run.reserve||[]).filter(m=>m.hp>0&&m.level<cap).map(m=>{
    const levelAfter=Math.min(cap,m.level+(hasNewBoon(run,"mentor")?6:4));
    return {id:m.id,levelBefore:m.level,levelAfter,xp:totalExperience(m.species,levelAfter)-totalExperience(m.species,m.level)};
  });
  const teach=members.filter(m=>m.hp>0).flatMap(m=>{
    const moves=daycareLegalMoves(run,m);
    if(!moves.length)return [];
    // Prioritize one useful attack when available; two other randomly
    // sampled legal choices let the player prefer coverage or utility.
    const scored=moves.map(id=>({id,score:upgradeScore(m,id)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
    const picked=[];
    if(scored.length){const best=scored.filter(x=>x.score>=scored[0].score*.82);picked.push(best[rand(best.length)].id);}
    const remaining=moves.filter(id=>!picked.includes(id));
    while(picked.length<3&&remaining.length)picked.push(remaining.splice(rand(remaining.length),1)[0]);
    return [{id:m.id,moves:picked}];
  });
  const heal=members.filter(m=>m.hp>0).map(daycareHealPreview).filter(m=>m.hp>0||m.pp>0);
  return {train,teach,heal,claimed:null,skipped:false};
}
function settleDayCare(run,reward,body){
  if(run.expeditionVersion!==1||run.selected?.kind!=="daycare"||!daycarePending(run))throw Error("This Day Care choice is no longer available.");
  const care=reward.daycare;
  if(body.action==="skipDaycare"){care.skipped=true;return;}
  const kind=body.kind,m=daycareMembers(run).find(x=>x.id===body.targetId);
  if(!["train","teach","heal"].includes(kind)||!m||m.hp<=0)throw Error("Choose a living Pokémon and an available Day Care service.");
  const offer=care[kind].find(x=>x.id===m.id);if(!offer)throw Error("That Day Care choice is not available.");
  const receipt={kind,id:m.id,name:m.name,species:m.species};
  if(kind==="train"){
    if(!(run.reserve||[]).some(x=>x.id===m.id)||m.level!==offer.levelBefore||offer.levelAfter>runLevelCap(run))throw Error("Choose an eligible reserve Pokémon.");
    const old=m.level,oldMax=m.maxhp;
    m.level=offer.levelAfter;m.earnedXP+=offer.xp;m.maxhp=maxhp(m);m.hp=Math.min(m.maxhp,m.hp+Math.max(0,m.maxhp-oldMax));refreshTraitView(m);
    for(const row of naturals(m.species))if(row.level>old&&row.level<=m.level&&!m.learned.includes(row.move)&&catalog.moves[row.move])m.learned.push(row.move);
    Object.assign(receipt,{levelBefore:old,levelAfter:m.level,xp:offer.xp});
    // Reserve training uses the same evolution eligibility and receipts as
    // combat growth, without swapping or touching the active battle roster.
    if(!discretionaryEvolution(m)&&!reward.evolved?.includes(m.id)){
      const evolution=evolveOptions(run,m);
      if(evolution.targets.length===1&&evolution.costs[evolution.targets[0]]===0)evolveMember(run,reward,m,evolution.targets[0],0,true);
    }
    receipt.species=m.species;receipt.name=m.name;
  }else if(kind==="teach"){
    const move=body.move;
    if(!offer.moves.includes(move)||!daycareLegalMoves(run,m).includes(move))throw Error("Choose one of the offered legal moves.");
    if(m.moves.length>=4){
      const i=m.moves.findIndex(x=>x.id===body.replace);if(i<0)throw Error("Choose a move to replace.");
      m.moves[i]=moveRow(move);receipt.replace=body.replace;
    }else m.moves.push(moveRow(move));
    if(!m.learned.includes(move))m.learned.push(move);
    if(run.collectionVersion&&!m.acquiredMoves?.includes(move))(m.acquiredMoves??=[]).push(move);
    receipt.move=move;
  }else{
    const actual=daycareHealPreview(m);if(actual.hp<=0&&actual.pp<=0)throw Error("This Pokémon does not need recovery.");
    m.hp+=actual.hp;
    for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+Math.ceil(move.maxpp*.25));
    receipt.hp=actual.hp;receipt.pp=actual.pp;
  }
  care.claimed=receipt;record(run,"Day Care: "+receipt.name+" completed "+kind+".",{kind:"daycare",receipt:{...receipt},mon:logMon(m)});evolveOffers(run,reward);
}

function nonCombat(p,run,kind,now){
  const startLog=run.history.length;
  const rand=floorRandom(p,run,0x9bc1142);
  const before={supplies:{...run.supplies},money:run.money||0,team:pyramidRoster(run).map(m=>({id:m.id,hp:m.hp,status:m.status,pp:m.moves.reduce((sum,v)=>sum+v.pp,0)}))};
  const reward=rewardFor(p,run,kind);
  let title,description,eventId,eventGroup;
  if(kind==="daycare"){
    title="Day Care";description="Choose one service for your expedition team.";reward.daycare=dayCareOffers(p,run);record(run,"Found a Day Care.");
  }else if(kind==="supply"){
    title="Supply Shop";description="A traveling merchant offers supplies for your climb.";
    reward.shop=openSupplyShop(p,run);
    if(hasRelic(run,"relic-safePassage")){
      const hp=pyramidRoster(run).reduce((n,m)=>n+m.hp,0);
      for(const m of pyramidRoster(run))healPercent(m,10);
      const gain=pyramidRoster(run).reduce((n,m)=>n+m.hp,0)-hp;
      if(gain)noteRelic(run,"safePassage","+"+gain+" team HP");
    }
    record(run,"Found a Supply Shop. Buy supplies with your earned run Pokédollars.");
  }else if(kind==="recovery"){
    title="Recovery room";description="A peaceful chamber lets your team rest and recover.";
    const hp=35+(hasRelic(run,"relic-restStone")?15:0)+(hasNewBoon(run,"campCraft")?10:0),pp=20+(hasRelic(run,"relic-etherRing")?10:0)+(hasNewBoon(run,"campCraft")?10:0);
    for(const m of pyramidRoster(run))if(m.hp>0){healPercent(m,hp);m.status="";m.sleepTime=0;for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+Math.ceil(move.maxpp*pp/100));}
    record(run,`Recovered ${hp}% HP, ${pp}% max PP and cleared status.`);
    if(hasRelic(run,"relic-campfireToken")){
      if(revisedExpedition(run)){
        if(!run.relicUses?.campfireClimb){const revived=expeditionReviveFallen(run);if(revived){(run.relicUses??={}).campfireClimb=true;noteRelic(run,"campfireToken","Revived "+revived.name);record(run,`Campfire Token revived ${revived.name}.`);}}
      }else if(run.relicUses?.campfireAct!==run.act){
        const fallen=run.team.find(m=>m.hp<=0);if(fallen){fallen.hp=Math.max(1,Math.ceil(fallen.maxhp*.25));fallen.status="";fallen.sleepTime=0;(run.relicUses??={}).campfireAct=run.act;noteRelic(run,"campfireToken","Revived "+fallen.name);record(run,`Campfire Token revived ${fallen.name}.`);}
      }
    }
  }else if(run.eventVersion===1||revisedExpedition(run)){
    const event=selectPyramidEvent(run,rand);title=event.title;description=event.description;eventId=event.id;eventGroup=event.group;
    event.apply(run);record(run,"Mystery event: "+event.title+".");
  }else{
    const i=rand(3);
    if(i===0){title="Ancient shrine";description="A glowing stone rests on an old altar.";supply(run,"evolutionToken");record(run,"An ancient shrine yielded an Evolution shard.");}
    else if(i===1){title="Hidden cache";description="An abandoned satchel holds useful supplies.";supply(run,"ball",2);supply(run,"potion");record(run,"Found 2 Poké Balls and a Potion.");}
    else{title="Ancient trap";description="A crumbling floor gives way, but you discover a Revive.";const damage=hasRelic(run,"relic-ancientMap")?5:10;for(const m of run.team)if(m.hp>0)m.hp=Math.max(1,m.hp-Math.ceil(m.maxhp*damage/100));supply(run,"revive");record(run,`An ancient trap took ${damage}% HP, but yielded a Revive.`);}
  }
  if(kind==="event"&&hasNewBoon(run,"scavenger")){
    const extra=["potion","ether","ball","antidote"][floorRandom(p,run,0x8c32fae9)(4)];
    supply(run,extra);record(run,"Scavenger found an extra "+SHOP_BASE[extra].label+".");
  }
  if(kind==="event"&&hasRelic(run,"relic-shrinePurse")){
    const money=80+5*run.floor;run.money+=money;run.moneyEarned+=money;reward.moneyEarned=(reward.moneyEarned||0)+money;noteRelic(run,"shrinePurse","+₽"+money);record(run,`Shrine Purse found ₽${money}.`);
  }
  completeRoom(p,run,kind,now,reward);
  // Immutable receipt measures the actual applied deltas after all room
  // effects, relics and checkpoint rewards; a full pouch never overstates loot.
  const stats={hpRestored:0,hpLost:0,ppRestored:0,statusCured:0,revived:[]};
  for(const m of pyramidRoster(run)){
    const old=before.team.find(t=>t.id===m.id);if(!old)continue;
    const diff=m.hp-old.hp;
    if(old.hp<=0&&m.hp>0)stats.revived.push({id:m.id,name:m.name,species:m.species});
    else if(diff>0)stats.hpRestored+=diff;
    else if(diff<0)stats.hpLost-=diff;
    stats.ppRestored+=Math.max(0,m.moves.reduce((sum,v)=>sum+v.pp,0)-old.pp);
    if(old.status&&!m.status)stats.statusCured++;
  }
  if(eventId)reward.moneyEarned=(run.money||0)-before.money;
  reward.roomReceipt={kind,title,description,...(eventId?{eventId,eventGroup}:{}),supplies:Object.entries(run.supplies).map(([id,n])=>({id,quantity:n-(before.supplies[id]||0)})).filter(x=>x.quantity>0),moneyEarned:(run.money||0)-before.money,...stats};
  const roomDetail={kind:"room",receipt:structuredClone(reward.roomReceipt)};
  const roomEntry=run.history.slice(startLog).find(x=>/^(Found a Day Care\.|Found a Supply Shop\.|Recovered |Mystery event:|An ancient shrine|Found 2 Poké Balls|An ancient trap)/.test(x.text||""));
  if(roomEntry)roomEntry.detail=JSON.parse(JSON.stringify(roomDetail));
  else record(run,"Room resolved: "+title+".",roomDetail);
}

export function pyramidSet(m){
  return {rivalsId:m.id,name:m.name,species:formSpecies(m.species,m.form),level:m.level,gender:m.gender,nature:m.nature,ability:m.ability,
    ivs:{...m.ivs},evs:Object.fromEntries(STAT_KEYS.map(k=>[k,m.ascensionEVs?.[k]||0])),moves:m.moves.map(x=>x.id),item:m.item||"",shiny:m.shiny,happiness:128};
}
export function pyramidBattleSetup(p,run,nodeId,lead,now=Date.now()){
  if(run.phase!=="route")throw Error("Choose a new room only after finishing this one.");
  const node=run.nodes.find(n=>n.id===nodeId);
  if(!node)throw Error("Choose one of the displayed paths.");
  const kind=node.kind;
  if(hasRefinements(run))run.relicFeedback=[];
  if(kind==="daycare"&&run.expeditionVersion!==1)throw Error("Day Care is unavailable for this expedition.");
  if(["supply","event","recovery","daycare"].includes(kind)){commitMapNode(run,node);run.selected=node;nonCombat(p,run,kind,now);autoBenchPyramidFainted(run);change(run);return null;}
  if(!pyramidLineupReady(run))throw Error("Choose your healthy active battlers before entering a battle.");
  if(run.expeditionVersion===1&&lead&&!run.team.some(m=>m.id===lead&&m.hp>0))throw Error("Choose a healthy active Pokémon to lead.");
  const healthy=run.team.filter(m=>m.hp>0);
  const first=lead?healthy.find(m=>m.id===lead):healthy[0];
  if(!first)throw Error("Choose a healthy Pokémon to lead.");
  const {foes,elite}=foeTeam(p,run,kind,node);
  const pool=run.seedContentVersion===1&&["trainer","guardian"].includes(kind)?explorerPool:null;
  const unused=pool?.filter(t=>!run.trainerVisits?.includes(t.id)),available=unused?.length?unused:pool;
  const explorer=available?.length?available[floorRandom(p,run,0x93615fe7,node)(available.length)]:null;
  const champion=kind==="champion"?championFor(run,run.floor):null;
  const trainer={id:`pyramid-${run.floor}-${run.room}`,name:kind==="champion"?championName(run.floor,run):kind==="guardian"?(explorer?`Pyramid Guardian · ${explorer.name}`:`Pyramid Guardian ${run.floor}`):kind==="elite"?(elite?.name||"Elite Explorer"):kind==="wild"?"Wild Pokémon":(explorer?"Explorer "+explorer.name:"Pyramid Explorer"),pic:kind==="champion"?champion.pic:kind==="guardian"?(explorer?.pic||"sinnoh_veteran"):kind==="elite"?(elite?.pic||"sinnoh_ace_trainer_male"):(explorer?.pic||"sinnoh_ruin_maniac"),...(explorer?{pyramidTrainer:true,pyramidOpponentId:explorer.id}:{}),...(kind==="champion"?{kind:"champion",pyramidChampion:true,pyramidAct:run.act}:{}),...(elite?{pyramidElite:true,region:elite.region,specialty:elite.specialty}: {})};
  const setup={node,trainer,foes,playerTeam:[first,...run.team.filter(m=>m.id!==first.id)].map(pyramidSet),opponentTeam:foes.map(pyramidSet),
    ai:kind==="wild"?AI.CHECK_BAD_MOVE:trainerAiFlags({kind:isBoss(kind)?"champion":"elite"})|(kind==="champion"?AI.TOWER_MATCHUP|AI.SETUP_FIRST_TURN:0)};
  if(run.expeditionVersion===1)run.team=[first,...run.team.filter(m=>m.id!==first.id)];
  commitMapNode(run,node);if(explorer)(run.trainerVisits??=[]).push(explorer.id);if(elite)(run.eliteLeaders??=[]).push(elite.id);run.phase="battle";run.nodes=[];run.selected=node;run.reward=null;change(run);
  p.pyramidPrivate.meta={trainer,node,foes,ai:setup.ai};
  return setup;
}
export function applyPyramidConditions(b,run,side="p1"){
  applyTowerState(b,{team:run.team.map(m=>({id:m.id,state:{hp:m.hp,maxhp:m.maxhp,pp:Object.fromEntries(m.moves.map(x=>[x.id,x.pp])),status:m.status}}))},side);
  for(const mon of b[side].pokemon){const m=run.team.find(x=>x.id===mon.set.rivalsId);if(m?.status==="slp"&&mon.statusState)m.sleepTime&&(mon.statusState.time=m.sleepTime);}
  // Active opening stages are ordinary simulator stages, not permanent
  // stat changes. Each encounter can qualify for one room-specific crest
  // plus the low-HP Speed relic; a restored battle is never re-armed.
  if(!(side==="p1"?b.rivalsPyramidOpeningApplied:b.rivalsPyramidPartnerOpeningApplied)){
    if(side==="p1")b.rivalsPyramidOpeningApplied=true;else b.rivalsPyramidPartnerOpeningApplied=true;
    const lead=b[side].active?.[0],kind=run.selected?.kind;
    const crest={wild:["relic-hunterCrest","atk"],trainer:["relic-tacticianSeal","spa"],elite:["relic-bulwarkBadge","def"],champion:["relic-championWard","spd"]}[kind];
    const boost=(id,stat)=>{
      const relic=relicOf(id);if(lead?.hp>0&&hasRelic(run,id)){
        const before=lead.boosts[stat];
        b.boost({[stat]:1},lead,lead,{id:"pyramidrelic",name:relic.label,fullname:"Pyramid Relic: "+relic.label,effectType:"Condition"});
        if(lead.boosts[stat]>before)noteRelic(run,id.slice(6),"+"+(lead.boosts[stat]-before)+" "+({atk:"Attack",spa:"Sp. Atk",def:"Defense",spd:"Sp. Def",spe:"Speed"}[stat]));
      }
    };
    if(crest)boost(...crest);
    if(freshLoot(run)&&lead?.hp>0){
      const opening=(key,stats)=>{if(!hasRelic(run,"relic-"+key))return;const relic=relicOf("relic-"+key);b.boost(stats,lead,lead,{id:"pyramidrelic",name:relic.label,fullname:"Pyramid Relic: "+relic.label,effectType:"Condition"});noteRelic(run,key,relic.description);};
      if(!lead.item)opening("bareGuard",{def:1,spd:1});
      if(["trainer","elite"].includes(kind)){opening("riskBanner",{atk:1,def:-1});opening("stillwaterLens",{spa:1,spe:-1});}
    }
    if(lead?.hp>0&&lead.hp*3<=lead.maxhp)boost("relic-desperateFeather","spe");
    const boonBoost=(id,stat)=>{
      if(!lead?.hp||!hasNewBoon(run,id)||lead.boosts[stat]>=1)return;
      const boon=PYRAMID_EXPANDED_BOONS.find(x=>x.id===id);
      b.boost({[stat]:1},lead,lead,{id:"pyramidboon",name:boon.label,fullname:"Pyramid Boon: "+boon.label,effectType:"Condition"});
    };
    if(["wild","trainer"].includes(kind))boonBoost("trailguard","def");
    if(kind==="elite")boonBoost("steadyMind","spd");
    if(lead?.hp>0&&lead.hp*2<=lead.maxhp)boonBoost("lastStand","spe");
  }
}
export function syncPyramidConditions(run,b,side="p1"){
  for(const m of run.team){
    const mon=b[side].pokemon.find(x=>x.set.rivalsId===m.id);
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
// Champion recovery is a single committed post-victory effect on modern
// expeditions, never a separate claim or healing an already-fainted member.
function recoverAfterChampion(run,reward,kind){
  if(run.expeditionVersion!==1||kind!=="champion"||run.floor>=PYRAMID_FLOORS)return;
  const receipt={hpRestored:0,ppRestored:0,statusCured:0,survivors:0,fainted:0};
  for(const m of pyramidRoster(run)){
    if(m.hp<=0){receipt.fainted++;continue;}
    receipt.survivors++;receipt.hpRestored+=Math.max(0,m.maxhp-m.hp);m.hp=m.maxhp;
    for(const move of m.moves){receipt.ppRestored+=Math.max(0,move.maxpp-move.pp);move.pp=move.maxpp;}
    if(m.status)receipt.statusCured++;
    m.status="";m.sleepTime=0;
  }
  reward.championRecovery=receipt;
  record(run,"Champion recovery: surviving expedition Pokémon fully restored.",{kind:"championRecovery",receipt});
}
export function settlePyramidBattle(p,e,now=Date.now(),{side="p1",foeSide="p2",sharedWin}={}){
  const run=p.tower?.pyramid?.run;
  if(!run||run.phase!=="battle"||!e.battle.ended||e.settled)return false;
  e.settled=true;
  if(run.rewardEligible!==false&&!run.coopMode)eggWin(p); // Practice is run-only, not an unlimited external resource farm.
  const won=sharedWin??(e.battle[foeSide].pokemon.every(m=>m.fainted)&&e.battle[side].pokemon.some(m=>!m.fainted));
  const boss=p.pyramidPrivate.meta?.node?.kind==="champion";
  syncPyramidConditions(run,e.battle,side);
  recordMasteryDamage(p,run,e.battle,side);
  const before={team:pyramidRoster(run).map(m=>({id:m.id,level:m.level,earnedXP:m.earnedXP||0})),supplies:{...run.supplies},bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,cappedBP:run.cappedBP};
  change(run);
  if(!won){const last=finish(p,run,"defeat",now);e.result={tower:{...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),lost:true,won:false,cleared:last.cleared,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:last.clearedAct,champions:last.champions,bp:0,bankedBP:last.bankedBP,forfeitedBP:last.forfeitedBP,facility:"pyramid"}};return true;}
  if(run.rewardEligible!==false&&!run.coopMode)noteCoopCounter(p,"frontier",1,now);
  const meta=p.pyramidPrivate.meta,kind=meta.node.kind;
  record(run,kind==="wild"?`Defeated wild ${meta.foes[0].species}.`:`Defeated ${meta.trainer.name}.`,{kind:"battle",roomKind:kind,trainer:meta.trainer.name,foes:meta.foes.map(logMon)});
  const reward=rewardFor(p,run,kind);
  if(kind==="wild"){
    const foe=meta.foes[0],target=e.battle[foeSide].pokemon[0];
    for(const move of foe.moves){const actual=target.baseMoveSlots.find(x=>x.id===move.id);if(actual)move.pp=actual.pp;}
    const bonus=(hasRelic(run,"relic-apricornCharm") ? .05 : 0)+(hasRelic(run,"relic-captureSeal") ? .08 : 0)+(hasNewBoon(run,"rapport") ? .08 : 0);
    const chances=Object.fromEntries(PYRAMID_BALL_TYPES.map(b=>[b.id,Math.min(.95,catchChance(foe.species,{hp:0,maxhp:target.maxhp,status:""},b.ball)+bonus)]));
    const boosted=revisedExpedition(run)&&hasRelic(run,"relic-nestSigil")?Object.fromEntries(Object.entries(chances).map(([key,n])=>[key,Math.min(.95,n+.05)])):null;
    reward.catch={species:foe.species,level:foe.level,chance:(boosted||chances).ball,chances:boosted||chances,...(boosted?{baseChances:chances}:{}),attempts:0,fleeChance:fleeChance(run,0)};
  }
  const paid=completeRoom(p,run,kind,now,reward,true);
  const battleRoster=pyramidRoster(run),battleActive=new Set(run.team.map(m=>m.id));
  if(hasRefinements(run)&&run.floor<PYRAMID_FLOORS)tacticalRelics(run,e.battle.rivalsBreakdown?.rows||[],name=>catalog.moves[canon(name)]?.type,side);
  if(freshLoot(run)&&run.floor<PYRAMID_FLOORS){
    const rows=(e.battle.rivalsBreakdown?.rows||[]).filter(row=>row.side===side),moves=rows.flatMap(row=>row.moves||[]);
    const living=pyramidRoster(run).filter(m=>m.hp>0),injured=list=>list.filter(m=>m.hp<m.maxhp).sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];
    const recover=(key,list,percent)=>{if(!hasRelic(run,"relic-"+key))return;let total=0;for(const m of list.filter(Boolean)){const before=m.hp;healPercent(m,percent);total+=m.hp-before;}if(total)noteRelic(run,key,"+"+total+" HP");};
    if(new Set(moves.filter(m=>m.support&&m.successfulUses>0).map(m=>m.name)).size>=2)recover("steadyHand",[injured(living)],8);
    recover("comebackRibbon",[injured(run.team.filter(m=>m.hp>0&&m.hp/m.maxhp<=.25))],12);
    if(["trainer","elite"].includes(kind))recover("reserveBlanket",living.filter(m=>!run.team.includes(m)),8);
    if(hasRelic(run,"relic-precisionToken")&&new Set(moves.filter(m=>m.damage>0).map(m=>catalog.moves[canon(m.name)]?.type).filter(Boolean)).size>=3){
      const depleted=living.filter(m=>m.moves.some(x=>x.pp<x.maxpp)).sort((a,b)=>a.moves.reduce((n,x)=>n+x.pp,0)/a.moves.reduce((n,x)=>n+x.maxpp,0)-b.moves.reduce((n,x)=>n+x.pp,0)/b.moves.reduce((n,x)=>n+x.maxpp,0))[0];
      let pp=0;for(const m of depleted?.moves||[])if(m.pp<m.maxpp){m.pp++;pp++;}if(pp)noteRelic(run,"precisionToken","+"+pp+" PP");
    }
    if(run.floor<29&&hasRelic(run,"relic-cleanFinish")&&rows.length&&rows.every(row=>row.stats?.damageTaken===0)){run.money+=60;run.moneyEarned+=60;reward.moneyEarned+=60;noteRelic(run,"cleanFinish","+₽60");record(run,"Clean Finish earned ₽60.");}
  }
  recoverAfterChampion(run,reward,kind);
  if(revisedExpedition(run)&&reward.catch)reward.catch.recruitLevel=expeditionAverageLevel(run);
  autoBenchPyramidFainted(run);
  delete p.pyramidPrivate.battleData;
  // Only the private wild recruit candidate survives the battle; no future
  // opponent is sent to the client.
  // Loot from this victory may itself award a ball. Decide eligibility
  // after settlement, but never manufacture an offer at zero stock.
  if(kind==="wild"&&!pyramidBallCount(run)){reward.catch=null;reward.catchOutcome=null;}
  // Persist only the public on-field Pokémon, not the private simulator/log.
  // A reload can reopen that exact defeated encounter without replaying a fight.
  if(reward.catch){
    const {self,opponent}=snapshot(e.battle,side,foeSide);
    reward.captureScene={self,opponent};
    Object.assign(reward.catch,{...(opponent?.form!==undefined?{form:opponent.form}:{}),...(opponent?.gender!==undefined?{gender:opponent.gender}:{}),shiny:!!opponent?.shiny});
  }
  if(run.rewardDraft){
    // Recruitment comes first, with the balls already owned at settlement.
    // A Poké Ball drafted later can only be used on a future wild Pokémon.
    reward.draftPending=!!reward.catch;
    if(hasRefinements(run)&&run.floor===PYRAMID_FLOORS&&kind==="champion"){
      // Mastery and checkpoint settlement have already committed.
      Object.assign(reward,{draftOffers:[],moves:[],memoryOffers:[],evolutions:[],evolutionMoveOffers:[],summit:true});
    }else reward.draftOffers=reward.draftPending?[]:draftOffers(p,run,kind);
    if(hasRefinements(run)&&run.floor===29)relicOffers(p,run,kind,reward);
  }
  if(!reward.catch)delete p.pyramidPrivate.meta;
  reward.summary={
    ...(reward.championRecovery?{championRecovery:structuredClone(reward.championRecovery)}:{}),
    ...(hasRefinements(run)?{relicFeedback:structuredClone(run.relicFeedback||[])}:{}),floor:run.floor,room:run.room,kind,won:true,
    team:battleRoster.map(m=>{
      const prior=before.team.find(x=>x.id===m.id);
      return {id:m.id,species:m.species,...(m.form!==undefined?{form:m.form}:{}),name:m.name,shiny:m.shiny,gender:m.gender,
        ...(run.expeditionVersion===1&&!battleActive.has(m.id)?{reserve:true}:{}),levelBefore:prior.level,levelAfter:m.level,xpGained:(m.earnedXP||0)-prior.earnedXP};
    }),
    moneyEarned:reward.moneyEarned,
    bpEarned:run.rewardEligible!==false&&(isBoss(kind)||run.rewardDraft)?pyramidFloorBP(run.floor,run.ascension):0,
    ...(run.entryDay?{rewardEligible:run.rewardEligible,potentialBP:pyramidFloorBP(run.floor,run.ascension)}:{}),bpSecured:run.bankedBP-before.bankedBP,bpCapped:run.cappedBP-before.cappedBP,
    bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,checkpoint:(isBoss(kind)||!!run.rewardDraft)&&PYRAMID_CHECKPOINTS.includes(run.floor),
    supplies:Object.entries(run.supplies).map(([id,n])=>({id,quantity:n-(before.supplies[id]||0)})).filter(x=>x.quantity>0),
    evolutionReceipts:structuredClone(reward.evolutionReceipts||[]),heldItems:[...reward.items],moves:structuredClone(reward.moves),evolutions:structuredClone(reward.evolutions),relicOffers:structuredClone(reward.relicOffers),
  };
  trackFloorSummary(p,run,reward.summary);
  e.result={tower:{...(run.entryDay?{entryDay:run.entryDay,rewardEligible:run.rewardEligible}:{}),won:true,lost:false,cleared:run.cleared,floor:run.floor,room:run.room,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:run.clearedAct,champions:[...run.champions],bp:paid,bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,runMoneyEarned:reward.moneyEarned,runMoney:run.money,summary:reward.summary,facility:"pyramid"}};
  return true;
}
const member=(run,id)=>{const m=pyramidRoster(run).find(x=>x.id===id);if(!m)throw Error("Choose a Pokémon from this run.");return m;};
function itemAction(run,body){
  const m=member(run,body.targetId),k=body.item;
  if(!["potion","superpotion","hyperpotion","maxpotion","ether","maxether","revive","maxrevive","antidote","natureMint","abilityPill"].includes(k)||!(run.supplies[k]>0))throw Error("You don't have that run supply.");
  if(["potion","superpotion","hyperpotion","maxpotion"].includes(k)){
    if(m.hp<=0||m.hp===m.maxhp)throw Error("Choose an injured Pokémon that can still battle.");
    const healed=k==="maxpotion"?m.maxhp:k==="hyperpotion"?Math.max(120,Math.ceil(m.maxhp*.75)):k==="superpotion"?Math.max(50,Math.ceil(m.maxhp*.5)):Math.max(20,Math.ceil(m.maxhp*(hasRelic(run,"relic-medicBadge") ? .4 : .3)));
    m.hp=Math.min(m.maxhp,m.hp+healed);
    if(freshLoot(run)&&m.status&&hasRelic(run,"relic-poulticeRoll")){m.status="";m.sleepTime=0;noteRelic(run,"poulticeRoll",m.name+" cured");}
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
  const run=requirePyramidRun(p,body.id,body.revision,body.expeditionVersion), action=body.action;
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
    const affected=row?pyramidRoster(run).filter(x=>x.masterySpecies===m.masterySpecies):[m];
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
  if(action==="roster"){
    if(run.expeditionVersion!==1)throw Error("This climb uses the original team rules.");
    const roster=pyramidRoster(run),ids=body.activeIds,required=Math.min(3,roster.filter(m=>m.hp>0).length);
    if(!required||!Array.isArray(ids)||ids.length!==required||new Set(ids).size!==ids.length||ids.some(id=>!roster.some(m=>m.id===id&&m.hp>0)))throw Error("Choose "+required+" different living Pokémon.");
    const beforeActive=new Set(run.team.map(m=>m.id));
    run.team=ids.map(id=>roster.find(m=>m.id===id));run.reserve=roster.filter(m=>!ids.includes(m.id));
    for(const mon of run.team.filter(m=>!beforeActive.has(m.id)))record(run,`${mon.name} joined active battlers.`,{kind:"lineup",mon:logMon(mon),status:"Selected for active battlers"});
    return change(run);
  }
  if(action==="extract"){if(!canExtract(run))throw Error("Clear the current floor before extracting.");return finish(p,run,run.cleared===PYRAMID_FLOORS?"victory":"extracted",now,true);}
  if(action==="item"){itemAction(run,body);autoBenchPyramidFainted(run);return change(run);}
  if(["heldEquip","heldUnequip","heldTransfer"].includes(action)){managePyramidHeldItem(run,body);return change(run);}
  if(action==="boon"){selectBoon(p,run,body);return change(run);}
  if(run.phase==="boon")throw Error("Choose a Boon before entering this Act.");
  if(run.phase!=="reward")throw Error("Finish a room before claiming its rewards.");
  const reward=run.reward;
  if(action==="descend"){
    if((run.rewardDraft||run.room===3)&&run.floor===PYRAMID_FLOORS){preserveCurrentRewardLog(run);return finish(p,run,"victory",now,true);}
    const activeAlive=run.team.filter(m=>m.hp>0).length;
    if(run.expeditionVersion===1&&(!activeAlive||activeAlive!==Math.min(3,pyramidRoster(run).filter(m=>m.hp>0).length)))throw Error("Choose healthy reserves for the active lineup before ascending.");
    autoBenchPyramidFainted(run);preserveCurrentRewardLog(run);
    if(!run.rewardDraft&&run.room<3)run.room++;
    else{run.floor++;run.room=1;p.pyramidPrivate.floorLedger={floor:run.floor,complete:true,rooms:[]};}
    delete p.pyramidPrivate.meta;
    if(run.room===1&&pyramidActFloor(run.floor)===1)beginAct(p,run);else refreshRoute(p,run);
    return change(run);
  }
  if(action==="daycare"||action==="skipDaycare"){
    settleDayCare(run,reward,body);
  }else if(action==="draft"||action==="skipDraft"||action==="draftSkip"){
    resolveDraft(p,run,reward,body);
  }else if(action==="skipRelic"){
    if(!reward.relicOffers?.length)throw Error("No pending relic reward.");
    reward.relicOffers=[];reward.relicSkipped=true;record(run,"Skipped the relic reward.");
  }else if(action==="relic"){
    const relic=reward.relicOffers?.find(x=>x.id===body.relicId);
    if(!relic||hasRelic(run,relic.id))throw Error("Choose one of the offered Pyramid Relics.");
    addRelic(p,run,relic,reward.relicSource);reward.relicClaimed={id:relic.id,label:relic.label,description:relic.description,icon:relic.icon,rarity:relic.rarity||"common"};reward.relicOffers=[];
  }else if(action==="buy"){
    shopPurchase(p,run,body);
  }else if(action==="loot"){
    const i=reward.items.indexOf(body.item);if(i<0)throw Error("That loot is not available.");
    if(body.stash===true){
      if(body.targetId!=null)throw Error("Choose either a Pokémon or the run Bag.");
      addPyramidHeldItem(run,body.item);record(run,`Stored ${ITEMS[body.item].name} in the run Bag.`);
    }else{
      const m=member(run,body.targetId);equipPyramidGrantedItem(run,m,body.item);record(run,`${m.name} equipped ${ITEMS[body.item].name}.`);
    }
    reward.items.splice(i,1);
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
      if(revisedExpedition(run)){
        recruit.level=offer.recruitLevel||expeditionAverageLevel(run);
        recruit.hp=recruit.maxhp=maxhp(recruit);
        recruit.moves=recruitMoveIds(run,recruit).map(moveRow);
        recruit.learned=recruit.moves.map(m=>m.id);recruit.hp=recruit.maxhp=maxhp(recruit);recruit.status="";recruit.sleepTime=0;
      }else recruit.hp=Math.max(1,Math.ceil(recruit.maxhp*(hasRelic(run,"relic-nestSigil") ? .75 : .5)));
      recruit.item=null;refreshTraitView(recruit);
      reward.collectionUnlock=unlockPyramidSpecies(p,recruit.species);
      if(run.collectionVersion===PYRAMID_COLLECTION_VERSION){recruit.masterySpecies=reward.collectionUnlock.species;recruit.acquiredMoves=recruit.moves.map(m=>m.id);const nickname=collectionRecords(p)[recruit.masterySpecies]?.nickname;if(nickname){recruit.nickname=nickname;recruit.name=nickname;}}
      reward.recruit=recruit;reward.catchOutcome="caught";reward.catch=null;
      record(run,reward.collectionUnlock.new?`Caught ${recruit.species}. Unlocked ${reward.collectionUnlock.species} in the Pyramid collection.`:`Caught ${recruit.species} for this run.`,{kind:"catch",mon:logMon(recruit),unlock:reward.collectionUnlock.new?reward.collectionUnlock.species:null});
    }else if(rand(100)<Math.round(fleeRisk*100)){
      reward.catchOutcome="fled";reward.catch=null;
      record(run,`${offer.species} broke free and fled.`);
    }else if(!pyramidBallCount(run)){
      reward.catchOutcome="exhausted";reward.catch=null;
      record(run,`${offer.species} broke free. No Poké Balls remain.`);
    }else{
      offer.attempts=attempts+1;offer.fleeChance=fleeChance(run,offer.attempts);
      if(revisedExpedition(run)&&offer.baseChances){offer.chances=offer.baseChances;offer.chance=offer.baseChances.ball;delete offer.baseChances;}
      if(freshLoot(run)&&offer.attempts===1&&hasRelic(run,"relic-secondCast")){offer.chances=Object.fromEntries(Object.entries(offer.chances).map(([key,n])=>[key,Math.min(.95,n+.05)]));offer.chance=offer.chances.ball;noteRelic(run,"secondCast","+5 catch chance points");}
      reward.catchOutcome="failed";
      record(run,`${offer.species} broke free but is still nearby. Try another Poké Ball or leave.`);
    }
  }else if(action==="recruit"){
    if(!reward.recruit)throw Error("There is no caught Pokémon to recruit.");
    if(run.expeditionVersion===1){
      const roster=pyramidRoster(run),recruit=reward.recruit;
      if(roster.some(m=>m.id!==body.targetId&&m.species===recruit.species))throw Error("You already have that species in this expedition.");
      if(body.targetId==null){
        if(roster.length>=(run.coopMode?3:6))throw Error("Choose a member to replace in your full expedition.");
        (run.reserve??=[]).push(recruit);
        record(run,`${recruit.name} joined the expedition.`);
      }else{
        const list=run.team.some(m=>m.id===body.targetId)?run.team:run.reserve,i=list.findIndex(m=>m.id===body.targetId);
        if(i<0)throw Error("Choose a member to replace.");
        const old=list[i];if(old.item)addPyramidHeldItem(run,old.item);list[i]=recruit;reward.moves=reward.moves.filter(x=>x.id!==old.id);
        record(run,`${recruit.name} replaced ${old.name}.`);
      }
      reward.recruit=null;autoBenchPyramidFainted(run);evolveOffers(run,reward);
    }else{
    const i=run.team.findIndex(m=>m.id===body.targetId);if(i<0)throw Error("Choose a member to swap.");
    if(run.team.some((m,j)=>j!==i&&m.species===reward.recruit.species))throw Error("You already have that species on the run team.");
    const old=run.team[i];if(old.item)addPyramidHeldItem(run,old.item);run.team[i]=reward.recruit;reward.recruit=null;
    reward.moves=reward.moves.filter(x=>x.id!==old.id);record(run,`${run.team[i].species} replaced ${old.name}.`);evolveOffers(run,reward);
    }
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
