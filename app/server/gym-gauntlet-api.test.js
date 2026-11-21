import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setup, battleChoice } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { gymTrainersAt, trainerStatus } from "../shared/trainers.js";

test("account Gym run rejects skips, locks party, resumes after restart, heals manually and resets on exit/loss", async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-gym-"));
  let child, base, token;
  const stop = async () => { if (child && child.exitCode === null) { child.kill(); await once(child,"exit"); } };
  const start = async () => {
    child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, NODE_ENV:"test", PORT:"0", RIVALS_HOST:"127.0.0.1", RIVALS_DATA_DIR:dir, RIVALS_TEST_REGISTRATION:"1", RIVALS_TRUSTED_PROXY_IPS:"" }, stdio:["ignore","pipe","pipe"] });
    base = await new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error("Startup timed out")),15000);
      child.once("error", e => { clearTimeout(timer); reject(e); });
      child.once("exit", code => { clearTimeout(timer); reject(Error(`Exited ${code}`)); });
      child.stdout.on("data", data => { const m=String(data).match(/127\.0\.0\.1:(\d+)/); if(m){clearTimeout(timer);resolve(`http://127.0.0.1:${m[1]}/api/`);} });
    });
  };
  t.after(async()=> { await stop(); await rm(dir,{recursive:true,force:true}); });
  await start();
  const call = async (path, body) => {
    const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:r.status,data:await r.json()};
  };
  const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,JSON.stringify(r));return r.data;};
  token=(await ok("auth",{name:"JourneyQA",email:"gym@example.test",password:"testing-password-123",register:true})).token;
  const db=new DatabaseSync(join(dir,"game.sqlite"));
  const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  Object.assign(p,{currentRegion:"kanto",badges:["boulder"],pokedex:{seen:[],caught:Array.from({length:60},(_,i)=>`qa-${i}`)},items:{...p.items,potion:5},teamIds:p.teamIds.slice(0,3)});
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),p.name);db.close();
  const [first,second]=gymTrainersAt("cerulean-gym");
  assert.equal((await call("trainer/battle",{id:second.id,step:1})).status,400);
  assert.equal((await call("trainer/battle",{id:"cerulean-gym",step:2})).status,400);
  let battle=(await ok("trainer/battle",{id:first.id})).battle;
  assert.equal((await call("gym/abandon",{})).status,409,"cannot abandon a live battle without forfeiting");
  for(let i=0;!battle.ended&&i<160;i++)battle=(await ok("move",{choice:battleChoice(battle)})).battle;
  assert.equal(battle.winner,"JourneyQA");
  const won=await ok("me");assert.equal(won.gymRun.step,1);
  assert.equal((await call("party",{ids:p.teamIds.slice(1)})).status,400);
  for(const path of ["battle","expedition","center/heal","league/start","idle/start","safari/start","quests/encounter","mart/buy","rooms"])
    assert.equal((await call(path,{})).status,409,path);
  assert.equal((await call("trainer/battle",{id:"bug-catcher-doug"})).status,400);
  assert.deepEqual((await ok("me")).teamIds,p.teamIds);
  await stop();await start();
  assert.equal((await ok("me")).gymRun.step,1);
  const dataDb=new DatabaseSync(join(dir,"game.sqlite"));
  const saved=JSON.parse(dataDb.prepare("SELECT data FROM users WHERE name=?").get(p.name).data);
  saved.party[0].cond.hp=1;
  dataDb.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(saved),p.name);dataDb.close();
  const healed=await ok("items/heal",{id:p.teamIds[0],item:"potion"});
  assert.equal(healed.party[0].condition.hp,21);
  assert.equal(healed.items.potion,saved.items.potion - 1);
  assert.equal(healed.gymRun.step,1);
  const ended=await ok("gym/abandon",{step:999});
  assert.equal(ended.gymRun.active,false);assert.equal(ended.gymRun.outcome,"left");assert.deepEqual(ended.badges,["boulder"]);
  assert.equal(trainerStatus(ended,first.id).state,"ready");assert.equal(trainerStatus(ended,second.id).state,"locked");
  await ok("trainer/battle",{id:first.id});await ok("flee",{});
  const lost=await ok("me");assert.equal(lost.gymRun.outcome,"lost");assert.equal(lost.gymRun.active,false);
  assert.equal(trainerStatus(lost,first.id).state,"ready");
});
