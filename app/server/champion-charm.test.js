import test from "node:test";
import assert from "node:assert/strict";
import { syncChampionCharm } from "../shared/charms.js";
import { GRAND_CHAMPION_BONUS, awardTrainerWin, trainerDef } from "../shared/trainers.js";
import { runTestTool } from "../shared/test-tools.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
test("legacy Champion charm is kept forever, even after a Sinnoh win or rematch",()=>{
 const p={grandChampionAt:100,items:{shinycharm:3}};
 assert.equal(syncChampionCharm(p),true);
 assert.equal(p.championCharmSource,"legacy-hoenn");
 p.regionChampions=["hoenn","sinnoh"];
 assert.equal(syncChampionCharm(p),false);
 assert.equal(p.items.shinycharm,3);
});
test("new Sinnoh champion earns exactly one reward, persisted on reload",()=>{
 const p={items:{shinycharm:2},regionChampions:["hoenn"]};
 syncChampionCharm(p);p.grandChampionAt=100;
 assert.equal(syncChampionCharm(p),false);
 p.regionChampions.push("sinnoh");
 assert.equal(syncChampionCharm(p),true);
 assert.equal(p.items.shinycharm,3);
 assert.equal(syncChampionCharm(JSON.parse(JSON.stringify(p))),false);
 assert.equal(p.championCharmSource,"sinnoh");
});
test("already completed Sinnoh save without prior Champion charm is paid once",()=>{
 const p={items:{shinycharm:2},trainerBattles:{rival:{done:["champion-sinnoh"]}}};
 assert.equal(syncChampionCharm(p),true);
 assert.equal(p.items.shinycharm,3);
 assert.equal(syncChampionCharm(p),false);
});
test("four existing charms are never lost or duplicated",()=>{
 const p={items:{shinycharm:4},regionChampions:["sinnoh"]};
 syncChampionCharm(p);assert.equal(p.items.shinycharm,4);
 assert.equal(p.championCharmSource,"sinnoh");
});
test("actual Hoenn and Sinnoh battle settlement changes only the Champion charm",()=>{
 const {store}=setup(), p=JSON.parse(store.getItem(GUEST_KEY)).player;
 p.regionsOpen=["johto","hoenn","sinnoh"];p.regionChampions=["johto"];
 p.trainerBattles.rival.done=["champion"];p.items.shinycharm=2;
 delete p.grandChampionAt;delete p.championCharmSource;
 p.leagueRun={region:"hoenn",active:true,step:4,startedAt:10};
 awardTrainerWin(p,{trainerId:"champion-hoenn",party:trainerDef("champion-hoenn").party},[],()=>0,50);
 assert.ok(p.grandChampionAt);assert.equal(p.items.shinycharm,2);
 assert.ok(p.eggs.shinyIncubator);
 p.leagueRun={region:"sinnoh",active:true,step:4,startedAt:60};
 awardTrainerWin(p,{trainerId:"champion-sinnoh",party:trainerDef("champion-sinnoh").party},[],()=>0,70);
 assert.equal(p.items.shinycharm,3);
 p.leagueRun={region:"sinnoh",active:true,step:4,startedAt:80};
 awardTrainerWin(p,{trainerId:"champion-sinnoh",party:trainerDef("champion-sinnoh").party},[],()=>0,90);
 assert.equal(p.items.shinycharm,3);
 assert.equal(GRAND_CHAMPION_BONUS.extraCharm,undefined);
});
test("simulated progression grants the same charm only at Sinnoh",()=>{
 const p={simulated:true,party:[],teamIds:[]};
 runTestTool(p,"beat-champion",{region:"hoenn"});
 assert.equal(p.items?.shinycharm||0,0);
 runTestTool(p,"beat-champion",{region:"sinnoh"});
 assert.equal(p.items.shinycharm,1);
 runTestTool(p,"beat-champion",{region:"sinnoh"});
 assert.equal(p.items.shinycharm,1);
});
