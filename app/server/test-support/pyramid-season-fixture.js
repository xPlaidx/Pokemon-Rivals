import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {DatabaseSync} from "node:sqlite";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {setup} from "./hoenn-journey.js";
import {GUEST_KEY} from "../../src/guest.js";
export async function pyramidSeasonFixture(cleanup,{now=Date.UTC(2027,0,8,18)}={}){
 const dir=await mkdtemp(join(tmpdir(),"rivals-pyramid-season-")),clock=join(dir,"clock.mjs"),stamp=join(dir,"time");
 await writeFile(stamp,String(now));await writeFile(clock,`import {readFileSync} from "node:fs";Date.now=()=>Number(readFileSync(${JSON.stringify(stamp)},"utf8"));`);
 const child=spawn(process.execPath,["--import",clock,"server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_NO_EVENTS:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
 let stderr="";child.stderr.on("data",x=>stderr+=x);
 cleanup(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit")}await rm(dir,{recursive:true,force:true})});
 const base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Server startup timeout: "+stderr)),15000);child.once("exit",c=>{clearTimeout(timer);reject(Error("Server exit "+c+": "+stderr))});child.stdout.on("data",x=>{const m=String(x).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1]+"/api/")}})});
 const names=["PyramidQA","PyramidFriend","PyramidOther"],tokens=[];
 const call=async(path,body,i,token=tokens[i])=>{const res=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:res.status,data:res.status===204?null:await res.json()}};
 const ok=async(path,body,i,status=200)=>{const r=await call(path,body,i);assert.equal(r.status,status,path+": "+JSON.stringify(r.data?.error));return r.data};
 for(const name of names)tokens.push((await ok("auth",{name,email:name+"@example.test",password:"test-password-12345",register:true})).token);
 const db=new DatabaseSync(join(dir,"game.sqlite"));cleanup(()=>db.close());
 const {store}=setup(),fixture=JSON.parse(store.getItem(GUEST_KEY)).player;
 const raw=i=>JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(names[i]).data);
 const write=(i,p)=>db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),names[i]);
 for(let i=0;i<names.length;i++){
  const p=raw(i);
  Object.assign(p,{regionChampions:["kanto","johto","hoenn","sinnoh"],trainerBattles:{rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}},regionsOpen:["johto","hoenn","sinnoh"],currentRegion:"sinnoh",starterPending:false,rivalPending:false,tickets:0,tower:{bp:0,best:0,symbols:{},run:null},friends:i===0?[names[1]]:i===1?[names[0]]:[],avatar:["brendan","dawn","ethan"][i]});
  p.party=fixture.party.map((m,j)=>({...m,id:names[i]+"-"+j,heldItem:null}));
  Object.assign(p.party[0],{species:"Mewtwo",nature:"Modest",moveIds:["confusion"],ability:"Pressure",abilitySlot:0});
  Object.assign(p.party[1],{species:"Machop",gender:"M",moveIds:["lowkick"],ability:"Guts",abilitySlot:0});
  Object.assign(p.party[2],{species:"Gible",gender:"M",moveIds:["tackle"],ability:"Sand Veil",abilitySlot:0});
  p.teamIds=p.party.map(m=>m.id);write(i,p);
 }
 return {names,tokens,call,ok,raw,write,time:async value=>writeFile(stamp,String(value)),base,now};
}
