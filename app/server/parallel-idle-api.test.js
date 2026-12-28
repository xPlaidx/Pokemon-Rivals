import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
test("account server authoritatively funds, reserves, recalls, settles and acknowledges parallel expeditions", async t=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-two-idle-"));
 const child=spawn(process.execPath,["server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TRUSTED_PROXY_IPS:"",RIVALS_TEST_REGISTRATION:"1"},stdio:["ignore","pipe","pipe"]});
 let stderr="";child.stderr.on("data",d=>stderr+=d);
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit");}await rm(dir,{recursive:true,force:true});});
 const base=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("Server startup timed out: "+stderr)),15000);
  child.once("error",reject); child.stdout.on("data",d=>{const m=String(d).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1]+"/api/");}});
 });
 let token; const call=async(path,body)=>{
  const res=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:res.status,data:await res.json()};
 };
 token=(await call("auth",{name:"ParallelQA",email:"parallel@example.test",password:"testing-password-123",register:true})).data.token;assert.ok(token);
 const {store}=setup(),fixture=JSON.parse(store.getItem(GUEST_KEY)).player;
 const db=new DatabaseSync(join(dir,"game.sqlite"));t.after(()=>db.close());
 const read=()=>JSON.parse(db.prepare("SELECT data FROM users WHERE name='ParallelQA'").get().data);
 const write=p=>db.prepare("UPDATE users SET data=? WHERE name='ParallelQA'").run(JSON.stringify(p));
 const p=read();
 Object.assign(p,{party:fixture.party,teamIds:fixture.teamIds,badges:fixture.badges,regionChampions:["kanto"],trainerBattles:fixture.trainerBattles,research:15000,balls:50,great:10,ultra:0,tickets:7,starterPending:false,rivalPending:false,items:{escaperope:2,quickball:30,levelball:20}});
 write(p);
 const req=(id)=>({region:"forest",method:"land",team:[id],parallel:true,balls:10,great:0,ultra:0,specialBalls:{quickball:5,levelball:3}});
 assert.equal((await call("idle/start",{...req("qa-0"),specialBalls:{master:1}})).status,400);
 assert.equal((await call("idle/start",{...req("qa-0"),great:1})).status,400);
 const first=await call("idle/start",req("qa-0"));assert.equal(first.status,200,JSON.stringify(first.data));assert.equal(first.data.tickets,6);
 assert.equal((await call("idle/start",req("qa-1"))).status,400);
 // Fund the actual server project using its existing API.
 const donated=await call("lab/donate",{id:"parallelidle",amount:"max"});assert.equal(donated.status,200,JSON.stringify(donated.data));assert.equal(donated.data.oak.projects.parallelidle,10000);
 assert.equal((await call("idle/start",req("qa-0"))).status,400);
 const racers=await Promise.all([call("idle/start",req("qa-1")),call("idle/start",req("qa-1"))]);
 assert.deepEqual(racers.map(x=>x.status).sort(),[200,400]);
 const second=racers.find(x=>x.status===200);
 assert.equal(second.data.tickets,5);assert.equal(second.data.items.quickball,20);assert.equal(second.data.items.levelball,14);assert.equal(second.data.idleSpecialBallsVersion,1);assert.equal(second.data.idleSecond.specialBalls.quickball,5);assert.equal(second.data.balls,30);assert.equal(second.data.parallelIdleVersion,1);
 assert.equal(second.data.idleSecond.seed,undefined);assert.equal(second.data.idleExpedition.seed,undefined);
 assert.equal((await call("idle/start",req("qa-2"))).status,400);
 assert.equal((await call("idle/recall",{})).status,400);
 const recalled=await call("idle/recall",{id:second.data.idleSecond.id});assert.equal(recalled.status,200);
 assert.equal(recalled.data.idleSecond,null);assert.equal(recalled.data.items.quickball,25);assert.equal(recalled.data.items.levelball,17);assert.equal(recalled.data.idleExpedition.id,first.data.idleExpedition.id);
 assert.equal(recalled.data.idleSummary.id,second.data.idleSecond.id);
 assert.equal((await call("idle/recall",{id:second.data.idleSecond.id})).status,400);
 // Make first due in test-only database; report from the second must survive.
 const due=read();due.idleExpedition.endsAt=Date.now()-1;due.idleExpedition.startedAt=due.idleExpedition.endsAt-4*3600000;write(due);
 const completed=(await call("me")).data;assert.equal(completed.idleExpedition,null);assert.equal(completed.idleSummary.id,second.data.idleSecond.id);
 const ack=await call("idle/ack",{id:completed.idleSummary.id});assert.equal(ack.status,200);assert.equal(ack.data.idleSummary.id,first.data.idleExpedition.id);
 const done=await call("idle/ack",{id:ack.data.idleSummary.id});assert.equal(done.status,200);assert.ok(done.data.idleSummary.acknowledged);
 assert.equal(read().idleHistory.length,2);
});
