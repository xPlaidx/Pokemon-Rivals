import test from "node:test";
import assert from "node:assert/strict";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {forcedSeed} from "./test-support/slaking-forced-fixture.js";
import {checkFriendTeam,friendPool,FRIEND_TEAM_SIZE} from "../shared/friend-battle.js";

const capability={teamPreview:true,fullTeamRooms:true,rivalries:true};
const query="battle-rooms?teamPreview=1&rivalries=1&fullTeamRooms=1";
const roster=(names,i)=>Array.from({length:6},(_,j)=>names[i]+"-"+j);

test("six-on-six formats require six genuinely available Pokémon",()=>{
 const p={party:Array.from({length:7},(_,i)=>({id:String(i),species:"Pikachu"})),teamIds:["0","1","2","3","4","5"],idleExpedition:{away:["1"]}};
 assert.deepEqual(FRIEND_TEAM_SIZE.singles6,{min:6,max:6});
 assert.deepEqual(FRIEND_TEAM_SIZE.doubles6,{min:6,max:6});
 for(const format of ["singles6","doubles6"]){
  assert.throws(()=>checkFriendTeam(p,["0","1","2","3","4","5"],format,"collection"),/away on an idle expedition/);
  assert.throws(()=>checkFriendTeam(p,["0","2","3","4","5"],format,"collection"),/exactly 6/);
  assert.throws(()=>checkFriendTeam(p,["0","2","3","4","5","6","6"],format,"collection"),/exactly 6/);
  assert.deepEqual(checkFriendTeam(p,["0","2","3","4","5","6"],format,"collection"),["0","2","3","4","5","6"]);
 }
});
for(const format of ["singles6","doubles6"])test(`real ${format} room reveals roster, locks all six, battles and retains format in rematch`,{timeout:60000},async t=>{
 const {ok,call,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:(p,i)=>{if(i===2){p.party=p.party.slice(0,5);p.teamIds=p.party.map(m=>m.id);} if(i===0)p.party[5].shiny=true;}});
 assert.equal((await ok("health")).fullTeamRooms,1);
 assert.equal((await call("battle-rooms",{format,teamPreview:true},0)).status,400);
 assert.equal((await call("battle-rooms",{format,...capability},2)).status,400);
 const room=await ok("battle-rooms",{format,...capability,bestOf:3},0,201);
 const path="battle-rooms/"+room.id;
 assert.deepEqual(await ok("battle-rooms?teamPreview=1&rivalries=1",undefined,1),[]);
 assert.equal((await call(path+"/join",{seat:1,teamPreview:true,rivalries:true},1)).status,404);
 assert.equal((await call(path+"/join",{seat:1,...capability},2)).status,400);
 assert.equal((await call(path+"/preview",{roster:roster(names,0).slice(0,5)},0)).status,400);
 await ok(path+"/preview",{roster:roster(names,0)},0);
 assert.equal((await ok(query,undefined,1))[0].seats[0].roster,undefined);
 await ok(path+"/join",{seat:1,...capability},1);
 const opened=await ok(path+"/preview",{roster:roster(names,1)},1);
 assert.equal(opened.lobby.phase,"lineup");assert.equal(opened.lobby.seats[0].roster.length,6);
 assert.equal(opened.lobby.seats[0].roster[5].shiny,true);
 assert.ok(opened.lobby.seats[0].roster.every(m=>Object.keys(m).every(k=>["species","form","shiny"].includes(k))));
 const revision=opened.lobby.revision;
 assert.equal((await call(path+"/ready",{team:roster(names,0).slice(0,5),source:"collection",revision},0)).status,400);
 assert.equal((await call(path+"/ready",{team:[...roster(names,0).slice(0,5),names[0]+"-6"],source:"collection",revision},0)).status,400);
 assert.equal((await call(path+"/ready",{team:roster(names,0),source:"collection",revision,builds:{[names[0]+"-0"]:{item:"liechiberry"}}},0)).status,400);
 const order0=[5,4,3,2,1,0].map(i=>names[0]+"-"+i),order1=roster(names,1);
 await ok(path+"/ready",{team:order0,source:"collection",revision},0);
 const started=(await ok(path+"/ready",{team:order1,source:"collection",revision},1)).room;
 assert.equal(started.lobbyFormat,format);
 const view=async i=>(await ok("rooms",undefined,i)).find(r=>r.id===room.id);
 const a=(await view(0)).battle,b=(await view(1)).battle;
 assert.equal(a.format,format==="doubles6"?"doubles":"singles");
 assert.equal(a.selfBalls.length,6);assert.equal(a.opponentBalls.length,6);
 assert.deepEqual(a.party.map(m=>m.id),order0);assert.deepEqual(b.party.map(m=>m.id),order1);
 assert.equal(a.request.active.length,format==="doubles6"?2:1);
 assert.equal(a.party.filter(m=>m.active).length,format==="doubles6"?2:1);
 assert.equal(a.self.level,50);
 // Both trainers can choose a reserve in the sixth slot. For doubles, the other active Pokémon attacks.
 await ok("rooms/"+room.id+"/move",{choice:format==="doubles6"?"switch 6, move 1 1":"switch 6"},0);
 await ok("rooms/"+room.id+"/move",{choice:format==="doubles6"?"move 1 1, move 1 1":"move 1"},1);
 const switched=(await view(0)).battle;assert.ok(switched.party.find(m=>m.id===order0[5]).active);
 await ok("rooms/"+room.id+"/leave",{},1);
 const stats=await ok("friend-battle-stats",undefined,0);assert.equal(stats.games[0].format,format);
 await ok("rooms/"+room.id+"/rematch",{accept:true},0);
 const rematch=await ok("rooms/"+room.id+"/rematch",{accept:true},1);
 const next=(await ok(query,undefined,0)).find(x=>x.id===rematch.rematch.nextRoomId);
 assert.equal(next.format,format);assert.equal(next.phase,"lineup");assert.equal(next.myRoster.length,6);
 await ok("battle-rooms/"+next.id+"/close",{},0);
});
test("6v6 doubles handles simultaneous fainted leads and reserves beyond slots 3 and 4",{timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:forcedSeed});
 const r=await ok("battle-rooms",{format:"doubles6",...capability},0,201),path="battle-rooms/"+r.id;
 await ok(path+"/preview",{roster:roster(names,0)},0);
 await ok(path+"/join",{seat:1,...capability},1);
 const ready=await ok(path+"/preview",{roster:roster(names,1)},1);
 for(let i=0;i<2;i++)await ok(path+"/ready",{team:roster(names,i),source:"collection",revision:ready.lobby.revision},i);
 const view=async i=>(await ok("rooms",undefined,i)).find(rm=>rm.id===r.id).battle;
 await ok("rooms/"+r.id+"/move",{choice:"move 1, move 1"},0);
 await ok("rooms/"+r.id+"/move",{choice:"move 1, move 1"},1);
 assert.deepEqual((await view(0)).request.forceSwitch,[true,true]);
 await ok("rooms/"+r.id+"/move",{choice:"switch 5, switch 6"},0);
 const out=await view(0);assert.deepEqual(out.selfActive.map(m=>m.species),["Pikachu","Shuckle"]);
 assert.ok(out.request.active);assert.equal(out.party.length,6);
 await ok("rooms/"+r.id+"/cancel",{},0);
});
