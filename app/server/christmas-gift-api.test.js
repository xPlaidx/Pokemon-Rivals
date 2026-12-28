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

test("Christmas claim is authoritative and idempotent across concurrent requests",{timeout:90000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-season-test-"));
 const clock=join(dir,"clock.mjs");await writeFile(clock,"Date.now=()=>Date.UTC(2026,11,25,16,0,1);");
 const child=spawn(process.execPath,["--import",clock,"server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_NO_EVENTS:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
 let stderr="";child.stderr.on("data",x=>stderr+=x);
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit");}await rm(dir,{recursive:true,force:true})});
 const base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Server startup timeout: "+stderr)),15000);child.once("exit",c=>{clearTimeout(timer);reject(Error("Server exit "+c+": "+stderr))});child.stdout.on("data",x=>{const m=String(x).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1]+"/api/")}})});
 async function request(path,body,token){const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:response.status,data:await response.json()}}
 async function call(path,body,token,expected=200){const r=await request(path,body,token);assert.equal(r.status,expected,path+": "+JSON.stringify(r.data.error));return r.data}

 const name="ChristmasQA",auth=await call("auth",{name,email:"christmas@example.test",password:"test-password-12345",register:true});
 const token=auth.token, before=await call("me",undefined,token);
 const responses=await Promise.all([request("christmas/claim",{money:999999,research:90000},token),request("christmas/claim",{},token)]);
 assert.ok(responses.every(r=>r.status===200));
 const after=await call("me",undefined,token);
 assert.equal(after.money,(before.money||0)+100000);
 assert.equal(after.research,(before.research||0)+5000);
 assert.equal(after.tickets,before.tickets);
 assert.equal(after.items.rarecandy,(before.items.rarecandy||0)+25);
 assert.equal(after.items.mastertrainingcandy,(before.items.mastertrainingcandy||0)+1);
 assert.equal(after.eggs.list.length,(before.eggs?.list?.length||0)+1);
 const db=new DatabaseSync(join(dir,"game.sqlite"));
 const saved=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
 assert.equal(saved.eggs.list.at(-1).guaranteedShiny,true);assert.equal(saved.eggs.list.at(-1).tier,"rare");assert.ok(saved.christmasGift2026.claimedAt);db.close();
});
