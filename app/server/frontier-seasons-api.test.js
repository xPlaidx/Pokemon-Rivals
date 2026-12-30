import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {DatabaseSync} from "node:sqlite";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {setup,battleChoice} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

test("real authenticated API: daily welcome, concurrent entry guard, battle settlement, private scoreboard, claim retry",{timeout:90000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-season-test-"));
 const clock=join(dir,"clock.mjs");await writeFile(clock,"Date.now=()=>Date.UTC(2027,0,1,6,0,1);");
 const child=spawn(process.execPath,["--import",clock,"server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_NO_EVENTS:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
 let stderr="";child.stderr.on("data",x=>stderr+=x);
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit");}await rm(dir,{recursive:true,force:true})});
 const base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Server startup timeout: "+stderr)),15000);child.once("exit",c=>{clearTimeout(timer);reject(Error("Server exit "+c+": "+stderr))});child.stdout.on("data",x=>{const m=String(x).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1]+"/api/")}})});
 async function request(path,body,token){const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:response.status,data:await response.json()}}
 async function call(path,body,token,expected=200){const r=await request(path,body,token);assert.equal(r.status,expected,path+": "+JSON.stringify(r.data.error));return r.data}
 const name="FrontierSeasonQA",auth=await call("auth",{name,email:"frontier-season@example.test",password:"test-password-12345",register:true});
 const token=auth.token;
 const {store}=setup(),fixture=JSON.parse(store.getItem(GUEST_KEY)).player;
 const db=new DatabaseSync(join(dir,"game.sqlite"));
 const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
 p.trainerBattles={rival:{done:["champion"]}};p.party=fixture.party.map(m=>({...m,heldItem:null}));p.teamIds=p.party.slice(0,3).map(m=>m.id);p.starterPending=false;p.rivalPending=false;p.tower={bp:22,best:0};p.tickets=0;
 db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),name);
 const first=await call("me",undefined,token);
 assert.equal(first.seasonView.current,"2027-01");assert.equal(first.seasonView.announcement.kind,"welcome");
 const seen=await call("frontier/seasons/seen",{key:first.seasonView.announcement.key},token);assert.equal(seen.seasonView.announcement,null);
 const body={ranked:true,seasonId:"2027-01",format:"singles",ids:p.teamIds};
 await call("tower/start",{...body,ids:[]},token,400);
 assert.equal((await call("me",undefined,token)).seasonView.entryUsed,false);
 const concurrent=await Promise.all([request("tower/start",body,token),request("tower/start",body,token)]);
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 const started=concurrent.find(r=>r.status===200).data;
 assert.equal(started.player.seasonView.entryUsed,true);
 assert.equal(started.player.tower.run.season.ranked,true);
 let state=started;
 for(let i=0;!state.battle.ended&&i<100;i++)state=await call("move",{choice:battleChoice(state.battle)},token);
 assert.equal(state.battle.tower.result.won,true);
 assert.equal(state.player.frontierSeasons.records["2027-01"].boards.featured,1);
 assert.equal(state.player.tower.bp,23);
 assert.equal(state.player.tower.best,1);
 assert.equal(state.player.tower.ordinaryBest,0);
 const regular=await call("frontier/friend-rankings?board=tower:singles",undefined,token);
 assert.equal(regular.rows[0].score,0);assert.equal(regular.rows[0].rank,null);
 const ranks=await call("frontier/seasons?id=2027-01&board=featured",undefined,token);
 assert.deepEqual(ranks.rows,[{name,avatar:state.player.avatar||"red",score:1,rank:1}]);
 await call("tower/leave",{},token);
 await call("tower/start",body,token,400);
 // Award an already-earned Bronze goal in the isolated fixture; test API idempotence.
 const saved=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
 saved.frontierSeasons.records["2027-01"].boards.featured=7;
 db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(saved),name);
 const r=await call("frontier/seasons/claim",{id:"2027-01",goal:0},token);
 assert.equal(r.tower.bp,58);
 await call("frontier/seasons/claim",{id:"2027-01",goal:0},token,400);
 assert.equal((await call("me",undefined,token)).tower.bp,58);
 // A matching ordinary run immediately places on the lifetime board and
 // the monthly ordinary board, while the featured score remains separate.
 let ordinary=await call("tower/start",{ids:p.teamIds,format:"singles"},token);
 for(let i=0;!ordinary.battle.ended&&i<100;i++)ordinary=await call("move",{choice:battleChoice(ordinary.battle)},token);
 assert.equal(ordinary.battle.tower.result.won,true);
 assert.equal(ordinary.player.tower.ordinaryBest,1);
 assert.equal(ordinary.player.frontierSeasons.records["2027-01"].boards["tower:singles"],1);
 assert.equal(ordinary.player.frontierSeasons.records["2027-01"].boards.featured,7);
 const ordinaryRank=await call("frontier/friend-rankings?board=tower:singles",undefined,token);
 assert.deepEqual(ordinaryRank.rows.map(row=>[row.score,row.rank]),[[1,1]]);
 db.close();
});
