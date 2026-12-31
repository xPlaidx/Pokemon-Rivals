import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { ordinaryFrontierBestInfo, recordFrontierWin } from "../shared/frontier-records.js";
import { frontierFriendRankRows, parseFriendRankBoard, FRIEND_RANK_FACILITIES } from "../shared/frontier-friend-rankings.js";
import { commitSeasonStart, SEASONS } from "../shared/frontier-seasons.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
const ordinaryTime=Date.UTC(2026,11,29,16),rankedTime=Date.UTC(2027,0,5,16);

function profile(p,i){
 const names=["LobbyHost","LobbyRival","LobbyPartner","LobbyFourth","LobbyStranger"];
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.simulated=false;
 p.avatar=["red","leaf","brendan","red","red"][i];
 p.tower={bp:5,best:[12,12,33,200,300][i],symbols:{},run:null,
  doubles:{best:[9,5,6,250,350][i]},
  pyramid:{best:[8,18,12,29,30][i],run:null,symbols:{}},
  factory:{best:[7,21,14,201,301][i],doubles:{best:i===0?2:0}},
  castle:{best:0,doubles:{best:0}},arcade:{best:0,doubles:{best:0}},hall:{best:[7,20,4,202,302][i]}
 };
 if(i===2)p.tower.ordinaryBest=8; // featured high does not enter ordinary board
 if(i===3)p.friends=p.friends.filter(n=>n!==names[0]); // viewer still has an outgoing one-way link
 if(i===4)p.friends=[names[0]]; // a one-way incoming link is not a friend
}
test("friend rank scores set relative ties, unranked zeros, distinct formats and lifetime Pyramid practice without exposing save data",()=>{
 const players=[{name:"Host",avatar:"red",tower:{best:12,doubles:{best:4},pyramid:{best:9,run:{rewardEligible:false,cleared:11}}}},
 {name:"Other",avatar:"leaf",tower:{best:12,doubles:{best:5},pyramid:{best:10}}},
 {name:"No record",avatar:"red",tower:{},email:"private@example.test",password:"secret",trainerId:"private",friends:["Host"]}];
 assert.deepEqual(frontierFriendRankRows(players,"tower:singles","Host").map(r=>[r.name,r.score,r.rank,r.you]),[["Host",12,1,true],["Other",12,1,false],["No record",0,null,false]]);
 assert.deepEqual(frontierFriendRankRows(players,"tower:doubles","Host").map(r=>[r.name,r.score]),[["Other",5],["Host",4],["No record",0]]);
 assert.equal(frontierFriendRankRows(players,"pyramid","Host")[0].score,11);
 assert.deepEqual(Object.keys(frontierFriendRankRows(players,"tower:singles","Host")[0]).sort(),["avatar","name","rank","score","you"]);
 for(const board of ["hall:doubles","pyramid:singles","tower:singles:","tower","all","factory:triples", "pyramid:"])assert.equal(parseFriendRankBoard(board),null);
 assert.equal(FRIEND_RANK_FACILITIES.length,6);
});
test("ordinary record seeds the historical pre-ranked best once and does not advance from featured ranked wins",()=>{
 const p={tower:{best:19,run:{wins:0},symbols:{}}},run=p.tower.run;
 const season=SEASONS[0];
 commitSeasonStart(p,run,{id:season.id,ranked:true,day:"2027-01-05"});
 assert.equal(p.tower.ordinaryBest,19);
 for(let n=0;n<22;n++){
   recordFrontierWin(p,"tower",rankedTime);
   run.wins++;p.tower.best=Math.max(p.tower.best,run.wins);
 }
 assert.equal(p.tower.best,22);assert.equal(p.tower.ordinaryBest,19);
 assert.equal(ordinaryFrontierBestInfo(p,"tower").score,19);
 assert.equal(p.tower.ordinaryBestCeiling,undefined);
 p.tower.run={wins:19};
 recordFrontierWin(p,"tower",ordinaryTime);
 assert.equal(p.tower.ordinaryBest,20);assert.equal(p.tower.best,22);
});
test("older mixed history is a verified floor not a guessed ordinary record, including a late ranked run",()=>{
 const p={tower:{best:47,run:null},
  frontierSeasons:{records:{"2027-01":{entryDay:"2027-01-03",boards:{featured:38,"tower:singles":12}}}}};
 assert.deepEqual(ordinaryFrontierBestInfo(p,"tower"),{score:12,ceiling:47});
 assert.equal(frontierFriendRankRows([{...p,name:"Host",avatar:"red"}],"tower:singles","Host")[0].incompleteHistory,true);
 p.tower.run={wins:12};recordFrontierWin(p,"tower",rankedTime);
 assert.equal(p.tower.ordinaryBest,13);assert.equal(p.tower.ordinaryBestCeiling,47);
 assert.equal(p.tower.best,47);
 p.tower.run.wins=47;recordFrontierWin(p,"tower",rankedTime);
 assert.equal(p.tower.ordinaryBest,48);assert.equal(p.tower.ordinaryBestCeiling,undefined);
});
test("ordinary format records advance only from matching facility and mode",()=>{
 for(const venue of ["tower","factory","hall","castle","arcade"]){
   const t={best:4,doubles:{best:0},run:{wins:2,format:venue==="hall"?"singles":"doubles"}};
   const p=venue==="tower"?{tower:t}:{tower:{[venue]:t}};
   recordFrontierWin(p,venue,ordinaryTime,venue==="hall"?"singles":"doubles");
   if(venue==="hall"){assert.equal(t.ordinaryBest,4);assert.equal(t.doubles.ordinaryBest,undefined);}
   else {assert.equal(t.doubles.ordinaryBest,3);assert.equal(t.ordinaryBest,undefined);assert.equal(ordinaryFrontierBestInfo(p,venue).score,4);}
 }
});
test("authenticated regular Friend Rankings API is friends-only, validates board, ignores scope/name overrides and updates after removal", {timeout:90000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:profile});
 const endpoint="frontier/friend-rankings?board=";
 const r=await f.call(endpoint+"tower:singles",undefined,0,"");assert.equal(r.status,401);
 const health=await f.ok("health",undefined,0);assert.equal(health.frontierFriendRankings,1);
 assert.equal((await f.ok("me",undefined,0)).frontierFriendRankings,1);
 const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));t.after(()=>db.close());
 const before=db.prepare("SELECT data FROM users WHERE name=?").get("LobbyRival").data;
 const privacyResponse=await fetch(f.base+endpoint+"tower:singles",{headers:{Authorization:"Bearer "+f.tokens[0]}});
 assert.equal(privacyResponse.headers.get("Cache-Control"),"private, no-store");
 const ranks=await f.ok(endpoint+"tower:singles&scope=all&friend=LobbyStranger",undefined,0);
 assert.deepEqual(ranks,{version:1,board:"tower:singles",metric:"wins",friends:2,rows:[
  {name:"LobbyHost",avatar:"red",score:12,rank:1,you:true},
  {name:"LobbyRival",avatar:"leaf",score:12,rank:1,you:false},
  {name:"LobbyPartner",avatar:"brendan",score:8,rank:3,you:false}
 ]});
 assert.equal(db.prepare("SELECT data FROM users WHERE name=?").get("LobbyRival").data,before,"Ranking GET may not mutate a friend's save");
 const doubles=await f.ok(endpoint+"tower:doubles",undefined,0);
 assert.deepEqual(doubles.rows.map(r=>r.score),[9,6,5]);
 const pyramid=await f.ok(endpoint+"pyramid",undefined,0);
 assert.deepEqual(pyramid.rows.map(r=>[r.name,r.score,r.rank]),[["LobbyRival",18,1],["LobbyPartner",12,2],["LobbyHost",8,3]]);
 assert.equal(pyramid.metric,"floors");
 for(const board of ["factory:singles","factory:doubles","castle:singles","castle:doubles","arcade:singles","arcade:doubles","hall:singles"]){
   const data=await f.ok(endpoint+board,undefined,0);assert.equal(data.rows.length,3);assert.equal(data.board,board);
 }
 const zeros=await f.ok(endpoint+"castle:doubles",undefined,0);assert.ok(zeros.rows.every(r=>r.score===0&&r.rank===null));
 for(const board of ["hall:doubles","pyramid:singles","tower:singles:","all"])await f.ok(endpoint+board,undefined,0,400);
 const outsider=await f.ok(endpoint+"tower:singles",undefined,4);assert.equal(outsider.friends,0);assert.deepEqual(outsider.rows.map(r=>r.name),["LobbyStranger"]);
 await f.ok("friends/remove",{name:"LobbyRival"},0,204);
 const updated=await f.ok(endpoint+"tower:singles",undefined,0);assert.equal(updated.friends,1);
 assert.deepEqual(updated.rows.map(r=>[r.name,r.rank]),[["LobbyHost",1],["LobbyPartner",2]]);
 const stored=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("LobbyPartner").data);
 stored.simulated=true;db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored),"LobbyPartner");
 assert.equal((await f.ok(endpoint+"tower:singles",undefined,0)).friends,0,"Simulated accounts do not rank");
});

test("multi-metric boards preserve A0 clears, ordinary Hall types and distinguish unverified career history",async()=>{
 const {friendRankMetricBoards}=await import("../shared/frontier-friend-rankings.js");
 const {ordinaryFrontierCareerInfo}=await import("../shared/frontier-records.js");
 const trio="Bulbasaur|Charmander|Squirtle";
 const p={name:"First",tower:{best:12,totalWins:37,run:null,pyramid:{best:30,ascensions:{[trio]:0}},hall:{bestTypeRanks:{Fire:7,Water:3},run:{season:{ranked:true},ranks:{Grass:10}}}}};
 const q={name:"Second",tower:{best:30,totalWins:55,ordinaryBest:8,pyramid:{best:29,run:{floor:30,cleared:29,ascension:5,rewardEligible:false}},hall:{bestTypeRanks:{Ice:7,Flying:5},run:{ranks:{Poison:2}}}}};
 const r={name:"Third",tower:{pyramid:{best:30,ascensions:{[trio]:0,"x":10}}}};
 const asc=friendRankMetricBoards([p,q,r],"pyramid","First");
 assert.deepEqual(asc[0].rows.map(r=>r.score),[30,30,29]);
 assert.deepEqual(asc[1].rows.map(r=>[r.name,r.score,r.rank]),[["First",0,1],["Third",0,1],["Second",null,null]]);
 const tower=friendRankMetricBoards([p,q,r],"tower:singles","First");
 assert.deepEqual(tower[1].rows.map(r=>[r.name,r.score,!!r.incompleteHistory]),[["First",37,false],["Second",8,true],["Third",0,false]]);
 const hall=friendRankMetricBoards([p,q,r],"hall:singles","First");
 assert.deepEqual(hall[2].rows.map(r=>[r.name,r.score,r.rank]),[["First",7,1],["Second",7,1],["Third",0,null]]);
 assert.deepEqual(hall[3].rows.map(r=>r.score),[3,2,0]);
 const player={tower:{best:10,totalWins:21,run:{wins:0},symbols:{}}};
 commitSeasonStart(player,player.tower.run,{id:SEASONS[0].id,ranked:true,day:"2027-01-05"});
 for(let n=0;n<2;n++){recordFrontierWin(player,"tower",rankedTime);player.tower.run.wins++;};
 assert.equal(ordinaryFrontierCareerInfo(player,"tower").score,21);
 player.tower.run={wins:0};recordFrontierWin(player,"tower",ordinaryTime);
 assert.equal(ordinaryFrontierCareerInfo(player,"tower").score,22);
 assert.equal(player.tower.totalWins,24);
});

test("expanded API opts in; all categories are reciprocal friends only, and old clients keep their shape", {timeout:90000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  profile(p,i);
  p.tower.totalWins=[44,32,55,9999,9999][i];
  p.tower.pyramid.ascensions=i===0?{"Bulbasaur|Charmander|Squirtle":0}:i===1?{"Bulbasaur|Charmander|Squirtle":3}:{};
  p.tower.hall.bestTypeRanks={Fire:i===0?9:5,Water:i===1?9:2};
 }});
 const old=await f.ok("frontier/friend-rankings?board=pyramid",undefined,0);
 assert.equal(old.boards,undefined);assert.equal(old.version,1);
 const expanded=await f.ok("frontier/friend-rankings?board=pyramid&metrics=all&scope=all",undefined,0);
 assert.deepEqual(expanded.rows,old.rows);
 assert.deepEqual(expanded.boards[1].rows.map(r=>[r.name,r.score,r.rank]),[["LobbyRival",3,1],["LobbyHost",0,2],["LobbyPartner",null,null]]);
 for(const board of ["tower:singles","tower:doubles","factory:singles","factory:doubles","hall:singles","castle:singles","castle:doubles","arcade:singles","arcade:doubles"]){
   const response=await f.ok("frontier/friend-rankings?metrics=all&board="+board,undefined,0);
   assert.equal(response.boards.length,board.startsWith("hall")?4:2);
   for(const b of response.boards)assert.deepEqual(b.rows.map(r=>r.name).sort(),["LobbyHost","LobbyPartner","LobbyRival"]);
 }
});
