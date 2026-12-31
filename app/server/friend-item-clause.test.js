import test from "node:test";
import assert from "node:assert/strict";
import { createGuestClient, SIMULATED_KEY } from "../src/guest.js";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { assertFriendItems } from "../shared/friend-item-clause.js";

test("item clause normalizes engine/display names, exempts empty slots, and permits a feasible preview pool",()=>{
  assert.doesNotThrow(()=>assertFriendItems([null,"",undefined,"Liechi Berry","Leftovers"]));
  assert.throws(()=>assertFriendItems(["liechiberry","Liechi Berry"]),/Liechi Berry/);
  assert.doesNotThrow(()=>assertFriendItems(["liechiberry","liechiberry",null,null,null,null],4));
  assert.throws(()=>assertFriendItems(Array(6).fill("liechiberry"),3),/allow 3/);
  assert.throws(()=>assertFriendItems(["liechiberry","liechiberry",null,null,null,null],6),/allow 6/);
});
const ids = (names,i,n=6) => Array.from({length:n},(_,j)=>names[i]+"-"+j);
const caps={teamPreview:true,fullTeamRooms:true};
for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3],["singles6",2,6],["doubles6",2,6]])test(`${format}: validates locked chosen lineup and allows each player the same individual item`,{timeout:60000},async t=>{
  const {call,ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:p=>{p.party[0].heldItem="liechiberry";p.party[1].heldItem="liechiberry";}});
  const room=await ok("battle-rooms",{format,...caps},0,201);
  const path="battle-rooms/"+room.id;
  const full=size===6;
  if(full){
    const rejected=await call(path+"/preview",{roster:ids(names,0)},0);
    assert.equal(rejected.status,400);assert.match(rejected.data.error,/Liechi Berry/);
  }
  const allSame=Object.fromEntries(ids(names,0).map(id=>[id,{item:"liechiberry"}]));
  const impossible=await call(path+"/preview",{roster:ids(names,0),builds:allSame},0);
  assert.equal(impossible.status,400);
  const profiles=[];
  for(let i=0;i<count;i++){
    if(i)await ok(path+"/join",{seat:i,...caps},i);
    const override = full ? {[names[i]+"-1"]:{item:null}} : {};
    await ok(path+"/preview",{roster:ids(names,i),builds:override},i);
    profiles.push(await ok("me",undefined,i));
  }
  const browse=await ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0);
  const revision=browse[0].revision;
  if(!full){
    const bad=await call(path+"/ready",{team:ids(names,0,size),source:"collection",revision},0);
    assert.equal(bad.status,400);assert.match(bad.data.error,/Liechi Berry/);
    assert.equal((await ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0))[0].seats[0].ready,false);
    // Ready with a legal but different choice, ignoring a later change to the stored held item.
  }
  for(let i=0;i<count;i++){
    const team=full?ids(names,i):[names[i]+"-0",...ids(names,i).slice(2,size+1)];
    const r=await ok(path+"/ready",{team,source:"collection",revision},i);
    if(i===count-1){assert.ok(r.room.battle);assert.equal(r.room.battle.party.length,size);}
  }
  await ok("rooms/"+room.id+"/cancel",{},0);
  const p=await ok("me",undefined,0);
  assert.equal(p.party.find(m=>m.id===names[0]+"-1").heldItem,"liechiberry","battle-only item override never edits Pokémon");
});

test("legacy challenge/open/accept, Triples and Quads reject actual built duplicates and stale changes; no item and overrides work",{timeout:60000},async t=>{
  const {call,ok,names,dataDir}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:p=>{p.party[0].heldItem="liechiberry";p.party[1].heldItem="liechiberry";p.party[2].heldItem=null;}});
  const first=ids(names,0,3);
  const build=(await ok("builds/save",{pokemonId:first[1],name:"No item",moves:["tackle"],item:null},0)).builds[0];
  const legal={[first[1]]:build.id};
  for(const [route,params] of [["friends/challenge",{name:names[1],style:"singles"}],["rooms",{style:"singles"}],["ffa",{opponents:[names[1],"ai"]}],["quads",{opponents:["ai",names[1],"ai"]}]]){
    const rejected=await call(route,{mode:"owned",source:"collection",team:first,...params},0);
    assert.equal(rejected.status,400);assert.match(rejected.data.error,/Liechi Berry/);
    const room=await ok(route,{mode:"owned",source:"collection",team:first,builds:legal,...params},0);
    await ok("rooms/join",{code:room.id},1);
    const bad=await call("rooms/"+room.id+"/accept",{team:ids(names,1,3),source:"collection"},1);
    assert.equal(bad.status,400);assert.match(bad.data.error,/Liechi Berry/);
    const started=await ok("rooms/"+room.id+"/accept",{team:ids(names,1,3),source:"collection",builds:{[names[1]+"-1"]:{item:null}}},1);
    if(route==="rooms")await ok("rooms/"+room.id+"/accept",{},0);
    else assert.ok(started.battle);
    await ok("rooms/"+room.id+"/cancel",{},0);
  }
  const room=await ok("friends/challenge",{name:names[1],style:"singles",mode:"owned",source:"collection",team:first,builds:legal},0);
  const db=new DatabaseSync(join(dataDir,"game.sqlite"));
  const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(names[0]).data);
  p.builds.find(b=>b.id===build.id).item="liechiberry";
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),names[0]);db.close();
  await ok("rooms/join",{code:room.id},1);
  const stale=await call("rooms/"+room.id+"/accept",{team:ids(names,1,3),source:"collection",builds:{[names[1]+"-1"]:{item:null}}},1);
  assert.equal(stale.status,409);assert.match(stale.data.error,/needs to choose their team again.*Liechi Berry/);
  assert.equal((await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle,null);
  await ok("rooms/"+room.id+"/accept",{team:first,source:"collection",builds:{[first[1]]:{buildId:build.id,item:null}}},0);
  assert.ok((await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle);
});

for(const [path,body,size] of [["simulated/friend",{rival:"test"},3],["simulated/friend",{rival:"test",style:"doubles"},4],["simulated/ffa",{},3],["simulated/quads",{},3]])test(`local ${path} ${size}: rejects duplicate held items without creating a battle`,()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const client=createGuestClient(store,{simulated:true});client.start();
 const raw=JSON.parse(store.getItem(SIMULATED_KEY));
 raw.player.starterPending=false;raw.player.rivalPending=false;
 raw.player.party=["Pikachu","Abra","Bulbasaur","Pidgey"].map((species,i)=>({...raw.player.party[0],species,id:"mon-"+i,level:50,moveIds:["tackle"],heldItem:i<2?"liechiberry":null}));
 raw.player.teamIds=raw.player.party.map(m=>m.id);raw.player.items.liechiberry=2;
 store.setItem(SIMULATED_KEY,JSON.stringify(raw));
 assert.throws(()=>client.api(path,body),/Liechi Berry/);
 assert.equal(JSON.parse(store.getItem(SIMULATED_KEY)).battle,null);
 const choice={...body,team:raw.player.teamIds.slice(0,size),builds:{"mon-1":{item:null}}};
 assert.ok(client.api(path,choice).battle);
 assert.equal(JSON.parse(store.getItem(SIMULATED_KEY)).player.party[1].heldItem,"liechiberry");
});

for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]])test(`${format}: resolve only original locked lineup item conflicts, privately and without changing frozen build`,{timeout:60000},async t=>{
  const {call,ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:p=>{
    p.party[0].heldItem="liechiberry";p.party[1].heldItem="liechiberry";
    p.party[1].learnedMoveIds=["tackle","growl"];p.items.leftovers=1;
  }});
  const build=(await ok("builds/save",{pokemonId:names[0]+"-1",name:"Frozen",moves:["tackle"],item:"liechiberry"},0)).builds.at(-1);
  const room=await ok("battle-rooms",{format,...caps},0,201),path="battle-rooms/"+room.id;
  for(let i=0;i<count;i++){
    if(i)await ok(path+"/join",{seat:i,...caps},i);
    await ok(path+"/preview",{roster:ids(names,i),builds:i===0?{[names[i]+"-1"]:build.id}:{}},i);
  }
  const roomView=async i=>(await ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,i))[0];
  const initial=await roomView(0),revision=initial.revision;
  const team=ids(names,0,size),body={team,source:"collection",revision};
  const reject=async extra=>assert.equal((await call(path+"/ready",{...body,...extra},0)).status,400);
  await reject({itemOverrides:{[team[1]]:"notowneditem"}});
  await reject({itemOverrides:{[team[1]]:"potion"}});
  await reject({itemOverrides:{[team[2]]:null}});
  await reject({itemOverrides:{[names[0]+"-5"]:null}});
  await reject({itemOverrides:{[team[1]]:{item:"leftovers",moves:["growl"]}}});
  await reject({itemOverrides:{[team[1]]:"liechiberry"}});
  await reject({builds:{[team[1]]:{buildId:build.id,item:"leftovers"}}});
  await reject({});
  // The source preset can be edited without changing the frozen battle copy.
  await ok("builds/save",{id:build.id,pokemonId:team[1],name:"Changed elsewhere",moves:["growl"],item:null},0);
  await ok(path+"/ready",{...body,itemOverrides:{[team[1]]:"leftovers"}},0);
  const mine=await roomView(0),other=await roomView(1);
  assert.deepEqual(mine.myLockedBuilds[team[1]],initial.myLockedBuilds[team[1]]);
  assert.equal(mine.myChoices[team[1]].item,"leftovers");
  assert.deepEqual(other.seats[0].roster,initial.seats[0].roster);
  assert.ok(!JSON.stringify(other.seats[0]).includes("leftovers"));
  assert.ok(!JSON.stringify(other.seats[0]).includes("Frozen"));
  // Unready and retry confirms the private chosen item is preserved and
  // can be switched to No item without altering the source or public roster.
  await ok(path+"/ready",{ready:false,revision},0);
  assert.equal((await roomView(0)).myChoices[team[1]].item,"leftovers");
  const value=format==="singles"?"leftovers":null;
  await ok(path+"/ready",{...body,itemOverrides:{[team[1]]:value}},0);
  for(let i=1;i<count;i++)await ok(path+"/ready",{team:ids(names,i,size),source:"collection",revision,itemOverrides:{[names[i]+"-1"]:null}},i);
  const battle=(await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;
  const mon=battle.request.side.pokemon.find(m=>m.ident.includes("Squirtle"));
  assert.deepEqual(mon.moves,["tackle"]);
  assert.equal(mon.item,value||"");
  const p=await ok("me",undefined,0);
  assert.equal(p.party.find(m=>m.id===team[1]).heldItem,"liechiberry");
  assert.equal(p.items.leftovers,1);
  assert.equal(p.builds.find(b=>b.id===build.id).item,null);
  assert.deepEqual(p.builds.find(b=>b.id===build.id).moves,["growl"]);
  await ok("rooms/"+room.id+"/cancel",{},0);
});
