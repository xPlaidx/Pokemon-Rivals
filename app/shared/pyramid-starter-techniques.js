import {catalog,speciesData} from "./game-data.js";
import {movesFor} from "./battle.js";

// Pyramid-only early training exception. Never import a player build or grant
// an evolved species' move. The candidate itself is a natural Gen IV attack
// of this base form, with modest ordinary damage and no high-variance effects.
export const PYRAMID_STARTER_TECHNIQUE_REQUIREMENT=Object.freeze({floor:3,damage:25,support:3,maxLevel:14,maxPower:60,minAccuracy:85});
const safeEffects=new Set([
 "EFFECT_HIT","EFFECT_BURN_HIT","EFFECT_SPEED_DOWN_HIT","EFFECT_GUST","EFFECT_QUICK_ATTACK",
 "EFFECT_FLINCH_HIT","EFFECT_POISON_HIT","EFFECT_RAPID_SPIN","EFFECT_FLINCH_MINIMIZE_HIT",
 "EFFECT_DEFENSE_DOWN_HIT","EFFECT_ABSORB","EFFECT_CONFUSE_HIT","EFFECT_HIGH_CRITICAL",
 "EFFECT_PARALYZE_HIT","EFFECT_ACCURACY_DOWN_HIT","BATTLE_EFFECT_PRIORITY_1","EFFECT_TWISTER",
 "EFFECT_FREEZE_HIT","BATTLE_EFFECT_REMOVE_PROTECT","EFFECT_ATTACK_UP_HIT","BATTLE_EFFECT_PARALYZE_HIT"
]);
export function starterTechniqueProgress(row={}){
 const q=PYRAMID_STARTER_TECHNIQUE_REQUIREMENT;
 const floor=Math.max(0,Math.min(q.floor,Number(row.bestFloor)||0));
 const damage=Math.max(0,Math.min(q.damage,Number(row.damage)||0));
 const support=Math.max(0,Math.min(q.support,Number(row.supportMoves)||0));
 return {floor,damage,support,unlocked:floor>=q.floor&&(damage>=q.damage||support>=q.support)};
}
const cache=new Map();
export function pyramidStarterTechniques(species,row={}){
 if(!cache.has(species)){
  const s=speciesData(species),known=new Set(movesFor(species,5)),candidates=new Map(),q=PYRAMID_STARTER_TECHNIQUE_REQUIREMENT;
  for(const {level,move} of s.naturalLevelUp||s.levelUp||[]){
   const m=catalog.moves[move];
   if(level<=5||level>q.maxLevel||known.has(move)||!m||m.category==="Status"||m.power<15||m.power>q.maxPower||m.accuracy<q.minAccuracy||!safeEffects.has(m.effect))continue;
   if(!candidates.has(move)||level<candidates.get(move).level)candidates.set(move,{move,name:m.name,type:m.type,power:m.power,level});
  }
  cache.set(species,[...candidates.values()].sort((a,b)=>b.power-a.power||a.level-b.level||a.move.localeCompare(b.move)));
 }
 const {unlocked}=starterTechniqueProgress(row);
 return cache.get(species).map(m=>({...m,unlocked}));
}
