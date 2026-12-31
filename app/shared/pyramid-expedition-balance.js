// Isolated opt-in expedition rebalance. Legacy routes/seed domains never call
// these helpers. Selection only uses the committed room RNG and local catalog.
import {Dex} from "@pkmn/sim";
import {catalog,speciesData} from "./game-data.js";
const dex=Dex.forGen(4);
export const revisedExpedition=run=>run?.expeditionVersion===1;
export const expeditionAverageLevel=run=>Math.max(5,Math.round(run.team.reduce((n,m)=>n+m.level,0)/Math.max(1,run.team.length)));
const attack=m=>!!m&&m.category!=="Status"&&m.power>1;
const earlyUnsafe=new Set(["EFFECT_SELFDESTRUCT","EFFECT_EXPLOSION","EFFECT_OHKO","EFFECT_MULTI_HIT","EFFECT_DOUBLE_HIT","EFFECT_ROLLOUT","EFFECT_UPROAR"]);
function wildPowerCap(floor){return floor<=2?50:floor<=4?60:floor<=10?75:floor<=20?100:120;}
const learnset=(species,level)=>(speciesData(species).naturalLevelUp||speciesData(species).levelUp||[]).filter(x=>x.level<=level&&catalog.moves[x.move]);
export function expeditionWildMoves(species,level,floor,{recruit=false}={}){
 const s=speciesData(species),rows=new Map();
 for(const row of learnset(species,level))rows.set(row.move,row);
 const max=wildPowerCap(floor);
 const candidates=[...rows.values()].filter(row=>{
  const m=catalog.moves[row.move];
  if(recruit)return !["splash","teleport","celebrate","holdhands"].includes(m.id);
  if(m.category==="Status")return !["EFFECT_SLEEP","BATTLE_EFFECT_STATUS_SLEEP","EFFECT_YAWN","EFFECT_LEECH_SEED","EFFECT_TOXIC","EFFECT_RESTORE_HP","EFFECT_DESTINY_BOND","EFFECT_PERISH_SONG","EFFECT_METRONOME","EFFECT_EVASION_UP","EFFECT_MINIMIZE"].includes(m.effect)||floor>=8;
  return attack(m)&&m.power<=max&&!earlyUnsafe.has(m.effect)&&(m.accuracy||100)>=75;
 });
 const score=row=>{
  const m=catalog.moves[row.move],stab=s.types.includes(m.type)?1.4:1;
  const offense=m.category==="Physical"?s.baseStats.atk:s.baseStats.spa;
  return (m.power||0)*stab*(m.accuracy||100)/100*(.8+.2*offense/Math.max(1,s.baseStats.atk,s.baseStats.spa))+Math.min(10,row.level)*.1;
 };
 const attacks=candidates.filter(row=>attack(catalog.moves[row.move])).sort((a,b)=>score(b)-score(a)||b.level-a.level||a.move.localeCompare(b.move));
 if(!attacks.length)return [];
 const result=[attacks[0].move],types=new Set([catalog.moves[attacks[0].move].type]);
 for(const row of attacks){const m=catalog.moves[row.move];if(result.length>=3)break;if(!types.has(m.type)){types.add(m.type);result.push(m.id);}}
 const support=candidates.filter(row=>catalog.moves[row.move].category==="Status").sort((a,b)=>b.level-a.level||a.move.localeCompare(b.move));
 if(support.length&&result.length<4)result.push(support[0].move);
 for(const row of [...attacks,...support]){if(result.length>=4)break;if(!result.includes(row.move))result.push(row.move);}
 return result;
}
const abilityBlocks={Levitate:["Ground"],"Flash Fire":["Fire"],"Water Absorb":["Water"],"Volt Absorb":["Electric"],"Motor Drive":["Electric"],"Dry Skin":["Water"],"Soundproof":[]};
function counterAvailable(run,species){
 const attacks=run.team.filter(m=>m.hp>0).flatMap(m=>m.moves.filter(x=>x.pp>0).map(x=>catalog.moves[x.id])).filter(m=>m&&m.category!=="Status"&&(m.power||0)>0);
 if(!attacks.length)return true; // ordinary attrition/Struggle still applies.
 return (species.abilities||[""]).every(ability=>attacks.some(m=>dex.getImmunity(m.type,species.types)&&!(abilityBlocks[ability]||[]).includes(m.type)&&dex.getEffectiveness(m.type,species.types)>=-1));
}
const role=s=>{
 const b=s.baseStats;return b.atk>=b.spa&&b.atk>=b.def&&b.atk>=b.spd&&b.atk>=b.spe?"physical":b.spa>=b.atk&&b.spa>=b.def&&b.spa>=b.spd&&b.spa>=b.spe?"special":b.spe>=b.def&&b.spe>=b.spd?"fast":"defensive";
};
export function expeditionWildPick({run,level,rand,speciesList,stageMinimum,legendaryNames,totalStats,parents}){
 const floor=run.floor,low=Math.min(330,205+floor*5),normalMax=Math.min(510,315+floor*8),rareMax=Math.min(570,normalMax+65);
 const all=speciesList.filter(s=>!legendaryNames.has(s.name)&&!["Shedinja","Ditto","Smeargle"].includes(s.name)&&stageMinimum(s.name)<=level&&
  (floor>2||!parents.has(s.name)&&!s.types.some(t=>["Ghost","Steel","Rock"].includes(t)))&&
  totalStats(s)<=rareMax&&expeditionWildMoves(s.name,level,floor).length>0&&counterAvailable(run,s));
 const common=all.filter(s=>totalStats(s)>=low&&totalStats(s)<=normalMax);
 const rare=all.filter(s=>totalStats(s)>normalMax);
 const wantsRare=floor>=3&&rand(100)<(floor<=10?8:floor<=20?10:12);
 const pool=wantsRare&&rare.length?rare:common.length?common:all.filter(s=>totalStats(s)<=normalMax);
 if(!pool.length)return null;
 const known=new Set(run.team.flatMap(m=>speciesData(m.species,m.form)?.types||[])),roles=new Set(run.team.map(m=>role(speciesData(m.species,m.form))));
 const weights=pool.map(s=>1+2*s.types.filter(t=>!known.has(t)).length+Number(!roles.has(role(s))));
 let roll=rand(weights.reduce((n,w)=>n+w,0));
 for(let i=0;i<pool.length;i++){roll-=weights[i];if(roll<0)return {species:pool[i],rare:totalStats(pool[i])>normalMax,normalMax};}
 return {species:pool.at(-1),rare:totalStats(pool.at(-1))>normalMax,normalMax};
}
export function revivalOpportunityCount(run){
 const n=Math.max(0,Math.floor(Number(run.revivalOpportunities)||0)),carried=Math.max(0,Number(run.supplies?.revive)||0)+Math.max(0,Number(run.supplies?.maxrevive)||0);
 return Math.max(n,carried+Number(!!run.boonUses?.rescueClimb)+Number(!!run.relicUses?.campfireClimb));
}
export function spendRevivalOpportunity(run,apply){
 const count=revivalOpportunityCount(run);
 const result=apply();if(!result)return false;
 run.revivalOpportunities=count+1;return result;
}
export function expeditionDangerReviveChance(kind){return kind==="elite"?5:kind==="champion"?15:0;}
export function pyramidExpeditionKit(kit){
 if(kit?.id!=="tier4")return kit;
 return {...kit,description:"Full recovery supplies and an extra Max Potion and Ultra Ball.",supplies:{...kit.supplies,maxrevive:0,maxpotion:(kit.supplies.maxpotion||0)+1,ultraBall:(kit.supplies.ultraBall||0)+1}};
}
const newRelicDescriptions={
 "relic-firstAidBadge":"Run Revives restore 75% max HP instead of 50%. Rescue revivals restore 50% instead of 25%.",
 "relic-campfireToken":"Once per climb, a Recovery room revives one fainted teammate (25% HP).",
 "relic-nestSigil":"The first throw at each defeated wild Pokémon gains +5 catch percentage points (up to 95%).",
 "relic-stockLedger":"Potions, Ethers and Status Cures cost 15% less at future Supply Shops (40% total discount cap).",
};
export const expeditionRelic=(run,relic)=>revisedExpedition(run)&&newRelicDescriptions[relic.id]?{...relic,description:newRelicDescriptions[relic.id]}:relic;
export const expeditionBoon=(run,boon)=>run.lootVersion===1&&boon.id==="medic"?{...boon,description:"Living active Pokémon recover 4% max HP after each victory."}:revisedExpedition(run)&&boon.id==="rescue"?{...boon,description:"Once per climb, revive the first fainted teammate to 25% HP after a Guardian or Champion victory."}:boon;
