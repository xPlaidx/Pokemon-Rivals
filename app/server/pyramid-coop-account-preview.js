// Limited account projection/merge for the disposable co-op integration server.
// A shared-room transaction owns ALL writes, including both profiles.
const clone=structuredClone;
const count=n=>Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(n)||0)));
const bump=(row,key,n)=>row[key]=Math.min(Number.MAX_SAFE_INTEGER,count(row[key])+Math.max(0,n));
const diff=(old,next,key)=>Math.max(0,count(next?.[key])-count(old?.[key]));
const metrics=["runs","damage","supportMoves","eliteWins","championWins","knockouts","fullClears"];
const setKeys=["acts","natures","abilitySlots"];
const union=(a,b)=>[...new Set([...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])])];

// Compose deltas, never assign an old whole collection. Solo updates, saved
// loadout revisions, nicknames, starter preferences and unrelated fields
// remain live even while the shared expedition is paused for weeks.
export function mergeCoopCollection(profile,before,after){
 const state=profile.tower.pyramid??={best:0,bestAct:0,champions:[],symbols:{},run:null};
 state.collection??={};
 const existingQualified=Number.isSafeInteger(state.relicQualifiedClimbs)?state.relicQualifiedClimbs:Math.max(0,...Object.values(state.collection).map(m=>count(m.runs)));
 for(const [species,row] of Object.entries(after.collection||{})){
   const old=before.collection?.[species];
   if(!old&&!Object.hasOwn(state.collection,species))state.collection[species]={species};
   const target=state.collection[species]??={species};
   for(const key of metrics){const delta=diff(old,row,key);if(delta)bump(target,key,delta);}
   if(count(row.bestFloor)>count(old?.bestFloor))target.bestFloor=Math.max(count(target.bestFloor),count(row.bestFloor));
   for(const key of setKeys){const added=(row[key]||[]).filter(x=>!old?.[key]?.includes(x));if(added.length)target[key]=union(target[key],added);}
   for(const [move,uses] of Object.entries(row.memories||{})){
     const delta=Math.max(0,count(uses)-count(old?.memories?.[move]));
     if(delta){target.memories??={};target.memories[move]=Math.min(5,count(target.memories[move])+delta);}
   }
   if(row.starterTechniqueAnnounced&&!old?.starterTechniqueAnnounced)target.starterTechniqueAnnounced=true;
 }
 for(const [id,value] of Object.entries(after.relicJournal||{})){
   const delta=Math.max(0,count(value)-count(before.relicJournal?.[id]));
   if(delta){state.relicJournal??={};bump(state.relicJournal,id,delta);}
 }
 const climbDelta=diff(before,after,"relicQualifiedClimbs");
 if(climbDelta){
   if(!Number.isSafeInteger(state.relicQualifiedClimbs))state.relicQualifiedClimbs=existingQualified;
   bump(state,"relicQualifiedClimbs",climbDelta);
 }
 return state;
}
export function coopRecords(profile){
 return profile.tower.pyramid.coopRecords??={best:0,bestAct:0,champions:[],completed:0,victories:0,lastRun:null};
}
export function mergeCoopAccounting(profile,before,after,projection){
 const state=mergeCoopCollection(profile,before,after),records=coopRecords(profile);
 if(projection.tower.daily)profile.tower.daily=clone(projection.tower.daily);
 profile.tower.bp=projection.tower.bp||0;
 records.best=Math.max(count(records.best),count(after.best));
 records.bestAct=Math.max(count(records.bestAct),count(after.bestAct));
 records.champions=union(records.champions,after.champions||[]);
 // Exactly one terminal receipt per run. This guard also works after process
 // restart; a shared-room mutation and its ledger commit together.
 if(after.lastRun?.id&&after.lastRun.id!==before.lastRun?.id&&after.lastRun.id!==records.lastRun?.id){
   bump(records,"completed",1);
   if(after.lastRun.reason==="victory")bump(records,"victories",1);
   records.lastRun=clone(after.lastRun);
 }
 return state;
}
