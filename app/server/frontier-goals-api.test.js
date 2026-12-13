import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { BP_DAILY_CAP } from "../shared/battle-tower.js";
import { gameDay } from "../shared/reset-clock.js";

test("account achievements are awarded once at the daily battle cap", {timeout:30_000}, async t => {
  const dir = await mkdtemp(join(tmpdir(),"rivals-frontier-goals-"));
  const child = spawn(process.execPath, ["server/index.js"], { env:{
    ...process.env, NODE_ENV:"test", PORT:"0", RIVALS_HOST:"127.0.0.1",
    RIVALS_DATA_DIR:dir, RIVALS_TEST_REGISTRATION:"1", RIVALS_TRUSTED_PROXY_IPS:"",
  },stdio:["ignore","pipe","pipe"] });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child,"exit"); }
    await rm(dir,{recursive:true,force:true});
  });
  const base = await new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(Error("Local game server did not start.")), 15000);
    child.once("error", err => {clearTimeout(timer); reject(err);});
    child.stdout.on("data", data => {
      const found = String(data).match(/127\.0\.0\.1:(\d+)/);
      if (found) {clearTimeout(timer);resolve(`http://127.0.0.1:${found[1]}/api/`);}
    });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base+path, {method:body ? "POST" : "GET",
      headers:{"Content-Type":"application/json",...(token ? {Authorization:`Bearer ${token}`} : {})},
      body:body ? JSON.stringify(body) : undefined,signal:AbortSignal.timeout(10000)});
    return {status:r.status, data:await r.json()};
  };
  const name = "FrontierGoalsQA";
  const auth = await call("auth",{name,email:"frontier-goals@example.test",password:"test-password-12345",register:true});
  assert.equal(auth.status,200);
  token = auth.data.token;
  const db = new DatabaseSync(join(dir,"game.sqlite"));
  const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
  p.trainerBattles = {rival:{done:["champion"]}};
  const daily = {day:gameDay(Date.now()),bp:BP_DAILY_CAP};
  p.tower = {bp:20,best:7,daily};
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),name);
  db.close();
  const forged = await call("frontier/goals/claim",{ids:["tower-round","tower-gold"], bp:10000000});
  assert.equal(forged.status,400);
  const responses = await Promise.all(Array.from({length:2},() => call("frontier/goals/claim",{ids:["tower-round"]})));
  assert.ok(responses.every(r => r.status === 200));
  assert.deepEqual(responses.map(r => r.data.bp).sort((a,b)=>a-b),[0,5]);
  const {data} = await call("me");
  assert.equal(data.tower.bp,25);
  assert.equal(data.tower.goalClaims["tower-round"],true);
  assert.deepEqual(data.tower.daily,daily);
});
