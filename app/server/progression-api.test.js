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
import { legendaryQuestsFor } from "../shared/research-quests.js";
import { trainersAt } from "../shared/trainers.js";

test("account authority validates early travel, single Celadon gift, standard ship trainers and region-visible legends",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"rivals-progression-"));let child,base,token;
  const stop=async()=>{if(child&&child.exitCode===null){child.kill();await once(child,"exit");}};
  async function start(){
    child=spawn(process.execPath,["server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
    base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Startup timed out")),15000);child.once("error",e=>{clearTimeout(timer);reject(e)});child.once("exit",code=>{clearTimeout(timer);reject(Error(`Exited ${code}`))});child.stdout.on("data",data=>{const m=String(data).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve(`http://127.0.0.1:${m[1]}/api/`)}})});
  }
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})});await start();
  const call=async(path,body)=>{const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json()}};
  const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,`${path}: ${JSON.stringify(r.data)}`);return r.data};
  token=(await ok("auth",{name:"JourneyQA",email:"progression@example.test",password:"testing-password-123",register:true})).token;
  function edit(change){const db=new DatabaseSync(join(dir,"game.sqlite"));const stored=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("JourneyQA").data);change(stored);db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored),"JourneyQA");db.close()}
  const fixture=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  edit(p=>Object.assign(p,fixture,{badges:["boulder"],regionsOpen:[],currentRegion:"kanto",regionChampions:[],trainerBattles:{trainers:{},rival:{done:["champion"]}}}));
  assert.equal((await call("gifts/claim",{id:"celadon-eevee"})).status,400,"Cascade route is still required");
  const before=await ok("me");assert.equal(before.gifts,undefined);
  const diglett=await ok("expedition",{region:"digletts-cave",method:"land"});assert.ok(["Diglett","Dugtrio"].includes(diglett.player.encounter.species));await ok("flee",{});
  edit(p=>{p.badges.push("cascade");p.areaQuests.eeveeExpedition="earned";});
  await ok("battle",{});assert.equal((await call("gifts/claim",{id:"celadon-eevee"})).status,409);await ok("flee",{});
  const funded=await ok("me"),gift=await ok("gifts/claim",{id:"celadon-eevee",species:"Mew",level:100});
  assert.equal(gift.pokemon.species,"Eevee");assert.equal(gift.pokemon.level,25);assert.deepEqual(gift.player.teamIds,funded.teamIds);assert.equal(gift.player.tickets,funded.tickets);assert.equal(gift.player.balls,funded.balls);
  const id=gift.pokemon.id;assert.equal((await call("gifts/claim",{id:"celadon-eevee"})).status,400);assert.equal((await call("gifts/claim",{id:"forged"})).status,400);
  await stop();await start();
  assert.equal((await ok("me")).party.filter(c=>c.id===id).length,1);assert.equal((await call("gifts/claim",{id:"celadon-eevee"})).status,400);
  const first=trainersAt("ss-anne")[0];const ship=await ok("trainer/battle",{id:first.id});assert.equal(ship.battle.trainer.id,first.id);await ok("flee",{});
  const closed=await call("quests/encounter",{id:"raikou"});assert.equal(closed.status,400);
  await ok("region/open",{region:"johto",starter:"Chikorita"});
  const johto=await ok("me");assert.equal(legendaryQuestsFor(johto).filter(l=>l.region==="johto").length,6);for(const id of ["raikou","entei","suicune","lugia","hooh","celebi"])assert.ok(johto.quests.legends[id],id);
  const tickets=johto.tickets;assert.equal((await call("quests/encounter",{id:"raikou",ready:true,minBadges:0})).status,400);assert.equal((await ok("me")).tickets,tickets);
  edit(p=>{p.regionChampions=["johto"];p.trainerBattles.rival.done.push("champion-johto")});
  await ok("region/open",{region:"hoenn",starter:"Mudkip"});
  const hoenn=await ok("me");assert.equal(legendaryQuestsFor(hoenn).filter(l=>l.region==="hoenn").length,10);assert.ok(hoenn.quests.legends.jirachi);assert.ok(hoenn.quests.legends.deoxys);
  assert.equal((await call("quests/encounter",{id:"jirachi",ready:true,requiresChampion:false})).status,400);assert.equal((await ok("me")).tickets,hoenn.tickets);
});
