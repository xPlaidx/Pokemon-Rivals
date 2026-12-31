import test from "node:test";
import assert from "node:assert/strict";
import {pyramidSeasonFixture} from "./test-support/pyramid-season-fixture.js";
import {battleChoice} from "./test-support/hoenn-journey.js";
const jan=Date.UTC(2027,0,8,18),feb=Date.UTC(2027,1,1,6);
test("real ranked Pyramid API settlement, practice exclusion, separate featured entry and frozen season board", {timeout:60000},async t=>{
 const clean=[];t.after(async()=>{for(const f of clean.reverse())await f()});
 const s=await pyramidSeasonFixture(f=>clean.push(f),{now:jan});
 const collectionSpecies=["Mewtwo","Machop","Gible"];const seeded=s.raw(0);seeded.tickets=1;seeded.tower.pyramid={collection:Object.fromEntries(collectionSpecies.map(species=>[species,{species,runs:30,damage:3000,bestFloor:30}]))};s.write(0,seeded);
 const runAction=(r,b)=>s.ok("pyramid/action",{id:r.id,revision:r.revision,...b},0);
 async function win(){
  let start=await s.ok("pyramid/start",{collectionSpecies,rewardDraft:1},0),run=start.player.tower.pyramid.run;
  const eligible=run.rewardEligible;
  assert.equal(start.player.seasonView.entryUsed,false);assert.equal(start.player.tickets,0);
  run=(await runAction(run,{action:"boon",boonId:run.boonOffers[0].id})).player.tower.pyramid.run;
  const node=run.nodes.find(x=>x.kind==="wild")||run.nodes.find(x=>x.kind==="trainer");assert.ok(node);
  let last=await runAction(run,{action:"choose",nodeId:node.id}),b=last.battle,retry;
  for(let n=0;!b.ended&&n<60;n++){
   let choice=battleChoice(b);
   if(b.opponent?.types?.includes("Dark")&&b.self?.species==="Mewtwo"&&!b.request.forceSwitch?.[0]){
    const i=b.request.side.pokemon.findIndex(mon=>!mon.active&&!/fnt/.test(mon.condition)&&/Machop/i.test(mon.details));if(i>=0)choice="switch "+(i+1);
   }
   retry={choice,pyramidRevision:b.tower.revision};
   last=await s.ok("move",retry,0);b=last.battle;
  }
  assert.equal(b.tower.result.won,true);
  assert.ok([400,409].includes((await s.call("move",retry,0)).status));
  const r=last.player.tower.pyramid.run;
  assert.equal(r.cleared,1);assert.equal(r.rewardEligible,eligible);
  return {r,last};
 }
 let {r,last}=await win();assert.equal(r.rewardEligible,true);
 assert.equal(last.player.frontierSeasons.records["2027-01"].boards.pyramid,1);
 assert.equal(last.player.frontierSeasons.records["2027-01"].side,1);
 assert.equal(last.player.seasonView.entryUsed,false);
 const ranks=await s.ok("frontier/seasons?id=2027-01&board=pyramid",undefined,0);
 assert.deepEqual(ranks.rows,[{name:s.names[0],avatar:"brendan",score:1,rank:1}]);
 assert.deepEqual(ranks.friendRows,ranks.rows);assert.deepEqual(ranks.crowns,[]);
 await runAction(r,{action:"abandon"});
 ({r,last}=await win());assert.equal(r.rewardEligible,false);
 assert.equal(last.player.frontierSeasons.records["2027-01"].side,1);
 assert.equal(last.player.frontierSeasons.records["2027-01"].boards.pyramid,1);
 await runAction(r,{action:"abandon"});
 await s.time(feb);
 const frozen=await s.ok("frontier/seasons?id=2027-01&board=pyramid",undefined,0);assert.deepEqual(frozen.rows,ranks.rows);
 const fixture=s.raw(0);fixture.frontierSeasons.records["2027-01"].boards.pyramid=30;fixture.frontierSeasons.records["2027-01"].side=7;fixture.day="2027-02-01";fixture.tickets=0;s.write(0,fixture);
 assert.deepEqual((await s.ok("frontier/seasons?id=2027-01&board=pyramid",undefined,0)).rows,ranks.rows);
 const paid=await s.ok("frontier/seasons/claim",{id:"2027-01",goal:3},0);
 assert.equal(paid.tower.bp,50);assert.equal(paid.tickets,5);
 await s.ok("frontier/seasons/claim",{id:"2027-01",goal:3},0,400);
});
