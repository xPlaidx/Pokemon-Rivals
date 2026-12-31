import test from "node:test";
import assert from "node:assert/strict";
import {catalog,speciesData} from "../shared/game-data.js";
import {movesFor} from "../shared/battle.js";
import {pyramidStartingMoveLibrary,validStartingLoadout} from "../shared/pyramid-starting-loadout.js";
import {earliestPyramidSpecies,pyramidCollectionView,pyramidAccess,startPyramid,pyramidAction,savePyramidStartingLoadout} from "../shared/battle-pyramid.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const now=Date.UTC(2026,11,31,18);
const full={bestFloor:30,runs:30,damage:3000,supportMoves:150};
const early={bestFloor:3,damage:25};
const body={collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,startingLoadoutVersion:1};
const fixture=(collection={})=>({name:"LoadoutQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},run:null,pyramid:{collection:JSON.parse(JSON.stringify(collection))}},tickets:4,items:{oranberry:4},money:15,party:[{id:"owned",species:"Charmander",level:50,moveIds:["fireblast"]}],builds:[]});
const row=(p,s)=>pyramidCollectionView(p).find(m=>m.species===s);
const save=(p,species,moves,revision=row(p,species).startingLoadoutRevision)=>savePyramidStartingLoadout(p,{species,moves,revision});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
test("entire base-form natural learnset of each family is exposed exactly once and obtainable with maxed mastery; no late-level dead ends",()=>{
 let families=0,moves=0,highLevels=0;
 for(const s of Object.values(catalog.pokemon).filter(s=>earliestPyramidSpecies(s.name)===s.name)){
  const expected=[...new Set((s.naturalLevelUp||s.levelUp).map(x=>x.move).filter(m=>catalog.moves[m]))].sort();
  const lib=pyramidStartingMoveLibrary(s.name,{...full,rank:10});
  assert.deepEqual(lib.map(m=>m.move).sort(),expected,s.name);assert.ok(lib.every(m=>m.unlocked),s.name);
  assert.ok(movesFor(s.name,5).every(id=>pyramidStartingMoveLibrary(s.name).some(m=>m.move===id&&m.unlocked)),s.name);
  highLevels+=lib.filter(m=>m.level>65).length;families++;moves+=lib.length;
 }
 assert.ok(highLevels>0);console.log("Base families / unique natural moves / over-Lv65",families,moves,highLevels);
 const char=pyramidStartingMoveLibrary("Charmander",{...early,rank:0});
 assert.ok(char.find(m=>m.move==="ember").unlocked);assert.ok(!char.find(m=>m.move==="dragonrage").unlocked);assert.equal(char.find(m=>m.move==="dragonrage").tier,6);assert.ok(!char.some(m=>m.move==="earthquake"||m.move==="airslash"));
 const squirtle=pyramidStartingMoveLibrary("Squirtle",{...early,rank:0});assert.ok(squirtle.find(m=>m.move==="watergun").unlocked);
 const bulba=pyramidStartingMoveLibrary("Bulbasaur",{...early,rank:0});assert.ok(bulba.find(m=>m.move==="vinewhip").unlocked);
 const memory=pyramidStartingMoveLibrary("Charmander",{memories:{ember:5,dragonrage:5}});
 assert.ok(memory.find(m=>m.move==="ember").unlocked);assert.ok(!memory.find(m=>m.move==="dragonrage").unlocked);
 assert.ok(!pyramidStartingMoveLibrary("Charmander",{...full,rank:9}).find(m=>m.move==="dragonrage").unlocked);
});
test("family save validates all IDs and stale revision before writes, only base natural unlocked moves, no tickets or unrelated state changed",()=>{
 const p=fixture({Charmander:early,Geodude:early}),before=structuredClone(p);
 for(const req of [{species:"Charizard",moves:["scratch"],revision:0},{species:"Mewtwo",moves:["confusion"],revision:0},{species:"Charmander",moves:["scratch","scratch"],revision:0},{species:"Charmander",moves:[],revision:0},{species:"Charmander",moves:["scratch","growl","ember","dragonrage","slash"],revision:0},{species:"Charmander",moves:["earthquake"],revision:0},{species:"Charmander",moves:["airslash"],revision:0},{species:"Charmander",moves:["dragonrage"],revision:0},{species:"Charmander",moves:["ember"],revision:1}]){assert.throws(()=>savePyramidStartingLoadout(p,req));assert.deepEqual(p,before);}
 save(p,"Charmander",["ember","scratch"]);assert.deepEqual(row(p,"Charmander").startingLoadout,["ember","scratch"]);assert.equal(row(p,"Charmander").startingLoadoutRevision,1);
 assert.throws(()=>save(p,"Charmander",["scratch"],0),/changed/);assert.deepEqual(row(p,"Charmander").startingLoadout,["ember","scratch"]);
 save(p,"Geodude",["rockthrow","tackle"]);assert.deepEqual(row(p,"Geodude").startingLoadout,["rockthrow","tackle"]);
 assert.equal(p.tickets,before.tickets);assert.equal(p.money,before.money);assert.deepEqual(p.items,before.items);assert.deepEqual(p.party,before.party);
 const copy=JSON.parse(JSON.stringify(p));assert.deepEqual(row(copy,"Charmander").startingLoadout,["ember","scratch"]);assert.deepEqual(row(copy,"Geodude").startingLoadout,["rockthrow","tackle"]);assert.equal(pyramidAccess(copy,now).startingLoadoutVersion,1);
});
test("new and old clients start exactly the saved order at level 5, never touch active team when changing subsequent loadout, reject forged choices without ticket cost",()=>{
 const p=fixture({Charmander:{...full,memories:{dragonrage:5,ember:5}},Squirtle:early,Bulbasaur:early});
 save(p,"Charmander",["flamethrower","scratch","dragonrage","ember"]);save(p,"Squirtle",["watergun"]);save(p,"Bulbasaur",["vinewhip","growl"]);
 const tickets=p.tickets;
 assert.throws(()=>startPyramid(p,{...body,starterChoices:{Charmander:{starterMove:"earthquake"}}},7,now));assert.equal(p.tickets,tickets);
 assert.throws(()=>startPyramid(p,{...body,starterChoices:{Charmander:{startingLoadout:["earthquake"]}}},7,now));assert.equal(p.tickets,tickets);
 const r=startPyramid(p,{...body,starterChoices:{Charmander:{memoryMove:"dragonrage"}}},7,now);
 for(const m of r.team){assert.equal(m.level,5);assert.deepEqual(m.moves.map(x=>x.id),row(p,m.species).startingLoadout);assert.equal(m.moves.every(x=>x.pp===catalog.moves[x.id].pp),true);}
 assert.equal(r.team[0].memoryMove,undefined);
 const snapshot=structuredClone(r);save(p,"Charmander",["growl","ember"]);assert.deepEqual(r,snapshot);
 act(p,r,"abandon");const old={...body};delete old.startingLoadoutVersion;
 const next=startPyramid(p,old,7,now);assert.deepEqual(next.team[0].moves.map(x=>x.id),["growl","ember"]);assert.equal(next.rewardEligible,false);
});
test("legacy single technique migrates per family even when the new team excludes it, while unmodified old client fallback retains old defaults",()=>{
 const p=fixture({Charmander:early,Geodude:early});const old={...body};delete old.startingLoadoutVersion;
 const r=startPyramid(p,{...old,starterChoices:{Charmander:{starterMove:"ember"}}},7,now);assert.equal(r.team[0].starterMove,"ember");act(p,r,"abandon");
 const copy=structuredClone(p),compat=startPyramid(copy,old,7,now);assert.deepEqual(compat.team[0].moves.map(m=>m.id),movesFor("Charmander",5));assert.equal(row(p,"Charmander").legacyStartingLoadout.includes("ember"),true);
 const next=startPyramid(p,{...body,collectionSpecies:["Squirtle","Bulbasaur","Geodude"]},7,now);assert.deepEqual(row(p,"Charmander").startingLoadout,["scratch","growl","ember"]);act(p,next,"abandon");const third=startPyramid(p,body,7,now);assert.deepEqual(third.team[0].moves.map(m=>m.id),["scratch","growl","ember"]);
});
test("authenticated independent save and reload, exact starting order in actual first battle, account isolation",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{},pyramid:{collection:i?{}:{Charmander:full,Squirtle:early,Geodude:early}}};p.tickets=4;}});
 const before=await f.ok("me",undefined,0),other=await f.ok("me",undefined,1),chosen=["ember","flamethrower","growl","scratch"];
 for(const moves of [[],["ember","ember"],["earthquake"]])await f.ok("pyramid/loadout",{species:"Charmander",moves,revision:0},0,400);
 await f.ok("pyramid/loadout",{species:"Charmander",moves:chosen,revision:0},1,400);
 const saved=await f.ok("pyramid/loadout",{species:"Charmander",moves:chosen,revision:0},0);assert.deepEqual(saved.player.tower.pyramid.collection.find(m=>m.species==="Charmander").startingLoadout,chosen);assert.equal(saved.player.tickets,before.tickets);
 await f.ok("pyramid/loadout",{species:"Geodude",moves:["rockthrow"],revision:0},0);
 const restored=await f.ok("me",undefined,0);assert.deepEqual(restored.tower.pyramid.collection.find(m=>m.species==="Geodude").startingLoadout,["rockthrow"]);assert.equal((await f.ok("me",undefined,1)).tickets,other.tickets);
 const opened=await f.ok("pyramid/start",body,0),r=opened.player.tower.pyramid.run;assert.deepEqual(r.team[0].moves.map(m=>m.id),chosen);
 const afterSave=await f.ok("pyramid/loadout",{species:"Charmander",moves:["scratch"],revision:1},0);assert.deepEqual(afterSave.player.tower.pyramid.run,r);
 const api=(r,x)=>f.ok("pyramid/action",{id:r.id,revision:r.revision,...x},0);
 const route=(await api(r,{action:"boon",boonId:r.boonOffers[0].id})).player.tower.pyramid.run;
 const result=await api(route,{action:"choose",nodeId:route.nodes.find(n=>["wild","trainer","elite"].includes(n.kind)).id});
 assert.deepEqual(result.battle.request.active[0].moves.map(m=>m.id),chosen);assert.equal(result.battle.self.level,5);
});
