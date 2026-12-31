import {catalog,speciesData} from "./game-data.js";
import {movesFor} from "./battle.js";
import {pyramidStarterTechniques} from "./pyramid-starter-techniques.js";

export const PYRAMID_STARTING_LOADOUT_VERSION=1;
export const PYRAMID_MOVE_TIERS=Object.freeze([
 {id:"default",label:"Starting",floor:0,rank:0,damage:0,support:0},
 {id:"apprentice",label:"Apprentice",floor:3,rank:0,damage:25,support:3},
 {id:"skilled",label:"Skilled",floor:8,rank:2,damage:250,support:20},
 {id:"expert",label:"Expert",floor:15,rank:4,damage:1000,support:60},
 {id:"master",label:"Master",floor:22,rank:6,damage:1800,support:90},
 {id:"summit",label:"Summit",floor:30,rank:8,damage:3000,support:150},
 {id:"apex",label:"Apex",floor:30,rank:10,damage:3000,support:150},
].map(Object.freeze));
// Existing default moves at Lv5 never become locked by an update. Newly
// available fixed damage, OHKO, variable damage and exceptional tools must
// reach maximum mastery before being equipped at level 5.
const apexEffects=new Set(["EFFECT_OHKO","EFFECT_DRAGON_RAGE","EFFECT_SONICBOOM","EFFECT_LEVEL_DAMAGE","EFFECT_SUPER_FANG","EFFECT_COUNTER","EFFECT_MIRROR_COAT","BATTLE_EFFECT_METAL_BURST","EFFECT_ENDEAVOR","EFFECT_PERISH_SONG","EFFECT_DESTINY_BOND","EFFECT_SKETCH","EFFECT_TRANSFORM","EFFECT_METRONOME","EFFECT_BIDE"]);
const severeStatus=new Set(["EFFECT_SLEEP","BATTLE_EFFECT_STATUS_SLEEP","EFFECT_YAWN","EFFECT_BELLY_DRUM","EFFECT_SPECIAL_ATTACK_UP_2","BATTLE_EFFECT_SP_ATK_UP_2","EFFECT_ATTACK_UP_2","EFFECT_DRAGON_DANCE","EFFECT_CALM_MIND","EFFECT_BULK_UP","EFFECT_RESTORE_HP","EFFECT_SOFTBOILED","EFFECT_SYNTHESIS","EFFECT_MOONLIGHT","BATTLE_EFFECT_HEAL_HALF_REMOVE_FLYING_TYPE","EFFECT_REST","EFFECT_TOXIC","EFFECT_LEECH_SEED","EFFECT_WISH","EFFECT_BATON_PASS","EFFECT_MINIMIZE","EFFECT_EVASION_UP"]);
const multipleHits=new Set(["EFFECT_MULTI_HIT","EFFECT_DOUBLE_HIT","EFFECT_TRIPLE_KICK"]);
const safeLevel=value=>Math.max(0,Math.floor(Number(value)||0));
export function pyramidMoveTier(level,m,defaults,early) {
 if(defaults.has(m.id))return 0;
 // A legacy earned starter technique remains exactly as accessible as before.
 if(early.has(m.id))return 1;
 const power=m.power||0;
 if(apexEffects.has(m.effect)||m.category!=="Status"&&power<=1||power>=120)return 6;
 let tier=level<=14?2:level<=25?3:level<=40?4:5;
 if(power>=100)tier=Math.max(tier,5);
 else if(power>=80)tier=Math.max(tier,4);
 else if(power>=65)tier=Math.max(tier,3);
 if(multipleHits.has(m.effect)||severeStatus.has(m.effect))tier=Math.max(tier,4);
 // Additional naturally learned level-1..5 options beyond the initial four
 // are unlocked via the first milestone rather than displacing the defaults.
 if(level<=5&&power<65&&!severeStatus.has(m.effect)&&!multipleHits.has(m.effect))tier=1;
 return tier;
}
const catalogCache=new Map();
function baseCatalog(species){
 if(!catalogCache.has(species)){
  const s=speciesData(species),defaults=new Set(movesFor(species,5)),early=new Set(pyramidStarterTechniques(species).map(m=>m.move)),unique=new Map();
  for(const row of s.naturalLevelUp||s.levelUp||[]){
   const m=catalog.moves[row.move];if(!m)continue;
   const old=unique.get(m.id);if(old&&old.level<=row.level)continue;
   unique.set(m.id,{move:m.id,name:m.name,type:m.type,category:m.category,power:m.power,level:row.level,pp:m.pp,tier:pyramidMoveTier(row.level,m,defaults,early)});
  }
  catalogCache.set(species,[...unique.values()].sort((a,b)=>a.tier-b.tier||a.level-b.level||a.name.localeCompare(b.name)));
 }
 return catalogCache.get(species);
}
function usesOf(row,id){
 const value=Array.isArray(row.memories)?row.memories.find(m=>m.move===id)?.uses:row.memories?.[id];
 return safeLevel(value);
}
export function moveUnlockProgress(row,tier){
 const q=PYRAMID_MOVE_TIERS[tier],floor=safeLevel(row.bestFloor),rank=safeLevel(row.rank),damage=safeLevel(row.damage),support=safeLevel(row.supportMoves);
 return {floor:Math.min(floor,q.floor),rank:Math.min(rank,q.rank),damage:Math.min(damage,q.damage),support:Math.min(support,q.support),unlocked:floor>=q.floor&&rank>=q.rank&&(damage>=q.damage||support>=q.support)};
}
export function pyramidStartingMoveLibrary(species,row={}){
 return baseCatalog(species).map(m=>{
  const requirement=PYRAMID_MOVE_TIERS[m.tier],progress=moveUnlockProgress(row,m.tier);
  // Actual five-battle earned memories retain an accelerated ordinary path,
  // but cannot bypass stronger power or special risk milestone gates. Every
  // old memory remains available at its original in-run legal gate.
  const masteredMemory=usesOf(row,m.move)>=5&&m.tier<=3;
  return {...m,requirement,progress,unlocked:progress.unlocked||masteredMemory,masteredMemory};
 });
}
export function validStartingLoadout(species,row,moves){
 if(!Array.isArray(moves)||moves.length<1||moves.length>4||new Set(moves).size!==moves.length||moves.some(m=>typeof m!=="string"))return false;
 const eligible=new Set(pyramidStartingMoveLibrary(species,row).filter(m=>m.unlocked).map(m=>m.move));
 return moves.every(m=>eligible.has(m));
}
// Read old preferences without a write/migration or changing an active run.
export function legacyStartingLoadout(species,row,choice={}){
 const initial=movesFor(species,5);
 const move=choice?.starterMove;
 if(!move||!pyramidStarterTechniques(species,row).some(m=>m.move===move&&m.unlocked))return initial;
 if(initial.length<4)return [...initial,move];
 const index=initial.indexOf(choice.starterReplace);
 return index>=0?initial.map((m,i)=>i===index?move:m):initial;
}
