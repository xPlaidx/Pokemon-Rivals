// Gen IV cartridge damage: multi-target damaging moves resolve one target at
// a time in Speed order. Scale at each hit using the still-standing candidates
// selected when this move began, *not* the targets that pass accuracy/Protect.
// Keep the simulator's own per-target checks, damage math, secondary effects,
// hit records, PP and end-of-move hooks. No global library modification.
export const GEN4_SPREAD_MODIFIER = 0.75;
const multiFormats = new Set(["doubles","freeforall","multi"]);
const damageTargets = new Set(["allAdjacent","allAdjacentFoes"]);
const armed = new WeakSet();
export const isSequentialGen4Spread = (battle,move) => armed.has(battle) && damageTargets.has(move?.target) && move.category!=="Status" && !move.multihit && !move.smartTarget;
const standing = target => !!target && !target.fainted && target.hp > 0 && target.isActive;
const install = (obj,key,value) => Object.defineProperty(obj,key,{value,configurable:true,writable:true,enumerable:false});

export function armGen4Spread(b){
  if(!b || b.gen!==4 || !multiFormats.has(b.gameType) || armed.has(b))return b;
  armed.add(b);
  const a=b.actions, nativeTry=a.trySpreadMoveHit.bind(a), nativeDamage=a.modifyDamage.bind(a);
  // The Gen IV routine accepts a spreadModifier. Correct the default FFA
  // modifier even for isolated damage calculations, without overriding the
  // explicit per-target 1.0 after a KO.
  install(a,"modifyDamage",function(baseDamage,source,target,move,...rest){
    if(!move?.spreadHit || move.spreadModifier!=null || b.gameType!=="freeforall")
      return nativeDamage(baseDamage,source,target,move,...rest);
    const had=Object.hasOwn(move,"spreadModifier"),prev=move.spreadModifier;
    move.spreadModifier=GEN4_SPREAD_MODIFIER;
    try{return nativeDamage(baseDamage,source,target,move,...rest);}
    finally{if(had)move.spreadModifier=prev;else delete move.spreadModifier;}
  });
  install(a,"trySpreadMoveHit",function(targets,source,move,notActive){
    // Gen IV has no damaging multi-hit spread moves. Leave all other kinds of
    // moves in the ordinary simulator pipeline, including single-target skills.
    if(!damageTargets.has(move?.target)||move.category==="Status"||move.multihit||move.smartTarget)
      return nativeTry(targets,source,move,notActive);
    const candidates=targets.filter(standing);
    if(candidates.length<2)return nativeTry(candidates.length?candidates:targets,source,move,notActive);
    const ordered=candidates.map(pokemon=>({pokemon,speed:pokemon.getStat("spe")}));
    // Speed ties use the engine's normal tie rule, including Rivals' existing
    // rotating FFA/Quads tie rule. This is Speed order, not action priority.
    b.speedSort(ordered,(x,y)=>y.speed-x.speed);
    const first=ordered[0].pokemon;
    move.spreadHit=true;
    if(notActive)b.setActiveMove(move,source,first);
    // Preserve the once-per-move checks, not once per target.
    const tryResult=b.singleEvent("Try",move,null,source,first,move)&&
      b.singleEvent("PrepareHit",move,{},first,source,move)&&b.runEvent("PrepareHit",source,first,move);
    if(!tryResult){
      if(tryResult===false){b.add("-fail",source);b.attrLastMove("[still]");}
      return tryResult===b.NOT_FAIL;
    }
    // Same checks and Gen IV ordering as the native engine, but finish the
    // first target completely before the next one. No duplicate PP or use log.
    const steps=[a.hitStepInvulnerabilityEvent,a.hitStepTypeImmunity,a.hitStepAccuracy,
      a.hitStepTryImmunity,a.hitStepTryHitEvent,a.hitStepBreakProtect,
      a.hitStepStealBoosts,a.hitStepMoveHitLoop];
    const had=Object.hasOwn(move,"spreadModifier"),previous=move.spreadModifier;
    let total=0,atLeastOneFailure=false;
    const hits=[];
    try{
      for(const {pokemon:target} of ordered){
        if(!standing(target))continue;
        move.spreadModifier=candidates.filter(standing).length>1?GEN4_SPREAD_MODIFIER:1;
        move.totalDamage=0;
        let current=[target];
        for(const step of steps){
          const results=step.call(a,current,source,move);
          if(!results)continue;
          atLeastOneFailure ||= results.some(v=>v===false);
          current=current.filter((v,i)=>results[i]||results[i]===0);
          if(!current.length)break;
        }
        total+=move.totalDamage||0;
        if(current.length)hits.push(...current);
      }
    }finally{
      if(had)move.spreadModifier=previous;else delete move.spreadModifier;
      move.totalDamage=total;
    }
    move.hitTargets=hits;
    const result=hits.length>0;
    if(!result&&!atLeastOneFailure)source.moveThisTurnResult=null;
    if(move.spreadHit)b.attrLastMove("[spread] "+hits.map(p=>p.getSlot()).join(","));
    return result;
  });
  return b;
}
