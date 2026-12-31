import test from "node:test";
import assert from "node:assert/strict";
import {reachableRelics,extractionBP,tacticalRelics} from "../shared/pyramid-refinements.js";

test("Connected routes prune inaccessible rooms without reading hidden opponents",()=>{
 const run={rewardDraft:1,floor:28,selected:{nextIds:["a"]},map:{nodes:[
  {id:"a",kind:"wild",nextIds:["c"]},{id:"b",kind:"trainer",nextIds:["c"]},{id:"c",kind:"champion"}
 ]}};
 const pool=["hunterCrest","ballScrip","tacticianSeal","championWard","merchantToken"].map(k=>({id:"relic-"+k}));
 assert.deepEqual(reachableRelics(run,pool),[pool[0],pool[3]]);
 assert.equal(reachableRelics({...run,floor:16},pool),pool);
});

test("Tactical relics count only successful allied actions, respect caps and leave fainted allies untouched",()=>{
 const mon={hp:91,maxhp:100,moves:[{pp:1,maxpp:2},{pp:5,maxpp:5}]};
 const run={refinementVersion:1,team:[mon,{...structuredClone(mon),hp:0}],relics:["relayPin","prismStone","sageBell"].map(k=>({id:"relic-"+k,label:k}))};
 const rows=[{side:"p1",moves:[{name:"fire",damage:9},{support:true,successfulUses:0}]},{side:"p2",moves:[{name:"ice",damage:8},{support:true,successfulUses:1}]}];
 tacticalRelics(run,rows,x=>x);
 assert.equal(run.relicFeedback,undefined);
 rows[1].side="p1";
 tacticalRelics(run,rows,x=>x);
 assert.equal(mon.hp,100);assert.equal(mon.moves[0].pp,2);
 assert.equal(run.team[1].hp,0);assert.equal(run.team[1].moves[0].pp,1);
 assert.deepEqual(run.relicFeedback.map(e=>e.detail),["+5 team HP","+1 team PP","+4 team HP"]);
 tacticalRelics(run,rows,x=>x);
 assert.deepEqual(run.relics.map(r=>r.activations),[1,1,1]);
});

test("Extraction reports incremental BP separately from secured BP and respects remaining daily room",()=>{
 const run={bankedBP:12,unbankedBP:9};
 assert.deepEqual(extractionBP(run,2),{paid:2,total:14,capped:7});
 assert.deepEqual(extractionBP(run,0),{paid:0,total:12,capped:9});
 assert.equal(extractionBP({...run,rewardEligible:false},20).paid,0);
});
