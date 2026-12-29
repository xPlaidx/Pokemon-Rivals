import { noteCoopCounter } from "./cooperative-research.js";
// Battle Pyramid: all Pokémon, progress, loot and battle state belong only to
// one disposable expedition. Outside the run only entry tickets, marks, BP
// and the compact attempt record change. The seed and simulator checkpoint
// live in a separate server-private field, never in the player response.
import { catalog, speciesData } from "./game-data.js";
import { movesFor } from "./battle.js";
import { totalExperience } from "./pokemon-growth.js";
import { applyBuild, pickBuilds } from "./builds.js";
import { idleReservationIds } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { regionChampion } from "./region-content.js";
import { towerOf, rng, grantBattlePoints, bpLeftToday, applyTowerState } from "./battle-tower.js";
import { gameDay } from "./reset-clock.js";
import { randomTraits, STAT_KEYS } from "./individuals.js";
import { catchChance } from "./economy.js";
import { eggWin } from "./eggs.js";
import { NATURE_NAMES, natureEffect } from "./natures.js";
import { AI, trainerAiFlags } from "./trainer-ai.js";
import { hasForms, formOf, formSpecies, BATTLE_ONLY } from "./forms.js";

export const PYRAMID_VERSION = 1;
export const PYRAMID_FLOORS = 30;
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
  {id:"relic-oakJournal",label:"Oak’s Field Journal",description:"Gain one extra level after Elite victories, capped by the floor.",icon:"luckyegg"},
  {id:"relic-goldenPurse",label:"Golden Purse",description:"Earn 10% more run Pokédollars from each victory.",icon:"amuletcoin"},
  {id:"relic-healingStone",label:"Healing Stone",description:"Living Pokémon recover 5% max HP after every victory.",icon:"smoothrock"},
  {id:"relic-ppCharm",label:"PP Charm",description:"Restore 2 PP to each known move on living Pokémon after every Guardian or Champion.",icon:"elixir"},
  {id:"relic-apricornCharm",label:"Apricorn Charm",description:"Wild catch chance +5 percentage points (up to 95%); flee risk −5 points (minimum 5%).",icon:"friendball"},
  {id:"relic-merchantToken",label:"Merchant Token",description:"Get 10% off at future Supply Shops.",icon:"luckincense"},
  {id:"relic-sunBadge",label:"Sun Badge",description:"Clear status on living Pokémon after every Elite victory.",icon:"soothebell"},
  {id:"relic-supplyCompass",label:"Supply Compass",description:"Find one extra ordinary run supply after Guardian or Champion victories.",icon:"scopelens"},
]);
const hasRelic=(run,id)=>!!run.relics?.some(relic=>relic.id===id);
const relicOf=id=>PYRAMID_RELICS.find(relic=>relic.id===id);
const unownedRelics=run=>PYRAMID_RELICS.filter(relic=>!hasRelic(run,relic.id));


export const PYRAMID_ENVIRONMENT = {background:"building",location:"Battle Pyramid",method:"land",methodName:"Battle Pyramid",label:"Pyramid ruins"};
const FACILITIES = ["tower","factory","hall","castle","arcade"];
export const PYRAMID_LEVEL_CAP = 100;
// Room XP cannot over-level a run before its depth. An aggressive three-fight
// route earns a head start without reaching final evolutions at an early floor.
const FLOOR_LEVEL_CAPS = [10,14,18,22,25,28,31,34,37,40];
export const pyramidFloorLevelCap=floor=>floor<=10?FLOOR_LEVEL_CAPS[floor-1]:Math.min(PYRAMID_LEVEL_CAP,40+3*(floor-10));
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
const hasSilver = p => FACILITIES.some(f => {
  const record=f==="tower"?p.tower:p.tower?.[f];
  return [record,record?.doubles].some(x => x?.symbols?.silver || x?.symbols?.gold);
});
export const pyramidUnlocked = p => !!p?.simulated || (regionChampion(p,"sinnoh") && hasSilver(p));
export function pyramidOf(p) { return towerOf(p).pyramid ??= {best:0,bestAct:0,champions:[],symbols:{},run:null}; }
export const pyramidFreeToday = (p,now=Date.now()) => !!p.simulated || p.tower?.pyramid?.free?.day!==gameDay(now);
export function pyramidAccess(p,now=Date.now()) { return {unlocked:pyramidUnlocked(p),freeToday:pyramidFreeToday(p,now),entryTickets:pyramidFreeToday(p,now)?0:1,bpLeft:bpLeftToday(p,now)}; }
const parents=new Map();
for(const s of Object.values(catalog.pokemon))for(const e of s.evolutions||[])if(speciesData(e.target))parents.set(e.target,s.name);
parents.set("Shedinja","Nincada");
export function earliestPyramidSpecies(species) {
  let cur=species, seen=new Set();
  while(parents.has(cur)&&!seen.has(cur)){seen.add(cur);cur=parents.get(cur);}
  return cur;
}
const speciesList=Object.values(catalog.pokemon);
function makeMon(source,species,level,id,rand,initial=false) {
  // Individual identity, IVs, nature and ability slot can carry to the rental
  // copy, but trained EVs, learned moves, status, item, PP Ups do not.
  const traits=randomTraits(species,rand), sourceSlot=source?.abilitySlot??traits.abilitySlot;
  const same=source?.species===species;
  const data=speciesData(species);
  const form=hasForms(species)?(same&&!BATTLE_ONLY[species]?formOf(species,source.form):formOf(species,0)):undefined;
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
const floorRandom=(p,run,salt=0)=>rng((p.pyramidPrivate.seed^Math.imul(run.floor,0x6d2b79f5)^Math.imul(run.room,0x6c8e9cf5)^salt)>>>0);
function route(p,run) {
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
  if(!pyramidUnlocked(p))throw Error("Become Sinnoh Champion and earn a Silver Frontier mark first.");
  if(hasOtherRun(p)||p.tower?.pyramid?.run)throw Error("Finish your current run or encounter first.");
  const ids=body?.ids;
  if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3)throw Error("Choose 3 different owned Pokémon.");
  const owned=ids.map(id=>p.party.find(c=>c.id===id));
  if(owned.some(c=>!c))throw Error("Choose Pokémon from your collection.");
  if(ids.some(id=>!available(p,id)))throw Error("A chosen Pokémon is away on an expedition, at Day Care or Training Camp.");
  const builds=pickBuilds(p,ids,body.builds);
  const free=pyramidFreeToday(p,now);
  if(!free&&!(p.tickets>=1))throw Error("You need 1 expedition ticket for another run today.");
  const id=`pyr-${now}-${crypto.randomUUID()}`;
  const rand=rng(seed);
  const team=owned.map((c,i)=>({...makeMon(applyBuild(p,c,builds[c.id]),earliestPyramidSpecies(c.species),5,`${id}-${i}`,rand,true),sourceId:c.id}));
  if(new Set(team.map(m=>m.species)).size!==3)throw Error("Choose three different evolutionary families.");
  const run={id,revision:1,startedAt:now,floor:1,act:1,actFloor:1,room:1,cleared:0,clearedAct:0,champions:[],boons:[],boonOffers:[],boonUses:{},relics:[],phase:"boon",team,nodes:[],reward:null,
    supplies:{potion:2,ether:1,revive:0,antidote:1,ball:0,evolutionToken:0,natureMint:0,abilityPill:0},money:0,moneyEarned:0,moneySpent:0,bankedBP:0,unbankedBP:0,cappedBP:0,history:[]};
  const state=pyramidOf(p);
  p.pyramidPrivate={seed:seed>>>0};
  beginAct(p,run);
  if(!p.simulated){if(free)state.free={day:gameDay(now)};else p.tickets--;}
  state.run=run;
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
const legendaryNames=new Set("Articuno,Zapdos,Moltres,Mewtwo,Mew,Raikou,Entei,Suicune,Lugia,Ho-Oh,Celebi,Regirock,Regice,Registeel,Latias,Latios,Kyogre,Groudon,Rayquaza,Jirachi,Deoxys,Uxie,Mesprit,Azelf,Dialga,Palkia,Heatran,Regigigas,Giratina,Cresselia,Phione,Manaphy,Darkrai,Shaymin,Arceus".split(","));
const totalStats=s=>Object.values(s.baseStats).reduce((sum,x)=>sum+x,0);
const opponentPool=floor=>speciesList.filter(s=>!legendaryNames.has(s.name)&&s.name!=="Shedinja"&&s.name!=="Ditto"&&s.name!=="Smeargle"&&
  totalStats(s)>=Math.min(450,180+Math.max(0,floor-2)*20)&&totalStats(s)<=Math.min(600,310+floor*28));
function foeTeam(p,run,kind) {
  const rand=floorRandom(p,run,0x2232b21f);
  const average=Math.round(run.team.reduce((sum,m)=>sum+m.level,0)/3);
  const act=pyramidAct(run.floor);
  const level=Math.min(PYRAMID_LEVEL_CAP,Math.max(5,average+(kind==="champion"?3+act:kind==="elite"?1:kind==="guardian"?2:-1)));
  const count=kind==="wild"?1:kind==="champion"?3:kind==="trainer"?(run.floor<5?1:act===3?3:2):kind==="elite"?(act===1?2:3):run.floor>=7?3:run.floor>=3?2:1;
  const pool=opponentPool(run.floor).filter(s=>(kind!=="champion"||totalStats(s)>=425+25*act)&&naturalMoves(s.name,level).some(id=>catalog.moves[id]?.power>0));
  const chosen=[];
  for(let i=0;i<count;i++){
    const choices=pool.filter(s=>!chosen.some(m=>m.species===s.name));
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
  return chosen;
}
const heldBasic=["oranberry","sitrusberry","cheriberry","chestoberry","lumberry","blackbelt","charcoal","mysticwater","magnet","miracleseed","sharpbeak","silkscarf","hardstone","nevermeltice"];
const heldAdvanced=["leftovers","shellbell","expertbelt","lifeorb","choicescarf","choiceband","choicespecs","focussash","scopeLens".toLowerCase(),"wiseglasses","muscleband","lightclay"];
const traitSupplyNames={natureMint:"Nature Mint",abilityPill:"Ability Pill"};
export const pyramidFleeChance=(attempts,reduction=0)=>Math.max(5,Math.min(75,15*(Math.max(0,attempts)+1))-reduction)/100;
const fleeChance=(run,attempts)=>pyramidFleeChance(attempts,(hasBoon(run,"calming")?10:0)+(hasRelic(run,"relic-apricornCharm")?5:0));
function addRelic(run,relic,source){
  if(!relicOf(relic.id)||hasRelic(run,relic.id))throw Error("You already have that Pyramid Relic.");
  (run.relics??=[]).push({...relicOf(relic.id),source,floor:run.floor});
  record(run,`Gained Pyramid Relic: ${relic.label}.`);
}
function relicOffers(p,run,kind,reward){
  const pool=unownedRelics(run);
  if(!pool.length)return;
  const rand=floorRandom(p,run,0x118d3779);
  if(!(kind==="champion"&&run.floor<PYRAMID_FLOORS||kind==="elite"&&run.floor>=2&&rand(5)===0||kind==="event"&&run.floor>=3&&rand(8)===0))return;
  const offers=[];
  while(offers.length<2&&pool.length){const pick=pool.splice(rand(pool.length),1)[0];offers.push({...pick});}
  reward.relicOffers=offers;reward.relicSource=kind;
}

function rewardFor(p,run,kind) {
  const rand=floorRandom(p,run,0xc82db003);
  const reward={items:[],moves:[],evolutions:[],catch:null,catchOutcome:null,recruit:null,evolved:[],shop:null,moneyEarned:0,relicOffers:[],relicSource:null};
  if(kind!=="supply"&&(["elite","guardian","champion"].includes(kind)||rand(3)===0)){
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
    const price=Math.ceil(listPrice*(100-discount)/100);
    items.push({id,label:base.label,price,stock,...(price!==listPrice?{listPrice}: {}),...(relic?{kind:"relic",description:relic.description,icon:relic.icon}:{})});
  };
  add("ball",2+rand(3));add("potion",2+rand(2));add("ether",1+rand(2));add("antidote",1+rand(2));add("revive",1);
  if(run.floor>=2){
    add("evolutionToken",1);
    if(rand(3)===0)add(rand(2)===0?"natureMint":"abilityPill",1);
  }
  const relicRand=floorRandom(p,run,0xe47251ae),pool=unownedRelics(run);
  if(run.floor>=3&&pool.length&&relicRand(6)===0){const relic=pool[relicRand(pool.length)];add(relic.id,1,relic);}
  return {items};
}
function shopPurchase(run,body){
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
  if(relic)addRelic(run,relic,"shop");
  else supply(run,row.id,qty);
  record(run,`Bought ${qty} × ${row.label} for ₽${total}.`);
  evolveOffers(run,run.reward);
}

function growth(run,kind,reward) {
  // Branching fights reward more levels than safe rooms. Since there are at
  // least 60 fights per clear. A conservative path grows to about 36/67/98
  // at the three Champions, while aggressive routes reach 40/70/100.
  const step=(kind==="elite"||kind==="champion"?3:kind==="guardian"||kind==="trainer"?2:1)+(isBoss(kind)&&hasBoon(run,"scholar")?1:0)+(kind==="elite"&&hasRelic(run,"relic-oakJournal")?1:0);
  const cap=pyramidFloorLevelCap(run.floor);
  for(const m of run.team){
    if(m.hp<=0)continue;
    const old=m.level,newLevel=Math.max(old,Math.min(cap,old+step));
    if(newLevel===old)continue;
    const gain=totalExperience(m.species,newLevel)-totalExperience(m.species,old);
    m.earnedXP+=gain;
    m.level=newLevel;
    const next=maxhp(m);
    m.hp=Math.min(next,m.hp+Math.max(0,next-m.maxhp));m.maxhp=next;refreshTraitView(m);
    for(const {move,level} of naturals(m.species))if(level>old&&level<=newLevel&&!m.learned.includes(move)&&catalog.moves[move]){
      m.learned.push(move);
      reward.moves.push({id:m.id,move});
    }
    record(run,`${m.name} grew to Lv. ${m.level} (+${gain} XP).`);
  }
}
function winBoons(p,run,kind){
  const hpPercent=(hasBoon(run,"medic")?8:0)+(hasRelic(run,"relic-healingStone")?5:0);
  const ppBonus=(hasBoon(run,"reserves")?1:0)+(isBoss(kind)&&hasRelic(run,"relic-ppCharm")?2:0);
  for(const m of run.team)if(m.hp>0){
    if(hpPercent)m.hp=Math.min(m.maxhp,m.hp+Math.max(1,Math.ceil(m.maxhp*hpPercent/100)));
    if(ppBonus)for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+ppBonus);
    if(isBoss(kind)&&hasBoon(run,"herbal")||kind==="elite"&&hasRelic(run,"relic-sunBadge")){m.status="";m.sleepTime=0;}
  }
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
function evolveOffers(run,reward){
  reward.evolutions=run.team.filter(m=>m.hp>0&&!reward.evolved?.includes(m.id)).map(m=>{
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
  }).filter(x=>x.targets.length);
}
function bank(p,run,now){
  const before=run.unbankedBP, paid=grantBattlePoints(p,before,now);
  run.bankedBP+=paid;run.cappedBP+=before-paid;run.unbankedBP=0;
  record(run,`Secured ${paid} BP${before-paid?` · ${before-paid} over the daily cap`:""}.`);
  return paid;
}
function finish(p,run,reason,now,secure=false){
  const state=pyramidOf(p);
  if(secure)bank(p,run,now);
  state.best=Math.max(state.best||0,run.cleared);state.bestAct=Math.max(state.bestAct||0,run.clearedAct||0);
  state.lastRun={id:run.id,cleared:run.cleared,act:run.act,clearedAct:run.clearedAct,champions:[...run.champions],boons:run.boons.map(boon=>({...boon})),relics:run.relics.map(relic=>({...relic})),bankedBP:run.bankedBP,forfeitedBP:run.unbankedBP,cappedBP:run.cappedBP,moneyEarned:run.moneyEarned||0,moneySpent:run.moneySpent||0,moneyDiscarded:run.money||0,reason,at:now};
  state.run=null;delete p.pyramidPrivate;
  return state.lastRun;
}
function completeRoom(p,run,kind,now,reward=rewardFor(p,run,kind),combat=false){
  run.phase="reward";run.reward=reward;run.nodes=[];
  if(combat){
    growth(run,kind,reward);
    const money=Math.floor(pyramidBattleMoney(run.floor,kind)*(100+(hasBoon(run,"prospector")?20:0)+(hasRelic(run,"relic-goldenPurse")?10:0))/100);
    run.money=(run.money||0)+money;run.moneyEarned=(run.moneyEarned||0)+money;reward.moneyEarned=money;
    record(run,`Earned ₽${money} for this run.`);
    const rand=floorRandom(p,run,0x618aa11);
    if(isBoss(kind)){supply(run,"potion",kind==="champion"?2:1);if(run.floor%2===0&&run.floor<PYRAMID_FLOORS)supply(run,"evolutionToken");if(run.floor%3===0||kind==="champion")supply(run,"revive");else supply(run,rand(2)===0?"ether":"ball");}
    else if(kind==="wild"){if(rand(3)===0)supply(run,"ball");}
    else supply(run,["potion","ether","ball","antidote"][rand(4)],kind==="elite"?2:1);
    winBoons(p,run,kind);
  }
  traitLoot(p,run,kind);
  let paid=0;
  if(isBoss(kind)){
    run.cleared=run.floor;
    run.unbankedBP+=PYRAMID_BP[run.floor-1];
    const state=pyramidOf(p);state.best=Math.max(state.best||0,run.cleared);
    if(kind==="champion"){
      run.clearedAct=run.act;run.champions.push(run.act);
      state.bestAct=Math.max(state.bestAct||0,run.clearedAct);
      state.champions=[...new Set([...(state.champions||[]),run.act])].sort((a,b)=>a-b);
      record(run,`Defeated the Act ${ACT_ROMAN[run.act-1]} Champion.`);
    }
    if(run.cleared===10)state.symbols.silver=true;
    if(run.cleared===PYRAMID_FLOORS){state.symbols.silver=true;state.symbols.gold=true;}
    if(PYRAMID_CHECKPOINTS.includes(run.cleared))paid=bank(p,run,now);
  }
  relicOffers(p,run,kind,reward);
  evolveOffers(run,reward);
  return paid;
}
function nonCombat(p,run,kind,now){
  const rand=floorRandom(p,run,0x9bc1142);
  if(kind==="supply"){
    const reward=rewardFor(p,run,kind);reward.shop=openSupplyShop(p,run);
    record(run,"Found a Supply Shop. Buy supplies with your earned run Pokédollars.");
    completeRoom(p,run,kind,now,reward);
    return;
  }else if(kind==="recovery"){
    for(const m of run.team)if(m.hp>0){m.hp=Math.min(m.maxhp,m.hp+Math.ceil(m.maxhp*.35));m.status="";m.sleepTime=0;for(const move of m.moves)move.pp=Math.min(move.maxpp,move.pp+Math.ceil(move.maxpp*.2));}
    record(run,"Recovered 35% HP, 20% max PP and cleared status.");
  }else{
    const i=rand(3);
    if(i===0){supply(run,"evolutionToken");record(run,"An ancient shrine yielded an Evolution shard.");}
    else if(i===1){supply(run,"ball",2);supply(run,"potion");record(run,"Found 2 Poké Balls and a Potion.");}
    else{for(const m of run.team)if(m.hp>0)m.hp=Math.max(1,m.hp-Math.ceil(m.maxhp*.1));supply(run,"revive");record(run,"An ancient trap took 10% HP, but yielded a Revive.");}
  }
  completeRoom(p,run,kind,now);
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
  if(["supply","event","recovery"].includes(kind)){run.selected=node;nonCombat(p,run,kind,now);change(run);return null;}
  const healthy=run.team.filter(m=>m.hp>0);
  const first=lead?healthy.find(m=>m.id===lead):healthy[0];
  if(!first)throw Error("Choose a healthy Pokémon to lead.");
  const foes=foeTeam(p,run,kind);
  const trainer={id:`pyramid-${run.floor}-${run.room}`,name:kind==="champion"?championName(run.floor):kind==="guardian"?`Pyramid Guardian ${run.floor}`:kind==="elite"?"Elite Explorer":kind==="wild"?"Wild Pokémon":"Pyramid Explorer",pic:kind==="champion"?CHAMPIONS[run.act-1].pic:kind==="guardian"?"sinnoh_veteran":kind==="elite"?"sinnoh_ace_trainer_male":"sinnoh_ruin_maniac",...(kind==="champion"?{kind:"champion",pyramidChampion:true,pyramidAct:run.act}:{})};
  const setup={node,trainer,foes,playerTeam:[first,...run.team.filter(m=>m.id!==first.id)].map(pyramidSet),opponentTeam:foes.map(pyramidSet),
    ai:kind==="wild"?AI.CHECK_BAD_MOVE:trainerAiFlags({kind:isBoss(kind)?"champion":"elite"})|(kind==="champion"?AI.TOWER_MATCHUP|AI.SETUP_FIRST_TURN:0)};
  run.phase="battle";run.nodes=[];run.selected=node;run.reward=null;change(run);
  p.pyramidPrivate.meta={trainer,node,foes,ai:setup.ai};
  return setup;
}
export function applyPyramidConditions(b,run){
  applyTowerState(b,{team:run.team.map(m=>({id:m.id,state:{hp:m.hp,maxhp:m.maxhp,pp:Object.fromEntries(m.moves.map(x=>[x.id,x.pp])),status:m.status}}))});
  for(const mon of b.p1.pokemon){const m=run.team.find(x=>x.id===mon.set.rivalsId);if(m?.status==="slp"&&mon.statusState)m.sleepTime&&(mon.statusState.time=m.sleepTime);}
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
export function settlePyramidBattle(p,e,now=Date.now()){
  const run=p.tower?.pyramid?.run;
  if(!run||run.phase!=="battle"||!e.battle.ended||e.settled)return false;
  e.settled=true;
  eggWin(p); // Like every other Frontier facility, a completed battle credits incubating eggs once.
  const won=e.battle.p2.pokemon.every(m=>m.fainted)&&e.battle.p1.pokemon.some(m=>!m.fainted);
  const boss=p.pyramidPrivate.meta?.node?.kind==="champion";
  syncPyramidConditions(run,e.battle);
  change(run);
  if(!won){const last=finish(p,run,"defeat",now);e.result={tower:{lost:true,won:false,cleared:last.cleared,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:last.clearedAct,champions:last.champions,bp:0,bankedBP:last.bankedBP,forfeitedBP:last.forfeitedBP,facility:"pyramid"}};return true;}
  noteCoopCounter(p,"frontier",1,now);
  const meta=p.pyramidPrivate.meta,kind=meta.node.kind;
  const reward=rewardFor(p,run,kind);
  if(kind==="wild"){
    const foe=meta.foes[0],target=e.battle.p2.pokemon[0];
    for(const move of foe.moves){const actual=target.baseMoveSlots.find(x=>x.id===move.id);if(actual)move.pp=actual.pp;}
    reward.catch={species:foe.species,level:foe.level,chance:Math.min(.95,catchChance(foe.species,{hp:0,maxhp:target.maxhp,status:""},"basic")+(hasRelic(run,"relic-apricornCharm") ? 0.05 : 0)),attempts:0,fleeChance:fleeChance(run,0)};
  }
  const paid=completeRoom(p,run,kind,now,reward,true);
  delete p.pyramidPrivate.battleData;
  // Only the private wild recruit candidate survives the battle; no future
  // opponent is sent to the client.
  if(kind!=="wild")delete p.pyramidPrivate.meta;
  e.result={tower:{won:true,lost:false,cleared:run.cleared,floor:run.floor,room:run.room,act:run.act,actFloor:run.actFloor,champion:boss,clearedAct:run.clearedAct,champions:[...run.champions],bp:paid,bankedBP:run.bankedBP,unbankedBP:run.unbankedBP,runMoneyEarned:reward.moneyEarned,runMoney:run.money,facility:"pyramid"}};
  return true;
}
const member=(run,id)=>{const m=run.team.find(x=>x.id===id);if(!m)throw Error("Choose a Pokémon from this run.");return m;};
function itemAction(run,body){
  const m=member(run,body.targetId),k=body.item;
  if(!["potion","ether","revive","antidote","natureMint","abilityPill"].includes(k)||!(run.supplies[k]>0))throw Error("You don't have that run supply.");
  if(k==="potion"){if(m.hp<=0||m.hp===m.maxhp)throw Error("Choose an injured Pokémon that can still battle.");m.hp=Math.min(m.maxhp,m.hp+Math.max(20,Math.ceil(m.maxhp*.3)));}
  else if(k==="revive"){if(m.hp>0)throw Error("Choose a fainted Pokémon.");m.hp=Math.max(1,Math.ceil(m.maxhp/2));}
  else if(k==="antidote"){if(m.hp<=0||!m.status)throw Error("Choose a Pokémon with a status condition.");m.status="";m.sleepTime=0;}
  else if(k==="natureMint"){
    if(!NATURE_NAMES.includes(body.nature)||body.nature===m.nature)throw Error("Choose a different valid nature.");
    m.nature=body.nature;refreshTraitView(m);
    run.supplies[k]--;record(run,`${m.name} now has a ${m.nature} nature for this run.`);
    if(run.reward)evolveOffers(run,run.reward);
    return;
  }else if(k==="abilityPill"){
    const abilities=dataOf(m).abilities,slot=abilities.indexOf(body.ability);
    if(slot<0||body.ability===m.ability)throw Error("Choose a different ability available to this Pokémon.");
    m.ability=body.ability;m.abilitySlot=slot;refreshTraitView(m);
    run.supplies[k]--;record(run,`${m.name} now has ${m.ability} for this run.`);
    return;
  }else{const move=m.moves.find(x=>x.id===body.move);if(!move||move.pp>=move.maxpp)throw Error("Choose a move with missing PP.");move.pp=Math.min(move.maxpp,move.pp+10);}
  run.supplies[k]--;record(run,`Used ${k} on ${m.name}.`);
}
function canExtract(run){return (run.phase==="reward"&&run.room===3&&run.cleared===run.floor)||(["route","boon"].includes(run.phase)&&run.room===1&&run.cleared>0&&run.cleared===run.floor-1);}
export function pyramidAction(p,body,now=Date.now()){
  const run=requirePyramidRun(p,body.id,body.revision), action=body.action;
  if(action==="abandon")return finish(p,run,"abandoned",now);
  if(run.phase==="battle")throw Error("Finish this battle first.");
  if(action==="extract"){if(!canExtract(run))throw Error("Clear the current floor before extracting.");return finish(p,run,run.cleared===PYRAMID_FLOORS?"victory":"extracted",now,true);}
  if(action==="item"){itemAction(run,body);return change(run);}
  if(action==="boon"){selectBoon(p,run,body);return change(run);}
  if(run.phase==="boon")throw Error("Choose a Boon before entering this Act.");
  if(run.phase!=="reward")throw Error("Finish a room before claiming its rewards.");
  const reward=run.reward;
  if(action==="descend"){
    if(run.room===3&&run.floor===PYRAMID_FLOORS)return finish(p,run,"victory",now,true);
    if(run.room<3)run.room++;
    else{run.floor++;run.room=1;}
    delete p.pyramidPrivate.meta;
    if(run.room===1&&pyramidActFloor(run.floor)===1)beginAct(p,run);else refreshRoute(p,run);
    return change(run);
  }
  if(action==="relic"){
    const relic=reward.relicOffers?.find(x=>x.id===body.relicId);
    if(!relic||hasRelic(run,relic.id))throw Error("Choose one of the offered Pyramid Relics.");
    addRelic(run,relic,reward.relicSource);reward.relicOffers=[];
  }else if(action==="buy"){
    shopPurchase(run,body);
  }else if(action==="loot"){
    const i=reward.items.indexOf(body.item);if(i<0)throw Error("That loot is not available.");
    const m=member(run,body.targetId);m.item=body.item;reward.items.splice(i,1);record(run,`${m.name} equipped ${body.item}.`);
  }else if(action==="learn"){
    const i=reward.moves.findIndex(x=>x.id===body.targetId&&x.move===body.move);
    if(i<0)throw Error("That move was not offered.");
    const m=member(run,body.targetId);
    if(m.moves.some(x=>x.id===body.move))throw Error("That move is already known.");
    if(m.moves.length===4){const j=m.moves.findIndex(x=>x.id===body.replace);if(j<0)throw Error("Choose a move to replace.");m.moves[j]=moveRow(body.move);}
    else m.moves.push(moveRow(body.move));
    reward.moves.splice(i,1);record(run,`${m.name} learned ${catalog.moves[body.move].name}.`);evolveOffers(run,reward);
  }else if(action==="evolve"){
    const offer=reward.evolutions.find(x=>x.id===body.targetId),cost=offer?.costs?.[body.species];
    if(cost===undefined||run.supplies.evolutionToken<cost)throw Error("That evolution is not available.");
    const m=member(run,body.targetId),from=m.species,oldMax=m.maxhp;
    run.supplies.evolutionToken-=cost;m.species=body.species;if(m.name===from)m.name=m.species;
    if(hasForms(m.species))m.form=formOf(m.species,m.form);else delete m.form;
    const d=dataOf(m);m.ability=d.abilities[m.abilitySlot]||d.abilities[0];
    if(m.species==="Shedinja")m.gender="N";
    m.maxhp=maxhp(m);m.hp=Math.max(1,Math.min(m.maxhp,m.hp+Math.max(0,m.maxhp-oldMax)));refreshTraitView(m);
    for(const move of naturalMoves(m.species,m.level))if(!m.learned.includes(move)){m.learned.push(move);reward.moves.push({id:m.id,move});}
    record(run,`${from} evolved into ${m.species}.`);
    // One evolution per reward screen; subsequent evolutions require another
    // room. This prevents immediately chain-evolving on a single shard cache.
    (reward.evolved??=[]).push(m.id);evolveOffers(run,reward);
  }else if(action==="catch"){
    if(!reward.catch||!p.pyramidPrivate.meta?.foes?.[0])throw Error("No defeated wild Pokémon is available.");
    if(!run.supplies.ball)throw Error("Find a Poké Ball in the Pyramid first.");
    run.supplies.ball--;
    const offer=reward.catch,attempts=offer.attempts||0;
    // Each paid throw gets its own private deterministic pair of rolls. A
    // retry at the same persisted revision cannot spend a second ball, and a
    // refresh or server restart cannot reroll either capture or flee.
    const rand=floorRandom(p,run,(0xfa810213^Math.imul(attempts,0x3b9aca07))>>>0);
    const fleeRisk=fleeChance(run,attempts);
    if(rand(1000000)<Math.floor(offer.chance*1000000)){
      const recruit=structuredClone(p.pyramidPrivate.meta.foes[0]);recruit.id=`${run.id}-recruit-${run.floor}-${run.room}`;
      recruit.hp=Math.max(1,Math.ceil(recruit.maxhp/2));recruit.item=null;refreshTraitView(recruit);
      reward.recruit=recruit;reward.catchOutcome="caught";reward.catch=null;
      record(run,`Caught ${recruit.species} for this run only.`);
    }else if(rand(100)<Math.round(fleeRisk*100)){
      reward.catchOutcome="fled";reward.catch=null;
      record(run,`${offer.species} broke free and fled.`);
    }else if(!run.supplies.ball){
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
  return change(run);
}
export function abandonPyramid(p,now=Date.now()){
  const run=p.tower?.pyramid?.run;return run?finish(p,run,"abandoned",now):null;
}
