import test from "node:test";
import assert from "node:assert/strict";
import {startPyramid,pyramidAction,pyramidRelicDropPool,pyramidRelicMilestoneView,PYRAMID_RELICS,pyramidAccess} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,31,18);
const fixture=()=>({name:"Milestone QA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},pyramid:{best:0}},tickets:8,money:15,items:{},party:[],builds:[]});
const body={collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,lootVersion:1};
const action=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra},now);
test("38 initial drops, eighteen milestone drops; existing discoveries and historical best honored",()=>{
 const p=fixture(),s=p.tower.pyramid;
 assert.equal(PYRAMID_RELICS.length,56);assert.equal(pyramidRelicDropPool(p).length,38);
 assert.equal(pyramidRelicMilestoneView(p).length,4);assert.equal(pyramidAccess(p,now).relicDropCount,38);
 s.relicQualifiedClimbs=3;assert.equal(pyramidRelicDropPool(p).length,43);assert.ok(pyramidRelicDropPool(p).includes("relic-relayPin"));
 s.best=10;assert.equal(pyramidRelicDropPool(p).length,48);s.best=20;assert.equal(pyramidRelicDropPool(p).length,52);s.best=30;assert.equal(pyramidRelicDropPool(p).length,56);
 const old=fixture();old.tower.pyramid.relicJournal={"relic-campfireToken":1};assert.ok(pyramidRelicDropPool(old).includes("relic-campfireToken"));
 old.tower.pyramid.collection={Charmander:{runs:3},Squirtle:{runs:2}};assert.equal(pyramidRelicMilestoneView(old)[0].progress,3);assert.ok(pyramidRelicDropPool(old).includes("relic-relayPin"));
});
test("pool is frozen per climb; qualifying completed attempts unlock future drops once",()=>{
 const p=fixture();p.tower.pyramid.relicQualifiedClimbs=2;
 const r=startPyramid(p,body,18,now);
 assert.equal(r.relicDropPool.length,38);
 action(p,r,"boon",{boonId:r.boonOffers[0].id});
 r.cleared=3;r.floor=4; // emulate a persisted completed checkpoint
 const rev=r.revision;action(p,r,"abandon");
 assert.equal(p.tower.pyramid.relicQualifiedClimbs,3);
 assert.equal(p.tower.pyramid.lastRun.relicUnlocks.length,5);
 assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,expeditionVersion:1,action:"abandon"},now),/no longer active/);
 const next=startPyramid(p,body,19,now);assert.equal(next.relicDropPool.length,43);
 assert.equal(JSON.parse(JSON.stringify(p)).tower.pyramid.run.relicDropPool.length,43);
});
