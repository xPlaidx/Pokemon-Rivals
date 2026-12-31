// Cross-feature smoke test: actual shared simulator/state machine, synthetic save only.
import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,pyramidFloorLevelCap,pyramidCollectionView} from "../shared/battle-pyramid.js";
import {useBasePP} from "../shared/battle.js";
const {Battle}=createRequire(import.meta.url)("pokemon-showdown");
const now=Date.UTC(2027,0,1,18);
const body={collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,startingLoadoutVersion:1,expeditionVersion:1};
const fixture=()=>({name:"ExpeditionQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{}},tickets:3,money:19000,items:{revive:5},party:[{id:"owned",species:"Pikachu",level:50}],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra},now);
function win(p,r,s){
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:s.playerTeam});
 b.setPlayer("p2",{name:"PyramidQA",team:s.opponentTeam});
 useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}
 b.win("p1");
 assert.ok(settlePyramidBattle(p,{battle:b,settled:false,setup:s},now));b.destroy();
}
function dismiss(p,r,{keepCatch=false}={}){
 if(!keepCatch&&(r.reward?.catch||r.reward?.recruit))act(p,r,"skipCatch");
 if(r.reward?.draftOffers?.length)act(p,r,"skipDraft");
 for(const offer of [...(r.reward?.evolutionMoveOffers||[])])act(p,r,"skipEvolutionMove",{offerId:offer.id,targetId:offer.targetId});
}
function pathToDaycare(r,node){
 const index=new Map(r.map.nodes.map(n=>[n.id,n])),queue=[[node]],seen=new Set([node.id]);
 while(queue.length){const path=queue.shift(),last=path.at(-1);if(last.kind==="daycare")return path;
 for(const id of last.nextIds||[]){const n=index.get(id);if(n&&!seen.has(id)){seen.add(id);queue.push([...path,n]);}}}
 return null;
}
test("versioned expedition: capture, reserve growth, Day Care, swap, exact active team and legacy collection isolation",()=>{
 let ctx;
 for(let seed=1;seed<=200;seed++){
   const p=fixture(),r=startPyramid(p,body,seed,now);act(p,r,"boon",{boonId:r.boonOffers[0].id});
   const node=r.nodes.find(n=>n.kind==="wild"&&pathToDaycare(r,n));if(!node)continue;
   const path=pathToDaycare(r,node);const setup=pyramidBattleSetup(p,r,node.id,undefined,now);
   win(p,r,setup);
   if(!r.reward?.catch)continue;
   while(r.reward.catch&&!r.reward.recruit)act(p,r,"catch");
   const caught=r.reward.recruit;
   if(!caught||r.team.some(m=>m.masterySpecies===caught.masterySpecies))continue;
   ctx={p,r,path,caught};break;
 }
 assert.ok(ctx,"find deterministic seeded Act I path with successful recruit and Day Care");
 const {p,r,path,caught}=ctx;
 const ownedBefore=structuredClone(p.party),bagBefore=structuredClone(p.items),walletBefore=p.money;
 assert.equal(caught.hp,caught.maxhp);assert.ok(caught.moves.every(m=>m.pp===m.maxpp));
 assert.equal(caught.level,Math.round(r.team.reduce((v,m)=>v+m.level,0)/r.team.length));
 act(p,r,"recruit");
 assert.equal(r.team.length,3);assert.equal(r.reserve.length,1);assert.equal(r.reserve[0].id,caught.id);
 const mastered=()=>pyramidCollectionView(p).find(m=>m.species===caught.masterySpecies);
 assert.ok(mastered(),"collection family unlocked permanently");
 const before={runs:mastered().runs,damage:mastered().damage,bestFloor:mastered().bestFloor};
 dismiss(p,r);act(p,r,"descend");
 for(const next of path.slice(1,-1)){
    const setup=pyramidBattleSetup(p,r,next.id,undefined,now);if(setup){assert.equal(setup.playerTeam.length,3);win(p,r,setup);dismiss(p,r);}
    act(p,r,"descend");
 }
 assert.deepEqual({runs:mastered().runs,damage:mastered().damage,bestFloor:mastered().bestFloor},before,"reserve does not gain active mastery");
 const day=path.at(-1);assert.equal(day.kind,"daycare");
 assert.equal(pyramidBattleSetup(p,r,day.id,undefined,now),null);
 assert.ok(r.reward.daycare);
 const reserve=r.reserve.find(m=>m.id===caught.id),level=reserve.level,offer=r.reward.daycare.train.find(x=>x.id===reserve.id);
 assert.ok(offer&&offer.levelAfter>level);
 act(p,r,"daycare",{kind:"train",targetId:reserve.id});
 assert.ok(reserve.level>level&&reserve.level<=pyramidFloorLevelCap(r.floor,r.progressionVersion));
 const snapshot=JSON.stringify(r);assert.throws(()=>act(p,r,"daycare",{kind:"train",targetId:reserve.id}));
 assert.equal(JSON.stringify(r),snapshot,"no repeated Day Care effect");
 dismiss(p,r);act(p,r,"descend");
 const previous=r.team[2].id;
 act(p,r,"roster",{activeIds:[r.team[0].id,r.team[1].id,reserve.id]});
 assert.ok(r.reserve.some(m=>m.id===previous));assert.equal(r.team.length,3);
 // Reach next actual battle (using legal map edges, not fabricated rooms).
 while(r.phase==="route"&&r.floor<=10){
   const combat=r.nodes.find(n=>["wild","trainer","elite","champion"].includes(n.kind));
   if(combat){
      const setup=pyramidBattleSetup(p,r,combat.id,undefined,now);
      assert.equal(setup.playerTeam.length,3);
      assert.ok(setup.playerTeam.some(m=>m.rivalsId===reserve.id));
      assert.ok(!setup.playerTeam.some(m=>m.rivalsId===previous));break;
   }
   pyramidBattleSetup(p,r,r.nodes[0].id,undefined,now);
   if(r.reward?.daycare)act(p,r,"skipDaycare");act(p,r,"descend");
 }
 assert.equal(r.phase,"battle");
 assert.deepEqual(p.party,ownedBefore);assert.deepEqual(p.items,bagBefore);assert.equal(p.money,walletBefore);
});
