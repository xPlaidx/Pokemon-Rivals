import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {recordPyramidSeasonProgress} from "../shared/pyramid-seasons.js";
import {SEASONS,stateFor,seasonView,prepareSeasonStart,recordSeasonWin,claimSeasonGoal,rankRows,seasonCrowns} from "../shared/frontier-seasons.js";
import {seasonStandings,annualFromFinal} from "./season-standings.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,pyramidDailyEntry} from "../shared/battle-pyramid.js";
import {useBasePP} from "../shared/battle.js";
import {gameDay} from "../shared/reset-clock.js";
const {Battle}=createRequire(import.meta.url)("pokemon-showdown");
const ts=(month,day=1,hour=6)=>Date.UTC(2027,month-1,day,hour);
const player=(name="QA")=>({name,regionChampions:["kanto","johto","hoenn","sinnoh"],trainerBattles:{rival:{done:["champion"]}},tower:{bp:0,best:0,symbols:{},run:null},tickets:0,items:{},builds:[],party:[
 {id:"a",species:"Mewtwo",level:100,moveIds:["confusion"],gender:"N",nature:"Modest",abilitySlot:0},
 {id:"b",species:"Machop",level:100,moveIds:["lowkick"],gender:"M",nature:"Modest",abilitySlot:0},
 {id:"c",species:"Gible",level:100,moveIds:["tackle"],gender:"M",nature:"Modest",abilitySlot:0},
],teamIds:["a","b","c"]});
const action=(p,r,now,body)=>pyramidAction(p,{id:r.id,revision:r.revision,...body},now);
function begin(p,now,seed=13){
 const r=startPyramid(p,{ids:p.teamIds,rewardDraft:1},seed,now);
 action(p,r,now,{action:"boon",boonId:r.boonOffers[0].id});
 return r;
}
function battleWin(p,r,now){
 const node=r.nodes.find(n=>["wild","trainer","elite","champion"].includes(n.kind));
 assert.ok(node);
 const setup=pyramidBattleSetup(p,r,node.id,undefined,now);
 const b=new Battle({formatid:"gen4customgame",seed:[2,3,4,5]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");
 const e={battle:b,settled:false};
 assert.equal(settlePyramidBattle(p,e,now),true);assert.equal(settlePyramidBattle(p,e,now),false);b.destroy();
}
function makeRun(p,month,day=1,id="daily",eligible=true){
 const startedAt=ts(month,day),r={id,startedAt,entryDay:gameDay(startedAt),rewardDraft:1,rewardEligible:eligible,floor:1,cleared:1,clearedAct:0};
 p.tower.pyramid={run:r};
 return r;
}
test("actual Pyramid room settlement counts first paid daily win once; practice free, no featured entry consumed; reload preserves board",()=>{
 const p=player(),now=ts(1,8);p.tickets=1;const r=begin(p,now);
 assert.ok(r.rewardEligible);assert.equal(p.tickets,0);assert.equal(seasonView(p,now).entryUsed,false);
 // Since approved parallel Frontier runs, preparing another facility is allowed.
 // The facility's actual start separately enforces owned-Pokémon reservations.
 const otherIds=p.party.map((mon,i)=>{const id="other-"+i;return {...mon,id};});
 p.party.push(...otherIds);
 const meta=prepareSeasonStart(p,"tower",{ranked:true,seasonId:"2027-01",ids:otherIds.map(m=>m.id)},now);
 assert.equal(meta.ranked,true);assert.equal(seasonView(p,now).entryUsed,false);
 const sameFacility=structuredClone(p);sameFacility.tower.run={id:"active-tower"};
 assert.throws(()=>prepareSeasonStart(sameFacility,"tower",{ranked:true,seasonId:"2027-01",ids:otherIds.map(m=>m.id)},now),/current streak/);
 battleWin(p,r,now);
 assert.equal(stateFor(p,"2027-01").boards.pyramid,1);assert.equal(stateFor(p,"2027-01").side,1);
 assert.equal(stateFor(p,"2027-01").boards.featured,undefined);
 assert.equal(p.tower.bp,0);assert.equal(seasonView(p,now).entryUsed,false);
 action(p,r,now,{action:"abandon"});
 const q=JSON.parse(JSON.stringify(p));assert.equal(pyramidDailyEntry(q,now).used,true);
 const practice=begin(q,now);assert.equal(practice.rewardEligible,false);
 battleWin(q,practice,now);
 assert.equal(stateFor(q,"2027-01").boards.pyramid,1);assert.equal(stateFor(q,"2027-01").side,1);
 action(q,practice,now,{action:"abandon"});assert.equal(q.tickets,0);
 q.tickets=1;const next=begin(q,now+86400000);assert.equal(next.rewardEligible,true);battleWin(q,next,now+86400000);
 assert.equal(stateFor(q,"2027-01").side,2);assert.equal(seasonView(q,now+86400000).entryUsed,false);
});
test("noncombat floors raise only board; duplicate and second eligible run id rejected; ordinary day rollover allowed; month boundary frozen",()=>{
 const p=player(),r=makeRun(p,1,29);
 assert.equal(recordPyramidSeasonProgress(p,r,{combat:false},ts(1,29)),true);
 assert.equal(stateFor(p,"2027-01").side,0);
 assert.equal(recordPyramidSeasonProgress(p,r,{combat:true},ts(1,29)),false);
 r.floor=r.cleared=2;assert.equal(recordPyramidSeasonProgress(p,r,{combat:true},ts(1,30)),true);
 assert.equal(stateFor(p,"2027-01").side,1);
 r.floor=r.cleared=3;const before=structuredClone(p.frontierSeasons);
 assert.equal(recordPyramidSeasonProgress(p,r,{combat:true},ts(2)),false);assert.deepEqual(p.frontierSeasons,before);
 const sameDay=makeRun(p,1,29,"fake-second");
 assert.equal(recordPyramidSeasonProgress(p,sameDay,{combat:true},ts(1,29)),false);
 const newMonth=makeRun(p,2,1,"next-month");
 assert.equal(recordPyramidSeasonProgress(p,newMonth,{combat:true},ts(2)),true);
 assert.equal(stateFor(p,"2027-02").boards.pyramid,1);assert.equal(stateFor(p,"2027-02").side,0);
});
test("January side reward combines with ordinary Frontier, pays once after cutoff with unchanged 300 BP matrix and 120 daily cap",()=>{
 const p=player(),r=makeRun(p,1,2),day=ts(1,2);
 for(let i=1;i<=3;i++){r.floor=r.cleared=i;recordPyramidSeasonProgress(p,r,{combat:true},day);}
 for(let i=1;i<=4;i++)recordSeasonWin(p,"castle",{season:{id:"2027-01",ranked:false,facts:{ids:[]}},format:"singles"},{won:true,wins:i},day);
 const s=stateFor(p,"2027-01");assert.equal(s.side,7);
 p.tower.daily={day:"2027-02-01",bp:120};
 assert.equal(SEASONS.every(s=>s.rewards.reduce((n,x)=>n+x.bp,0)===300),true);
 claimSeasonGoal(p,"2027-01",3,null,ts(2));assert.equal(p.tower.bp,50);assert.equal(p.tower.daily.bp,120);assert.equal(p.tickets,5);
 assert.throws(()=>claimSeasonGoal(p,"2027-01",3,null,ts(2)),/already/);
});
test("December acts contribute one distinct facility and cannot farm side progress; thematic months unaffected",()=>{
 const p=player(),r=makeRun(p,12,10),now=ts(12,10);
 r.floor=r.cleared=10;r.clearedAct=1;recordPyramidSeasonProgress(p,r,{combat:true,kind:"champion"},now);
 assert.equal(stateFor(p,"2027-12").side,1);
 r.floor=r.cleared=20;r.clearedAct=2;recordPyramidSeasonProgress(p,r,{combat:true,kind:"champion"},now);
 assert.equal(stateFor(p,"2027-12").side,1);
 for(const facility of ["tower","factory"])recordSeasonWin(p,facility,{season:{id:"2027-12",ranked:false,facts:{ids:[]}},format:"singles"},{won:true,wins:7,roundDone:true},now);
 assert.deepEqual(stateFor(p,"2027-12").rounds,["pyramid","tower","factory"]);assert.equal(stateFor(p,"2027-12").side,3);
 for(let month=2;month<=11;month++){const q=player(),r=makeRun(q,month);r.floor=r.cleared=10;r.clearedAct=1;recordPyramidSeasonProgress(q,r,{combat:true,kind:"champion"},ts(month));const row=stateFor(q,SEASONS[month-1].id);assert.equal(row.side,0);assert.equal(row.boards.pyramid,10);}
});
test("Pyramid score privacy, tie ranking, immutable ended snapshots and no crown/annual change",()=>{
 const players=[player("A"),player("B"),player("C")],now=ts(1,3);
 for(let i=0;i<players.length;i++){const p=players[i],r=makeRun(p,1,3);r.floor=r.cleared=i===2?3:10;recordPyramidSeasonProgress(p,r,{combat:true},now);}
 assert.deepEqual(rankRows(players,"2027-01","pyramid").map(x=>x.rank),[1,1,3]);
 assert.deepEqual(Object.keys(rankRows(players,"2027-01","pyramid")[0]).sort(),["avatar","name","rank","score"]);
 assert.deepEqual(seasonCrowns(players,"2027-01",ts(2)),[]);
 const db=new DatabaseSync(":memory:");db.exec("CREATE TABLE frontier_season_final(id TEXT PRIMARY KEY,data TEXT NOT NULL)");
 const first=seasonStandings(db,players,ts(2));assert.equal(first["2027-01"].boards.pyramid[0].score,10);
 stateFor(players[0],"2027-01").boards.pyramid=30;
 assert.deepEqual(seasonStandings(db,players,ts(2))["2027-01"],first["2027-01"]);
 assert.deepEqual(annualFromFinal(first,players),[]);db.close();
});
