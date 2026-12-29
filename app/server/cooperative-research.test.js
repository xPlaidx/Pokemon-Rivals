import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {createCooperativeResearchStore} from "./cooperative-research.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {gameWeek} from "../shared/reset-clock.js";
import {settleFrontierResult} from "../shared/frontier-facilities.js";
import {noteCoopCounter,noteCoopCatch,rollResearchWeek,shiftWeek} from "../shared/cooperative-research.js";

test("weekly rolls deterministic, objective/goal and rotating reward mixture",()=>{
 const seen=new Set();
 for(let i=0;i<64;i++){
  const r=rollResearchWeek({group:"test",week:shiftWeek("2026-12-28",7*i),enrolled:3,available:["catch","idle"]});
  assert.equal(r.need,Math.ceil(r.goal*.1));assert.equal(r.milestones[2].target,r.goal);assert.ok(["catch","idle"].includes(r.objective.id));
  assert.deepEqual(r,rollResearchWeek({group:"test",week:r.week,enrolled:3,available:["catch","idle"]}));seen.add(r.tier.id+JSON.stringify(r.milestones));
 }
 assert.ok(seen.size>20);
});
test("event counters isolate actual event week, dual types, simulation and prune",()=>{
 const p={};noteCoopCatch(p,["Water","Electric"],Date.parse("2027-01-04T05:59:59Z"));
 noteCoopCounter(p,"frontier",1,Date.parse("2027-01-04T06:01:00Z"));
 assert.deepEqual(p.cooperativeResearch,{"2026-12-28":{catch:1,water:1,electric:1},"2027-01-04":{frontier:1}});
 p.simulated=true;noteCoopCounter(p,"frontier",1,Date.parse("2027-01-04T06:01:00Z"));assert.equal(p.cooperativeResearch["2027-01-04"].frontier,1);
});
test("real authenticated API: private invitations, capacity, enrollment, immutable roll, qualification, claim replay and caps",async t=>{
 const fixture=await battleRoomFixture(fn=>t.after(fn));
 const {ok,call,names}=fixture;const path="coop/research";
 const create=(i,name)=>ok(path,{action:"create",name},i);
 assert.equal((await call(path,undefined,undefined)).status,401);
 const g=(await create(0,"Fieldwork Crew")).view.group;
 assert.equal(g.nextSize,1);assert.equal((await ok(path,undefined,0)).project,null);
 assert.equal((await call(path,{action:"accept",groupId:g.id},4)).status,409);
 assert.equal((await call(path,{action:"invite",name:names[4]},0)).status,409);
 for(const i of [1,2]){
  await ok(path,{action:"invite",name:names[i]},0);
  assert.equal((await ok(path,undefined,i)).incoming[0].groupId,g.id);
  await ok(path,{action:"accept",groupId:g.id},i);
 }
 assert.equal((await call(path,{action:"invite",name:names[3]},1)).status,409);
 await ok(path,{action:"invite",name:names[3]},0);
 await ok(path,{action:"accept",groupId:g.id},3);
 assert.equal((await ok(path,undefined,0)).group.nextSize,4);
 assert.equal((await ok(path,undefined,4)).group,null);
 assert.equal((await ok(path,undefined,4)).project,null);
 // Advance scheduled membership in this isolated synthetic database only.
 const db=new DatabaseSync(join(fixture.dataDir,"game.sqlite"));t.after(()=>db.close());
 const week=gameWeek();
 db.prepare("UPDATE coop_memberships SET start_week=? WHERE gid=?").run(week,g.id);
 let pr=(await ok(path,undefined,0)).project;
 assert.ok(pr);assert.equal(pr.members.length,4);
 const original=JSON.stringify(pr.milestones);
 // Opt-out/leaving affects next week, not the immutable active roster.
 await ok(path,{action:"optIn",enabled:false},1);
 await ok(path,{action:"leave"},2);
 assert.equal((await ok(path,undefined,0)).project.members.length,4);
 assert.equal(JSON.stringify((await ok(path,undefined,0)).project.milestones),original);
 await ok(path,{action:"stay"},2);
 const key=pr.objective.id;
 for(const i of [0,1,2,3]){
  const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(names[i]).data);
  p.cooperativeResearch={[week]:{[key]:i===0?pr.need:i===1?0:i===2?pr.goal:1}};
  p.great=999;p.ultra=999;p.balls=999;p.research=16520;p.money=0;
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),names[i]);
 }
 pr=(await ok(path,undefined,0)).project;assert.equal(pr.mine,pr.need);assert.ok(pr.total>=pr.goal);
 assert.equal((await call(path,{action:"claim",week},1)).status,409);
 const result=await ok(path,{action:"claim",week},0);
 assert.equal(result.claimed.length,3);assert.ok(result.view.project.milestones.every(m=>m.claimed));
 assert.ok(result.player.research>16520);assert.ok(result.player.great<=999);assert.ok(result.player.ultra<=999);
 assert.equal((await ok(path,{action:"claim",week},0)).claimed.length,0);
 assert.equal((await call(path,{action:"claim",week:"2020-01-01"},0)).status,409);
 assert.equal((await ok(path,undefined,2)).project.milestones.filter(m=>m.claimed).length,0);
});
test("clock rollover freezes membership, preserves preceding claims, no retroactive prior roll",()=>{
 const db=new DatabaseSync(":memory:");let time=Date.parse("2027-01-02T18:00:00Z");
 const names=["A","B","C"];const players=new Map(names.map(name=>[name,{name,friends:names.filter(n=>n!==name),party:[],research:0}]));
 const s=createCooperativeResearchStore(db,{readProfile:n=>players.get(n),saveProfile:p=>players.set(p.name,p),now:()=>time});
 const a=players.get("A");let g=s.action(a,{action:"create",name:"Crew"}).view.group;
 for(const name of ["B","C"]){s.action(a,{action:"invite",name});s.action(players.get(name),{action:"accept",groupId:g.id});}
 assert.equal(s.view(a).project,null);
 time=Date.parse("2027-01-04T06:00:00Z");
 let pr=s.view(a).project;assert.equal(pr.members.length,3);
 const oldWeek=pr.week, key=pr.objective.id;
 for(const p of players.values())p.cooperativeResearch={[oldWeek]:{[key]:pr.goal}};
 s.action(players.get("B"),{action:"optIn",enabled:false});
 time+=7*86400000;
 assert.equal(s.view(a).project,null);assert.equal(s.view(a).previous.week,oldWeek);
 assert.equal(s.action(a,{action:"claim",week:oldWeek}).claimed.length,3);
 time+=7*86400000;assert.equal(s.view(a).previous,null);
 assert.throws(()=>s.action(a,{action:"claim",week:oldWeek}),/expired/);db.close();
});
test("actual active catch and idle settle/reload credit exactly once",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:p=>{p.master=3;p.balls=100;p.tickets=4;p.items.escaperope=2;p.party[0].level=100;}});
 const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));t.after(()=>db.close());
 const raw=()=>JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(f.names[0]).data);
 const write=p=>db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),f.names[0]);
 const week=gameWeek();
 await f.ok("expedition",{region:"route-1",method:"land"},0);
 const caught=await f.ok("catch",{ball:"master"},0);
 assert.equal(raw().cooperativeResearch[week].catch,1);
 assert.equal((await f.call("catch",{ball:"master"},0)).status,400);
 assert.equal(raw().cooperativeResearch[week].catch,1);
 const before=raw();
 await f.ok("idle/start",{region:"route-1",method:"land",team:before.teamIds.slice(0,-1),balls:100},0);
 let p=raw();assert.equal(p.cooperativeResearch[week].catch,1);
 p.idleExpedition.endsAt=Date.now()-1000;p.idleExpedition.startedAt=p.idleExpedition.endsAt-4*3600000;
 write(p);
 await f.ok("me",undefined,0);
 p=raw();assert.equal(p.idleExpedition,null);
 const summary=p.idleSummary;
 assert.equal(summary.reason,"Time completed");
 const catches=summary.encounters.filter(x=>x.result==="Caught").length;
 assert.equal(Object.values(p.cooperativeResearch).reduce((n,row)=>n+(row.catch||0),0),1+catches);assert.ok(catches>0);
 assert.equal(p.cooperativeResearch[week].idle,1);
 const settled=JSON.stringify(p.cooperativeResearch);
 await f.ok("me",undefined,0);await f.ok("me",undefined,0);
 assert.equal(JSON.stringify(raw().cooperativeResearch),settled);
 await f.ok("idle/ack",{id:summary.id},0);
 await f.ok("idle/start",{region:"route-1",method:"land",team:p.teamIds.slice(0,1),balls:1},0);
 await f.ok("idle/recall",{id:raw().idleExpedition.id},0);
 assert.equal(raw().cooperativeResearch[week].idle,1);
});

test("actual Frontier settlement credits one per win and none for a loss or a retry",()=>{
 const now=Date.UTC(2026,11,13,19),week=gameWeek(now);
 const p={trainerBattles:{rival:{done:["champion"]}},tower:{bp:0,best:0,run:{wins:0,team:[]},factory:{best:0,run:{wins:0,opp:{trainer:0,mons:[]}}},hall:{best:0,run:{wins:0,ranks:{Water:0},cur:{type:"Water",mon:{set:1}}}}}};
 for(const facility of ["tower","factory","hall"]){
  const e={kind:"tower",facility,battle:{ended:true,p2:{pokemon:[{fainted:true}]}}};
  assert.equal(settleFrontierResult(p,e,now),true);assert.equal(settleFrontierResult(p,e,now),false);
 }
 assert.equal(p.cooperativeResearch[week].frontier,3);
 const loss={kind:"tower",facility:"tower",battle:{ended:true,p2:{pokemon:[{fainted:false}]}}};
 assert.equal(settleFrontierResult(p,loss,now),true);
 assert.equal(p.cooperativeResearch[week].frontier,3);
});
