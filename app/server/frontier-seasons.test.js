import test from "node:test";
import assert from "node:assert/strict";
import {SEASONS,seasonAt,nextSeason,seasonAnnouncement,acknowledgeSeasonAnnouncement,prepareSeasonStart,commitSeasonStart,seasonSeed,recordSeasonWin,claimSeasonGoal,claimSeasonRibbon,seasonView,rankRows,seasonCrowns,annualRanks,themedRosterProblem,recordSeasonSwap} from "../shared/frontier-seasons.js";
import {startTowerRun,leaveTower,towerOf} from "../shared/battle-tower.js";
import {startFactoryRun,leaveFrontier} from "../shared/frontier-facilities.js";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const jan=Date.UTC(2027,0,1,6);
const at=(m,d=5)=>Date.UTC(2027,m-1,d,18);
function player(name="QA"){const {store}=setup();const p=JSON.parse(store.getItem(GUEST_KEY)).player;p.name=name;p.simulated=false;p.trainerBattles={rival:{done:["champion"]}};p.party.forEach(m=>m.heldItem=null);p.tower={bp:0,best:19,symbols:{silver:true},free:{day:"2027-01-01"}};p.tickets=0;p.items={};return p}
function meta(p,s,ranked,now,ids=p.party.slice(0,3).map(m=>m.id),other={}){return prepareSeasonStart(p,s.facility,{ranked,seasonId:s.id,format:s.battleFormat,ids,...other},now)}
test("calendar launches at Central midnight; all contiguous months and reward totals",()=>{
 assert.equal(seasonAt(jan-1),undefined);assert.equal(seasonAt(jan).id,"2027-01");
 for(let i=0;i<12;i++){const s=SEASONS[i];assert.equal(seasonAt(at(i+1)).id,s.id);assert.equal(s.rewards.reduce((n,r)=>n+r.bp,0),300);if(i<11)assert.equal(s.end,SEASONS[i+1].start);}
 assert.equal(seasonAt(Date.UTC(2028,0,1,6)),undefined);
});
test("daily previews Dec 25–31, once per server day, and welcomes once per season",()=>{
 const p=player();const dec25=Date.UTC(2026,11,25,6);
 assert.equal(seasonAnnouncement(p,dec25-1),null);
 for(let i=0;i<7;i++){const t=dec25+i*86400000;const a=seasonAnnouncement(p,t);assert.equal(a.days,7-i);assert.equal(a.seasonId,"2027-01");assert.equal(acknowledgeSeasonAnnouncement(p,a.key,t),true);assert.equal(seasonAnnouncement(p,t+1000),null);}
 const welcome=seasonAnnouncement(p,jan);assert.equal(welcome.kind,"welcome");
 assert.equal(acknowledgeSeasonAnnouncement(p,welcome.key,jan),true);assert.equal(seasonAnnouncement(p,jan+86400000),null);
 const febPreview=seasonAnnouncement(p,Date.UTC(2027,0,25,6));assert.equal(febPreview.seasonId,"2027-02");assert.equal(febPreview.days,7);
 assert.equal(seasonAnnouncement(p,Date.UTC(2027,0,25,6)-1),null);
 const febWelcome=seasonAnnouncement(p,Date.UTC(2027,1,1,6));assert.equal(febWelcome.kind,"welcome");
});
test("final seven-day countdown also announces the ending when no later season is scheduled",()=>{
 const p=player();p.frontierSeasons={welcomed:{"2027-12":true}};
 const start=Date.UTC(2027,11,25,6);
 assert.equal(seasonAnnouncement(p,start-1),null);
 for(let i=0;i<7;i++){const t=start+i*86400000,a=seasonAnnouncement(p,t);assert.equal(a.kind,"ending");assert.equal(a.seasonId,"2027-12");assert.equal(a.days,7-i);assert.equal(acknowledgeSeasonAnnouncement(p,a.key,t),true);assert.equal(seasonAnnouncement(p,t+1000),null);}
 assert.equal(seasonAnnouncement(p,Date.UTC(2028,0,1,6)),null);
});
test("ranked start is separate free daily entry; same opponent seed; no paid retry; normal ticket budget untouched",()=>{
 const p=player(),q=player("Other"),s=SEASONS[0],ids=p.party.slice(0,3).map(m=>m.id),m=meta(p,s,true,jan);
 assert.equal(seasonSeed(m,123),seasonSeed(meta(q,s,true,jan),987));
 assert.equal(seasonView(p,jan).entryUsed,false);
 const run=startTowerRun(p,ids,seasonSeed(m,23),jan,{},s.battleFormat,true);
 commitSeasonStart(p,run,m);
 assert.equal(p.tickets,0);assert.equal(p.tower.free.day,"2027-01-01");
 assert.equal(seasonView(p,jan).entryUsed,true);leaveTower(p);
 assert.throws(()=>meta(p,s,true,jan),/used/);
 assert.equal(seasonView(p,jan+86400000).entryUsed,false);
 assert.equal(p.tower.best,19);
});
test("invalid format, season, and invalid teams do not consume ranked entry",()=>{
 const p=player(),s=SEASONS[0];
 assert.throws(()=>meta(p,s,true,jan,[],{format:"doubles"}),/changed/);
 const m=meta(p,s,true,jan,[]);
 assert.throws(()=>startTowerRun(p,[],32,jan,{},"singles",true),/Choose/);
 assert.equal(seasonView(p,jan).entryUsed,false);
});
test("all themed constraints count introduced generations and shared types correctly",()=>{
 const facts={types:[["Fire"],["Fire","Flying"],["Fire","Steel"]],gens:[1,1,1],weather:true};
 assert.equal(themedRosterProblem(SEASONS[3],facts,"Fire"),null);
 assert.ok(themedRosterProblem(SEASONS[3],facts,"Flying"));
 assert.equal(themedRosterProblem(SEASONS[5],facts),null);assert.ok(themedRosterProblem(SEASONS[5],{...facts,weather:false}));
 for(let n=8;n<=11;n++){assert.equal(themedRosterProblem(SEASONS[n-1],{...facts,gens:[n-7,n-7,n-7]}),null);assert.ok(themedRosterProblem(SEASONS[n-1],{...facts,gens:[1,2,3]}));}
 assert.equal(themedRosterProblem(SEASONS[11],{...facts,gens:[1,2,3,4]}),null);assert.ok(themedRosterProblem(SEASONS[11],{...facts,gens:[1,2,2,4]}));
});
test("featured and ordinary boards separate, no rollover credit; late win remains lifetime only",()=>{
 const p=player(),s=SEASONS[0],ids=p.party.slice(0,3).map(m=>m.id),m=meta(p,s,true,jan);
 const run={season:m,startedAt:jan,wins:21};
 recordSeasonWin(p,"tower",run,{won:true,wins:21},jan);
 recordSeasonWin(p,"tower",run,{won:true,wins:22},Date.UTC(2027,1,1,6));
 const r=p.frontierSeasons.records[s.id];assert.equal(r.boards.featured,21);assert.equal(r.boards["tower:singles"],undefined);assert.equal(p.frontierSeasons.records["2027-02"],undefined);
 run.season=meta(p,s,false,jan);recordSeasonWin(p,"tower",run,{won:true,wins:4},jan);assert.equal(r.boards["tower:singles"],4);
 for(let i=0;i<7;i++)recordSeasonWin(p,"castle",run,{won:true,wins:i+1},jan);assert.equal(r.side,7);
});
test("claim idempotence, exact reward, capacity failure does not spend or partially claim; old season rewards remain available",()=>{
 const p=player(),s=SEASONS[0],run={season:meta(p,s,true,jan),wins:28};
 recordSeasonWin(p,"tower",run,{won:true,wins:28},jan);
 run.season={...run.season,ranked:false};for(let i=0;i<7;i++)recordSeasonWin(p,"castle",run,{won:true,wins:i+1},jan);
 p.tower.daily={day:"2027-01-01",bp:120};p.tickets=999;
 const before=structuredClone(p);
 assert.throws(()=>claimSeasonGoal(p,s.id,3,null,at(2)),/room/);assert.deepEqual(p,before);
 claimSeasonGoal(p,s.id,0,null,at(2));assert.equal(p.tower.bp,35);assert.equal(p.items.rarecandy,25);
 assert.throws(()=>claimSeasonGoal(p,s.id,0,null,at(2)),/already/);
 assert.equal(p.tower.bp,35);assert.equal(p.tower.daily.bp,120);
 p.tickets=0;claimSeasonGoal(p,s.id,3,null,at(2));assert.equal(p.tickets,5);
 claimSeasonRibbon(p,s.id,p.party[0].id,at(2));assert.equal(p.trainerLegacy.ribbons[p.party[0].id]["season:2027-01"].title,"Opening Bell Ribbon");
 assert.throws(()=>claimSeasonRibbon(p,s.id,p.party[0].id,at(2)),/Complete/);
});
test("Factory separate seeded rentals and legal swap objective",()=>{
 const p=player(),s=SEASONS[2],t=at(3),m=meta(p,s,true,t,[]);
 const run=startFactoryRun(p,seasonSeed(m,1),t,"singles",true);commitSeasonStart(p,run,m);
 assert.equal(p.tickets,0);assert.equal(run.rentals.length,6);
 for(let i=0;i<4;i++)recordSeasonSwap(p,run,t);
 assert.equal(p.frontierSeasons.records[s.id].side,3);leaveFrontier(p,"factory");
 assert.throws(()=>meta(p,s,true,t,[]),/used/);
});
test("ranking only shares name/avatar/score/rank, ties share crown, best eight count",()=>{
 const players=[player("A"),player("B"),player("C")];
 for(const s of SEASONS)for(let i=0;i<players.length;i++){
  players[i].frontierSeasons??={records:{}};players[i].frontierSeasons.records[s.id]={boards:{featured:i===2?3:28}};
 }
 assert.deepEqual(rankRows(players,"2027-01").map(r=>r.rank),[1,1,3]);
 assert.deepEqual(Object.keys(rankRows(players,"2027-01")[0]).sort(),["avatar","name","rank","score"]);
 assert.deepEqual(seasonCrowns(players,"2027-01",at(2)).map(r=>r.name),["A","B"]);
 assert.equal(seasonCrowns(players.slice(0,1),"2027-01",at(2)).length,0);
 assert.deepEqual(annualRanks(players,Date.UTC(2028,0,1,6)).map(r=>r.score),[24,24]);
});
test("all side objectives count only intended qualifying battles",()=>{
 const p=player(); const r=(n)=>p.frontierSeasons.records[SEASONS[n-1].id];
 const win=(n,f,format,facts,extra={})=>recordSeasonWin(p,f,{format,season:{id:SEASONS[n-1].id,ranked:false,facts}},{won:true,wins:1,...extra},at(n));
 for(let i=0;i<7;i++)win(2,"castle","singles",{ids:[]});assert.equal(r(2).side,0);
 for(let i=0;i<7;i++)win(2,"castle","doubles",{ids:[]});assert.equal(r(2).side,7);
 // A shared type only counts if it has been selected in ranked entry. Do not sum types.
 win(4,"hall","singles",{ids:[],types:[["Fire"]]});r(4).selectedTypes=["Fire","Water"];
 for(let i=0;i<4;i++){win(4,"hall","singles",{ids:[],types:[["Fire"]]});win(4,"hall","singles",{ids:[],types:[["Water"]]});}
 assert.equal(r(4).side,4);for(let i=0;i<3;i++)win(4,"hall","singles",{ids:[],types:[["Fire"]]});assert.equal(r(4).side,7);
 for(let i=0;i<7;i++)win(5,"castle","singles",{ids:[]});assert.equal(r(5).side,7);
 for(const condition of ["Rain","Rain","Neutral","Sun","Hail"])win(6,"arcade","doubles",{ids:[]},{condition});assert.equal(r(6).side,3);
 for(let i=0;i<10;i++)win(7,"hall","singles",{ids:[]},{type:"Fire"});assert.equal(r(7).side,9);
 for(const type of ["Water","Grass"])win(7,"hall","singles",{ids:[]},{type});assert.equal(r(7).side,10);
 for(let n=8;n<=11;n++){const f=n===11?"arcade":"tower",format=n===9?"singles":"doubles";win(n,f,format,{ids:[],gens:[1,2,3]});assert.equal(r(n).side,0);for(let i=0;i<7;i++)win(n,f,format,{ids:[],gens:[n-7,n-7,n-7]});assert.equal(r(n).side,7);}
 for(const f of ["tower","tower","factory","castle"])win(12,f,"singles",{ids:[]},{roundDone:true});assert.equal(r(12).side,3);
});
test("permanent crown snapshot does not move after a later record change",async()=>{
 const {DatabaseSync}=await import("node:sqlite"),{seasonStandings,annualFromFinal}=await import("./season-standings.js");
 const db=new DatabaseSync(":memory:");db.exec("CREATE TABLE frontier_season_final(id TEXT PRIMARY KEY,data TEXT NOT NULL)");
 const players=[player("A"),player("B")];players.forEach((p,i)=>p.frontierSeasons={records:{"2027-01":{boards:{featured:14-i*7}}}});
 const before=seasonStandings(db,players,at(2));assert.equal(before["2027-01"].crowns[0].name,"A");
 players[1].frontierSeasons.records["2027-01"].boards.featured=99;
 assert.deepEqual(seasonStandings(db,players,at(2)),before);
 assert.deepEqual(annualFromFinal(before,players).map(r=>r.score),[3,2]);db.close();
});
