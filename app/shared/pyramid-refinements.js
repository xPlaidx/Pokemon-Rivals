// Only prune when no reachable future room could use a relic. Earlier acts
// still have undisclosed routes, so keep their full discovery pool.
const triggers={
 wild:"hunterCrest apricornCharm captureSeal smokeTag nestSigil cleanseSeal ballScrip secondCast",
 trainer:"tacticianSeal fieldScholar ironRation",
 elite:"bulwarkBadge oakJournal sunBadge antidoteKit",
 supply:"merchantToken traderBadge bargainTicket stockLedger safePassage marketLedger",
 recovery:"restStone campfireToken etherRing",
 event:"ancientMap shrinePurse"
};
const rooms=new Map(Object.entries(triggers).flatMap(([kind,list])=>list.split(" ").map(key=>[key,kind])));
export function reachableRelics(run,pool){
 if(!run.rewardDraft||run.floor<=20)return pool;
 const nodes=run.map?.nodes||[],byId=new Map(nodes.map(n=>[n.id,n]));
 let paths=[run.selected],counts={};
 for(let floor=run.floor+1;floor<=30;floor++){
   paths=[...new Set(paths.flatMap(n=>n?.nextIds||[]))].map(id=>byId.get(id)).filter(Boolean);
   if(!paths.length){
     if(floor<30)return pool;
     paths=[{kind:"champion"}];
   }
   for(const kind of new Set(paths.map(n=>n.kind)))counts[kind]=(counts[kind]||0)+1;
 }
 return pool.filter(({id})=>{
   const key=id.slice(6),kind=rooms.get(key);
   if(key==="campfireToken"&&(run.relicUses?.campfireClimb||run.relicUses?.campfireAct===run.act)&&run.act)return false;
   if(["goldenPurse","victorPurse","shrinePurse","salvagePouch","cleanFinish"].includes(key)&&!counts.supply)return false;
   if(kind)return (counts[kind]||0)>=({ballScrip:3,ironRation:2}[key]||1);
   if(["ppCharm","supplyCompass"].includes(key)&&!counts.guardian)return false;
   if(["sitrusCrest","victorPurse"].includes(key)&&!counts.elite)return false;
   if(["relayPin","sageBell","prismStone","studyLens","moveArchive","healingStone","leppaTalisman","goldenPurse"].includes(key)&&!counts.trainer&&!counts.wild&&!counts.elite)return false;
   if(key==="amberFlask")return (counts.trainer||0)+(counts.elite||0)+(counts.wild||0)>=3&&run.floor<=26;
   if(key==="evolutionSeal")return run.floor<26;
   if(run.floor===29){
     if(["championWard","desperateFeather","bareGuard"].includes(key))return true;
     if(key==="poulticeRoll")return ["potion","superpotion","hyperpotion","maxpotion"].some(item=>run.supplies?.[item]>0||run.reward?.draftOffers?.some(o=>o.item===item));
     const item={firstAidBadge:"revive",medicBadge:"potion",purifyCharm:"antidote",reserveCapsule:"ether"}[key];
     return !!item&&(run.supplies?.[item]>0||run.reward?.draftOffers?.some(o=>o.item===item));
   }
   return true;
 });
}

export function noteRelic(run,key,detail){
 if(run.refinementVersion!==1)return;
 const relic=run.relics?.find(r=>r.id==="relic-"+key);
 if(!relic)return;
 relic.activations=(relic.activations||0)+1;
 (run.relicFeedback??=[]).push({label:relic.label,detail});
}

// Once per victory, derived from the battle ledger that survives a resume.
export function tacticalRelics(run,rows,moveType,side="p1"){
 const allies=rows.filter(r=>r.side===side);
 const roster=[...(run.team||[]),...(run.expeditionVersion===1?run.reserve||[]:[])];
 const moves=allies.flatMap(r=>r.moves);
 const effects=[
   ["relayPin",allies.length>=2,5],
   ["sageBell",moves.some(m=>m.support&&m.successfulUses>0)],
   ["prismStone",new Set(moves.filter(m=>m.damage>0).map(m=>moveType(m.name)).filter(Boolean)).size>=2,6]
 ];
 for(const [key,trigger,percent] of effects){
   if(!trigger||!run.relics.some(r=>r.id==="relic-"+key))continue;
   let total=0;
   if(key==="sageBell"){
     for(const m of roster)if(m.hp>0)for(const move of m.moves)if(move.pp<move.maxpp){move.pp++;total++;}
     if(total)noteRelic(run,key,"+"+total+" team PP");
     continue;
   }
   for(const m of roster)if(m.hp>0){
     const gain=Math.min(m.maxhp-m.hp,Math.ceil(m.maxhp*percent/100));
     m.hp+=gain;total+=gain;
   }
   if(total)noteRelic(run,key,"+"+total+" team HP");
 }
}

export function extractionBP(run,left){
 const pending=run.unbankedBP||0,paid=run.rewardEligible===false?0:Math.min(pending,Math.max(0,left??pending));
 return {paid,total:(run.bankedBP||0)+paid,capped:pending-paid};
}
