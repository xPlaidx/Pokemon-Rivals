// Sample internal selectors without exposing private RNG or draft helpers to clients.
import {registerHooks} from "node:module";
import assert from "node:assert/strict";
registerHooks({load(url,ctx,next){
 const result=next(url,ctx);
 if(url.endsWith("/battle-pyramid.js"))result.source+='\nexport {draftOffers,relicOffers,makeMon,rng,runLevelCap};';
 return result;
}});
const {draftOffers,relicOffers,makeMon,rng,runLevelCap}=await import("../shared/battle-pyramid.js");
const N=10000;
for(const floor of [10,20,29]){
 const kind=floor===29?"elite":"champion";
 const run={floor,act:Math.ceil(floor/10),room:1,randomVersion:2,selected:{id:floor+"-1-lane-1",kind},progressionVersion:2,act1BalanceVersion:1,rewardDraft:1,collectionVersion:1,refinementVersion:1,relicRewardVersion:1,supplies:{},relics:[]};
 run.team=(floor===10?["Wartortle","Ivysaur","Charmeleon"]:["Blastoise","Venusaur","Charizard"]).map((s,i)=>makeMon(null,s,runLevelCap(run)-3,String(i),rng(i+1)));
 run.team[0].hp--;run.team[0].moves[0].pp--;
 for(const relics of [[],[{id:"relic-studyLens"},{id:"relic-moveArchive"}]]){
  run.relics=relics;
  const counts={};
  for(let i=0;i<N;i++){
   const p={pyramidPrivate:{seed:Math.imul(i+1,2654435761)>>>0}};
   const offers=draftOffers(p,run,kind);
   assert.equal(new Set(offers.map(o=>o.kind)).size,3);
   if(relics.length)assert.ok(["growth","move"].every(k=>offers.some(o=>o.kind===k)));
   for(const k of new Set(offers.flatMap(o=>[o.kind,o.rarity,...(["natureMint","abilityPill"].includes(o.item)?["trait"]:[])])))counts[k]=(counts[k]||0)+1;
   if(floor===29){
    const r={};relicOffers(p,run,kind,r);
    assert.ok(r.relicOffers.some(o=>["relic-championWard","relic-desperateFeather"].includes(o.id)));
    assert.ok(!offers.some(o=>o.kind==="money"||o.item==="ball"));
   }
  }
  console.log({floor,N,relics:relics.length,counts});
  if(kind==="champion")assert.ok(counts.trait>400&&counts.trait<600);
 }
}
