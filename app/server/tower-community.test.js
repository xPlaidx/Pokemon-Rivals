import {applyBuild} from "../shared/builds.js";
import {namedBuildKey,namedTeamKey,towerRoundKey} from "./tower-seen.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Battle, Dex } from "@pkmn/sim";
import { snapshot } from "../shared/battle.js";
import { towerNext, rng, towerOpponent, BRAIN_BATTLES } from "../shared/battle-tower.js";
import { chooseTowerCommunityBattle, towerCommunityOpponent, readTowerCommunityPlayers, forgetTowerCommunityOpponent, VISITING_RATE, COMMUNITY_RATE } from "./tower-community.js";
import { battleChoice } from "./test-support/hoenn-journey.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const species=["Dragonite","Gyarados","Gengar","Snorlax","Scizor","Metagross"];
const nicknames=["Skywing","Red Tide","Specter","Big Nap","Scissors","Meteor"];
const moves=["dragonclaw","waterfall","shadowball","bodyslam","bulletpunch","meteormash"];
const items=["leftovers","lifeorb","choicespecs","sitrusberry","choiceband","lumberry"];
const stats=Object.fromEntries(["hp","atk","def","spa","spd","spe"].map(k=>[k,31]));
function donor(name="VisitingRival"){
 const party=species.map((s,i)=>({id:`${name}-private-mon-${i}`,species:s,nickname:nicknames[i],gender:s==="Metagross"?"N":"M",ability:Dex.mod("gen4").species.get(s).abilities[0],abilitySlot:0,level:100,moveIds:[moves[i]],learnedMoveIds:[moves[i]],ivs:stats,evs:{hp:252,atk:252,spd:4},nature:"Adamant",heldItem:null,friendship:123+i,ppUps:{[moves[i]]:2},shiny:i===1}));
 const builds=party.map((m,i)=>({id:`private-build-${i}`,pokemonId:m.id,name:"PRIVATE BUILD",item:items[i],moves:[moves[i]]}));
 return {name,avatar:"may",party,builds,buildTeams:[{id:"private-team",name:"PRIVATE TEAM",slots:party.map((m,i)=>({pokemonId:m.id,buildId:builds[i].id}))}]};
}
function known(p,size=3,name="Viewer",order=null) {
 const selected=order??Array.from({length:size},(_,i)=>i);
 return {name,friends:[p.name],towerSeenPrivate:[{version:2,friend:p.name,builds:selected.map(i=>namedBuildKey(p.builds[i])).filter(Boolean),teams:[namedTeamKey(p.buildTeams[0])].filter(Boolean)}]};
}
const normal=(run,battle=1)=>({battle,...towerOpponent(run,battle)});
const seeded=(lo,hi,battle=1)=>{for(let seed=0;seed<10000;seed++){const x=rng((seed^Math.imul(battle,0x4589a1b3)^0x1e35a7bd)>>>0)(100);if(x>=lo&&x<hi)return seed;}throw Error("no seed")};
test("previously faced saved full teams and anonymous builds use legal format slots, preserve full builds and avoid exposing source IDs",()=>{
 const source=donor(), original=JSON.stringify(source);
 for(const format of ["singles","doubles"]){
  const run={id:"a",seed:3,format,wins:0};
  const base=normal(run),viewer=known(source,format==="doubles"?4:3);
  const visitor=chooseTowerCommunityBattle(run,1,viewer,base,[source,donor("Viewer")],[],0);
  assert.equal(visitor.trainer.name,"VisitingRival (AI)");assert.equal(visitor.trainer.avatar,"may");
  assert.deepEqual(visitor.team.map(m=>m.species),species.slice(0,format==="doubles"?4:3));
  for(const m of visitor.team){assert.equal(m.level,50);assert.deepEqual(m.ivs,stats);assert.deepEqual(m.evs,{hp:252,atk:252,def:0,spa:0,spd:4,spe:0});assert.equal(m.happiness,123+species.indexOf(m.species));assert.equal(m.rivalsPpUps[m.moves[0]],2);assert.equal(m.name,nicknames[species.indexOf(m.species)]);assert.equal(m.rivalsId,undefined);}
  assert.equal(chooseTowerCommunityBattle(run,1,viewer,base,[source],visitor.keys,0),null,"avoid repeating visitor");
  assert.equal(chooseTowerCommunityBattle(run,1,{name:source.name,friends:[source.name],towerSeenPrivate:viewer.towerSeenPrivate},base,[source],[],0),null,"no self opponent");
  const mix=chooseTowerCommunityBattle(run,1,viewer,base,[source],[],12);
  assert.equal(mix.type,"community");assert.deepEqual(mix.trainer,base.trainer);
  assert.equal(mix.team.filter((m,i)=>JSON.stringify(m)!==JSON.stringify(base.team[i])).length,1);
  assert.equal(JSON.stringify(source),original,"donor unchanged");
  assert.ok(!JSON.stringify(visitor.team).includes("PRIVATE"));assert.ok(!JSON.stringify(mix.team).includes("private-build"));
  const b=new Battle({formatid:format==="doubles"?"gen4doublescustomgame":"gen4customgame"});
  try{b.setPlayer("p1",{name:"Viewer",team:base.team});b.setPlayer("p2",{name:visitor.trainer.name,team:visitor.team});assert.equal(b.p2.pokemon.length,visitor.team.length);
    const snap=snapshot(b,"p1");
    assert.equal(snap.opponent.name,"Skywing");
    assert.equal(snap.opponent.species,"Dragonite");
    if(format==="doubles"){
      assert.equal(snap.opponentActive[1].name,"Red Tide");
      assert.equal(snap.opponentActive[1].species,"Gyarados");
      assert.equal(snap.opponentActive[1].shiny,true);
    }
    assert.equal(b.p2.pokemon[1].set.item,"Life Orb");
    assert.deepEqual(b.p2.pokemon[1].set.moves,["waterfall"]);}finally{b.destroy();}
 }
});
test("uses unlocked build training, preserves late-round legal active spreads and rejects unusable teams",()=>{
 const p=donor(),mon=p.party[0];mon.ability="Inner Focus";mon.trainedNatures=["Adamant","Jolly"];mon.trainedEvs={hp:252,atk:252,spe:252,spd:4};
 p.builds[0].training={ability:"Inner Focus",nature:"Jolly",evs:{hp:0,atk:252,def:0,spa:0,spd:4,spe:252}};
 const run={id:"late",seed:3,format:"doubles",wins:70};
 const viewer=known(p,4,"Viewer",[0,1,3,5]);
 const choice=chooseTowerCommunityBattle(run,71,viewer,normal(run,71),[p],[],0);
 assert.ok(choice);assert.equal(choice.team[0].nature,"Jolly");
 assert.deepEqual(choice.team[0].evs,{hp:0,atk:252,def:0,spa:0,spd:4,spe:252});
 assert.equal(choice.team[0].ivs.hp,31);
 assert.equal(choice.team[0].ability,"Inner Focus");assert.equal(choice.team[0].item,"Leftovers");
 const short=structuredClone(p);short.buildTeams[0].slots=short.buildTeams[0].slots.slice(0,3);
 assert.ok(chooseTowerCommunityBattle(run,71,viewer,normal(run,71),[short],[],0),"assemble unlocked builds when saved team is too short");
 const blank=structuredClone(p);blank.builds.forEach(b=>b.moves=[]);
 assert.equal(chooseTowerCommunityBattle(run,71,viewer,normal(run,71),[blank],[],0),null);
});
test("legal friend presets remain exact across all eligible early, middle and late Tower difficulties",()=>{
 const p=donor(),mon=p.party[0];
 Object.assign(mon,{ivs:{...stats,atk:0,spe:0},nature:"Adamant",trainedNatures:["Adamant","Quiet"],trainedEvs:{hp:252,spa:252,spd:6},ppUps:{dragonclaw:3,fireblast:2,protect:1},friendship:88,moveIds:["dragonclaw","fireblast","protect"]});
 p.builds[0].moves=["fireblast","protect","dragonclaw"];
 p.builds[0].training={ability:"Inner Focus",nature:"Quiet",evs:{hp:252,atk:0,def:0,spa:252,spd:6,spe:0}};
 for(const format of ["singles","doubles"])for(const battle of [1,15,34,36,69,71,100]){
  const run={id:"every-tier",seed:3,format,wins:battle-1};
  const viewer=known(p,format==="doubles"?4:3);
  const visitor=chooseTowerCommunityBattle(run,battle,viewer,normal(run,battle),[p],[],0);
  const actual=visitor.team.find(m=>m.name==="Skywing");
  assert.deepEqual(actual,{name:"Skywing",species:"Dragonite",level:50,gender:"M",ability:"Inner Focus",nature:"Quiet",ivs:mon.ivs,evs:p.builds[0].training.evs,moves:p.builds[0].moves,item:"Leftovers",happiness:88,rivalsPpUps:mon.ppUps,shiny:false});
  const copy=structuredClone(p);copy.builds=[copy.builds[0]];
  const base=normal(run,battle);base.team=base.team.map(m=>({...m,item:""}));
  const mixed=chooseTowerCommunityBattle(run,battle,viewer,base,[copy],[],VISITING_RATE);
  assert.deepEqual(mixed.team.find(m=>m.name==="Skywing"),actual);
 }
});
test("invalid friend preset is skipped rather than silently repaired",()=>{
 const p=donor(), run={id:"invalid",seed:3,format:"singles",wins:0};
 const viewer=known(p);
 for(const modify of [
  b=>{b.moves=["dragonclaw","doesnotexist"];},
  b=>{b.moves=["dragonclaw","dragonclaw"];},
  b=>{b.item="doesnotexist";},
  b=>{b.training={ability:"Inner Focus",nature:"Jolly",evs:{hp:252,atk:252,def:0,spa:0,spd:4,spe:0}};},
 ]){
  const bad=structuredClone(p);bad.builds=[bad.builds[0]];modify(bad.builds[0]);
  assert.equal(chooseTowerCommunityBattle(run,1,viewer,normal(run),[bad],[],VISITING_RATE),null);
 }
});
test("ranked seasons cannot select or resume a friend opponent; ordinary tracked runs remain eligible",()=>{
 const p=donor(), run={id:"ranked-test",seed:seeded(0,VISITING_RATE),format:"singles",wins:0,season:{ranked:false}};
 const viewer=known(p),base=normal(run);
 const selected=towerCommunityOpponent(viewer,run,base,()=>[p]);
 assert.equal(selected.trainer.visiting,true);
 const old=structuredClone(viewer.towerCommunityPrivate);
 const ranked={...run,season:{ranked:true}};
 assert.equal(chooseTowerCommunityBattle(ranked,1,viewer,base,[p],[],0),null);
 assert.equal(chooseTowerCommunityBattle(ranked,1,viewer,base,[p],[],VISITING_RATE),null);
 assert.deepEqual(towerCommunityOpponent(viewer,ranked,base,()=>{throw Error("ranked must not read sources")}),base);
 assert.deepEqual(viewer.towerCommunityPrivate,old);
 delete viewer.towerCommunityPrivate.opponent.copyVersion;
 assert.deepEqual(towerCommunityOpponent(viewer,run,base,()=>{throw Error("legacy must not reroll")}),base);
 assert.deepEqual(viewer.towerCommunityPrivate.recent,old.recent);
});
test("exact seeded percentages, boss immunity, restart-stable snapshots and malformed pool fallback",()=>{
 const source=donor();let visitor=0,mix=0,ordinary=0;
 for(let seed=0;seed<10000;seed++){
   const n=rng((seed^Math.imul(1,0x4589a1b3)^0x1e35a7bd)>>>0)(100);
   if(n<VISITING_RATE)visitor++;else if(n<VISITING_RATE+COMMUNITY_RATE)mix++;else ordinary++;
 }
 assert.equal(VISITING_RATE,5);assert.equal(COMMUNITY_RATE,10);assert.ok(visitor>400&&visitor<600);assert.ok(mix>900&&mix<1100);assert.ok(ordinary>8350&&ordinary<8650);
 const run={id:"visiting-run",seed:seeded(0,VISITING_RATE),wins:0};const p=known(source);
 let reads=0;const next=towerNext(run), snapshot=towerCommunityOpponent(p,run,next,()=>{reads++;return [source]});
 assert.equal(snapshot.trainer.visiting,true);
 const restored=JSON.parse(JSON.stringify(p));
 assert.deepEqual(towerCommunityOpponent(restored,run,next,()=>{throw Error("should not reread")}),snapshot);
 assert.equal(reads,1);
 assert.equal(forgetTowerCommunityOpponent(restored,source.name),true);assert.equal(restored.towerCommunityPrivate.opponent.trainer.name,"Visiting Trainer (AI)");assert.deepEqual(restored.towerCommunityPrivate.opponent.team,snapshot.team.map(m=>({...m,name:m.species})));assert.equal(restored.towerCommunityPrivate.opponent.nicknameOwner,undefined);assert.ok(!restored.towerCommunityPrivate.recent.includes(source.name));
 for(const battle of [35,70]){assert.equal(chooseTowerCommunityBattle(run,battle,p,normal(run,battle),[source],[],0),null);assert.ok(BRAIN_BATTLES[battle]);}
 const plain={id:"normal",seed:seeded(VISITING_RATE+COMMUNITY_RATE,100),wins:0};const once=towerNext(plain);
 assert.deepEqual(towerCommunityOpponent({name:"Viewer"},plain,once,()=>{throw Error("must not load")}),once);
 assert.deepEqual(towerCommunityOpponent({name:"Viewer"},run,next,()=>{throw Error("bad DB")}),next);
});
test("database projection excludes authentication, messages, other unrelated fields and requester",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE users(name TEXT PRIMARY KEY, salt TEXT, hash TEXT, data TEXT)");
 for(const name of ["Viewer","Donor"])db.prepare("INSERT INTO users VALUES (?,?,?,?)").run(name,"SECRET SALT","SECRET HASH",JSON.stringify({...donor(name),email:"private@example.test",messages:["PRIVATE MESSAGE"],items:{hidden:42}}));
 const result=readTowerCommunityPlayers(db,known(donor("Donor")));
 assert.equal(result.length,1);assert.equal(result[0].name,"Donor");assert.equal(result[0].party[1].nickname,"Red Tide");assert.ok(result[0].party[1].shiny);assert.deepEqual(Object.keys(result[0]).sort(),["avatar","buildTeams","builds","name","party"]);
 const output=JSON.stringify(result);for(const secret of ["SECRET SALT","SECRET HASH","private@example.test","PRIVATE MESSAGE","hidden"])assert.ok(!output.includes(secret));
 }finally{db.close();}
});
test("signed-in Tower returns AI trainer and avatar without private pool data, and donor account unchanged", {timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  p.trainerBattles={rival:{done:["champion"]}};
  p.tickets=20;
  const src=donor(p.name);
  Object.assign(p,{avatar:src.avatar,party:src.party.map((m,n)=>({...m,id:`${p.name}-${n}`,growthVersion:1,region:"kanto",xp:0})),builds:src.builds.map((b,n)=>({...b,pokemonId:`${p.name}-${n}`})),buildTeams:[{slots:src.builds.map((b,n)=>({pokemonId:`${p.name}-${n}`,buildId:b.id})),id:"private-team",name:"PRIVATE TEAM"}]});
  p.teamIds=p.party.map(m=>m.id);
  if(i<3){
   const name=i===0?"LobbyRival":i===1?"LobbyPartner":"LobbyFourth",src=donor(name);
   src.party=src.party.map((m,n)=>({...m,id:name+"-"+n,growthVersion:1,region:"kanto",xp:0}));
   src.builds=src.builds.map((b,n)=>({...b,pokemonId:name+"-"+n}));
   src.buildTeams=[{name:"PRIVATE TEAM",slots:src.builds.map(b=>({pokemonId:b.pokemonId,buildId:b.id}))}];
   p.towerSeenPrivate=known(src,i===0?4:3,p.name).towerSeenPrivate;
  }
  if(i<3)p.tower={bp:0,best:0,symbols:{},run:{id:`fixture-${i}`,seed:seeded(i===1?VISITING_RATE:0,i===1?VISITING_RATE+COMMUNITY_RATE:VISITING_RATE),wins:0,startedAt:Date.now(),phase:"ready",team:p.party.slice(0,4).slice(0,i===0?4:3).map(m=>({id:m.id})),...(i===0?{format:"doubles"}:{}),...(i===2?{season:{ranked:true,id:"2027-01"}}:{})}};
 }});
 const comparable=p=>({builds:p.builds,buildTeams:p.buildTeams,tower:p.tower,party:p.party.map(({condition,...m})=>m)});
 const before=await Promise.all(names.map((_,i)=>i?ok("me",undefined,i):null));
 const visitor=await ok("tower/next",{},0);assert.equal(visitor.battle.format,"doubles");assert.equal(visitor.battle.trainer.visiting,true);assert.equal(visitor.battle.opponentAvatar,"may");assert.match(visitor.battle.trainer.name,/ \(AI\)$/);assert.notEqual(visitor.battle.trainer.name,`${names[0]} (AI)`);
 for(const data of [visitor,await ok("me",undefined,0)]){assert.ok(!Object.hasOwn(data.player||data,"towerCommunityPrivate"));assert.ok(!Object.hasOwn(data.player||data,"towerSeenPrivate"));}
 assert.equal(visitor.battle.opponentActive[0].name,"Skywing");
 assert.equal(visitor.battle.opponentActive[1].name,"Red Tide");
 assert.equal(visitor.battle.opponentActive[1].shiny,true);
 assert.equal(visitor.battle.opponentActive[1].species,"Gyarados");
 assert.ok(!JSON.stringify(visitor).includes("nicknameOwner"));
 assert.ok(!JSON.stringify(visitor).includes("nicknameSlots"));
 const moved=await ok("move",{choice:battleChoice(visitor.battle)},0);assert.ok(moved.battle);
 const visitorIndex=names.findIndex(name=>visitor.battle.trainer.name===`${name} (AI)`);
 assert.ok(visitorIndex>0);assert.deepEqual(comparable(await ok("me",undefined,visitorIndex)),comparable(before[visitorIndex]),"actual donor unchanged");
 const mixed=await ok("tower/next",{},1);assert.notEqual(mixed.battle.trainer.visiting,true);
 for(let i=2;i<names.length;i++)assert.deepEqual(comparable(await ok("me",undefined,i)),comparable(before[i]),"other donor unchanged");
 const ranked=await ok("tower/next",{},2);
 assert.notEqual(ranked.battle.trainer.visiting,true);
 const rankedBase=normal({seed:seeded(0,VISITING_RATE),wins:0},1);
 assert.equal(ranked.battle.trainer.name,rankedBase.trainer.name);
 assert.equal(ranked.battle.opponent.species,rankedBase.team[0].species);
 await ok("tower/leave",{},0);await ok("tower/leave",{},1);await ok("tower/leave",{},2);
});

test("mixed opponent copies a shiny nickname and restores species name if the source account is deleted",()=>{
 const p=donor(),run={id:"mixed",seed:seeded(VISITING_RATE,VISITING_RATE+COMMUNITY_RATE),wins:0,format:"singles"},base=normal(run);
 const viewer=known(p);
 p.builds=[p.builds[1]];
 const result=towerCommunityOpponent(viewer,run,base,()=>[p]);
 const index=result.team.findIndex(mon=>mon.name==="Red Tide");
 assert.ok(index>=0);
 assert.equal(result.team[index].species,"Gyarados");
 assert.equal(result.team[index].shiny,true);
 assert.equal(result.team[index].item,"Life Orb");
 assert.deepEqual(result.team[index].moves,["waterfall"]);
 assert.deepEqual(result.trainer,base.trainer);
 assert.equal(forgetTowerCommunityOpponent(viewer,p.name),true);
 assert.equal(viewer.towerCommunityPrivate.opponent.team[index].name,"Gyarados");
 assert.deepEqual(viewer.towerCommunityPrivate.opponent.team.map(m=>({...m,name:m.species})),result.team.map(m=>({...m,name:m.species})));
});

test("malformed names fall back to species, while valid Unicode nicknames and shiny variants survive",()=>{
 const p=donor(),run={id:"safe",seed:3,wins:0,format:"doubles"};
 p.party[0].nickname="Bad|message";
 p.party[1].nickname="A\u202EB";
 p.party[2].nickname="Éclipse";
 p.party[3].nickname="TooLongNickname";
 const visitor=chooseTowerCommunityBattle(run,1,known(p,4),normal(run),[p],[],0);
 assert.deepEqual(visitor.team.map(m=>m.name),["Dragonite","Gyarados","Éclipse","Snorlax"]);
 assert.equal(visitor.team[1].shiny,true);
});

test("alternate form, gender and shiny appearance reach the same battle snapshot as the nickname",()=>{
 const p=donor(),run={id:"forms",seed:3,wins:0,format:"doubles"};
 Object.assign(p.party[0],{species:"Gastrodon",form:1,ability:"Sticky Hold",gender:"F",shiny:true,nickname:"Seafoam",moveIds:["surf"],learnedMoveIds:["surf"]});
 p.builds[0].moves=["surf"];
 const visitor=chooseTowerCommunityBattle(run,1,known(p,4),normal(run,1),[p],[],0);
 assert.ok(visitor);
 assert.deepEqual({name:visitor.team[0].name,species:visitor.team[0].species,gender:visitor.team[0].gender,shiny:visitor.team[0].shiny},{name:"Seafoam",species:"Gastrodon-East",gender:"F",shiny:true});
 const b=new Battle({formatid:"gen4doublescustomgame"});
 try{
  b.setPlayer("p1",{name:"Viewer",team:normal(run,1).team});
  b.setPlayer("p2",{name:visitor.trainer.name,team:visitor.team});
  const m=snapshot(b,"p1").opponentActive[0];
  assert.deepEqual({name:m.name,species:m.species,form:m.form,gender:m.gender,shiny:m.shiny},{name:"Seafoam",species:"Gastrodon",form:1,gender:"F",shiny:true});
 }finally{b.destroy();}
});

test("large community pool scans each collection once and projects only referenced Pokémon",{timeout:15000},()=>{
 const db=new DatabaseSync(":memory:");
 try{
  db.exec("CREATE TABLE users(name TEXT PRIMARY KEY, data TEXT)");
  const stmt=db.prepare("INSERT INTO users VALUES (?,?)");
  for(let i=0;i<5;i++){
   const original=donor("Trainer"+i);
   const party=Array.from({length:2000},(_,n)=>({...structuredClone(original.party[n%6]),id:"mon-"+n,extraPrivateField:"not projected"}));
   const builds=party.slice(0,100).map((m,n)=>({...original.builds[n%6],id:"b"+n,pokemonId:m.id}));
   // Include an unbuilt team-only Pokémon. Its appearance must be available,
   // without projecting the remaining 1,899 unrelated collection entries.
   const buildTeams=[{slots:[{pokemonId:"mon-1999"}]}];
   stmt.run(original.name,JSON.stringify({...original,party,builds,buildTeams}));
  }
  const start=performance.now();
  const result=readTowerCommunityPlayers(db,{name:"Trainer0",friends:[1,2,3,4].map(i=>"Trainer"+i),towerSeenPrivate:[1,2,3,4].map(i=>({version:2,friend:"Trainer"+i,builds:["a".repeat(64)],teams:[]}))});
  assert.equal(result.length,4);
  for(const donor of result){
   assert.equal(donor.party.length,101);
   assert.ok(donor.party.some(m=>m.id==="mon-1999"));
   assert.ok(!donor.party.some(m=>m.id==="mon-1000"));
  }
  assert.ok(!JSON.stringify(result).includes("extraPrivateField"));
  // Broad enough for slower CI systems, but catches a multi-second/event-loop
  // blocking re-scan of thousands of complete JSON saves.
  assert.ok(performance.now()-start<5000,"community pool projection was unexpectedly slow");
 }finally{db.close();}
});

test("unplayed named presets are locked, edits keep same name eligible, and repeats exhaust the pool",()=>{
 const p=donor(),run={id:"r",seed:3,format:"singles",wins:0},ordinary=normal(run);
 const none={name:"Viewer",friends:[p.name],friendRecords:{[p.name]:{wins:25,losses:0}}};
 for(const roll of [0,12])assert.equal(chooseTowerCommunityBattle(run,1,none,ordinary,[p],[],roll),null);
 const viewer=known(p,3);
 const visitor=chooseTowerCommunityBattle(run,1,viewer,ordinary,[p],[],0);
 assert.deepEqual(visitor.team.map(m=>m.name),["Skywing","Red Tide","Specter"]);
 const edited=structuredClone(p);edited.builds[0].moves=["earthquake"];
 const changed=chooseTowerCommunityBattle(run,1,viewer,ordinary,[edited],[],0);
 assert.deepEqual(changed.team[0].moves,["earthquake"]);
 const renamed=structuredClone(edited);renamed.builds[0].name="Unseen new name";renamed.builds=renamed.builds.slice(0,1);
 assert.equal(chooseTowerCommunityBattle(run,1,viewer,ordinary,[renamed],[],12),null);
 assert.equal(chooseTowerCommunityBattle(run,1,viewer,ordinary,[p],visitor.keys,0),null);
 assert.equal(chooseTowerCommunityBattle(run,1,viewer,ordinary,[p],visitor.keys,12),null);
 const noLongerFriends={...viewer,friends:[]};
 assert.equal(chooseTowerCommunityBattle(run,1,noLongerFriends,ordinary,[p],[],0),null);
 const unlockedOnly=structuredClone(viewer);unlockedOnly.towerSeenPrivate[0].teams=[];
 const assembled=chooseTowerCommunityBattle(run,1,unlockedOnly,ordinary,[p],[],0);
 assert.deepEqual(new Set(assembled.team.map(m=>m.name)),new Set(["Skywing","Red Tide","Specter"]));
});
test("real completed friend room unlocks the exact selected lineup, not preview or unplayed friends", {timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  p.trainerBattles={rival:{done:["champion"]}};p.tickets=20;
  const src=donor(p.name);
  const party=src.party.map((m,n)=>({...m,id:p.name+"-"+n,growthVersion:1,region:"kanto",xp:0}));
  const builds=src.builds.map((b,n)=>({...b,pokemonId:party[n].id}));
  Object.assign(p,{party,builds,buildTeams:[{id:"team",name:"Team",slots:builds.map(b=>({pokemonId:b.pokemonId,buildId:b.id}))}],teamIds:party.map(m=>m.id)});
  if(i===0||i===2) p.tower={bp:0,best:0,symbols:{},run:{id:"pending"+i,seed:seeded(0,VISITING_RATE),wins:0,startedAt:Date.now(),phase:"ready",team:party.slice(0,3).map(m=>({id:m.id}))}};
 }});
 const picked=[2,0,1];
 const roster=i=>Array.from({length:6},(_,j)=>names[i]+"-"+j);
 const chosen=i=>picked.map(j=>names[i]+"-"+j);
 const room=await ok("battle-rooms",{format:"singles",teamPreview:true},0,201),path="battle-rooms/"+room.id;
 await ok(path+"/join",{seat:1,teamPreview:true},1);
 for(const i of [0,1])await ok(path+"/preview",{roster:roster(i),builds:Object.fromEntries(roster(i).map((id,j)=>[id,"private-build-"+j]))},i);
 const state=(await ok("battle-rooms?teamPreview=1",undefined,0))[0];
 for(const i of [0,1])await ok(path+"/ready",{team:chosen(i),source:"collection",revision:state.revision,builds:Object.fromEntries(chosen(i).map((id,j)=>[id,"private-build-"+picked[j]]))},i);
 let progressed=false;
 for(let step=0;step<12&&!progressed;step++){
  for(const i of [0,1]){
    const battle=(await ok("rooms",undefined,i)).find(x=>x.id===room.id).battle;
    if(battle.turn>1){progressed=true;break;}
    if(!battle.request || battle.request.wait || battle.ended)continue;
    await ok("rooms/"+room.id+"/move",{choice:battleChoice(battle)},i);
  }
 }
 assert.ok(progressed,"play at least one full turn before ending the match");
 await ok("rooms/"+room.id+"/leave",{},1);
 const seen=await ok("tower/next",{},0);
 assert.equal(seen.battle.trainer.name,names[1]+" (AI)");
 assert.equal(seen.battle.opponent.name,"Skywing");
 assert.ok(!JSON.stringify(seen).includes("towerSeenPrivate"));
 const notSeen=await ok("tower/next",{},2);
 assert.ok(!notSeen.battle.trainer.visiting);
 await ok("tower/leave",{},0);await ok("tower/leave",{},2);
});

test("round ledger prevents repeated named builds even after edits and resets exactly at battle eight",()=>{
 const p=donor(),viewer=known(p,1);viewer.towerSeenPrivate[0].teams=[];
 p.builds=p.builds.slice(0,1);
 const roll=(seed,battle)=>rng((seed^Math.imul(battle,0x4589a1b3)^0x1e35a7bd)>>>0)(100);
 let seed=0;for(;seed<50000;seed++){const r={seed,format:"singles"};if([1,2,8].every(b=>roll(seed,b)>=VISITING_RATE&&roll(seed,b)<VISITING_RATE+COMMUNITY_RATE)&&[1,8].every(b=>chooseTowerCommunityBattle(r,b,viewer,normal(r,b),[p],[],roll(seed,b))))break;}
 assert.ok(seed<50000);
 const run={id:"round",seed,format:"singles"};
 const first=towerCommunityOpponent(viewer,run,normal(run,1),()=>[p]);
 assert.ok(viewer.towerCommunityPrivate.opponent);
 const storedKey=viewer.towerCommunityPrivate.recent[0];
 assert.equal(storedKey,towerRoundKey(p.name,namedBuildKey(p.builds[0])));
 // Reopening same floor uses existing snapshot rather than consuming another.
 assert.deepEqual(towerCommunityOpponent(viewer,run,normal(run,1),()=>{throw Error("should not reroll")}),first);
 p.builds[0].moves=["earthquake"];
 const second=towerCommunityOpponent(viewer,run,normal(run,2),()=>[p]);
 assert.deepEqual(second,normal(run,2));
 assert.equal(viewer.towerCommunityPrivate.recent.length,1);
 const restored=JSON.parse(JSON.stringify(viewer));
 const later=towerCommunityOpponent(restored,run,normal(run,8),()=>[p]);
 assert.ok(restored.towerCommunityPrivate.opponent,"new round allows same named build again");
 assert.ok(later.team.some(m=>m.name==="Skywing"&&m.moves.includes("earthquake")));
 assert.equal(restored.towerCommunityPrivate.round,1);
});
test("a full named team and assembled visitor may not repeat one of their builds within the current round",()=>{
 const p=donor(),viewer=known(p,6);
 const run={id:"r",seed:3,format:"singles"};
 const first=chooseTowerCommunityBattle(run,1,viewer,normal(run,1),[p],[],0);
 assert.equal(first.type,"visitor");assert.equal(first.keys.length,4);
 const second=chooseTowerCommunityBattle(run,2,viewer,normal(run,2),[p],first.keys,0);
 assert.equal(second.type,"visitor");assert.equal(second.keys.length,3);
 assert.ok(second.team.every(m=>!first.team.some(old=>old.name===m.name)));
 assert.ok(second.keys.every(k=>!first.keys.includes(k)));
 const used=[...first.keys,...second.keys];
 assert.equal(chooseTowerCommunityBattle(run,3,viewer,normal(run,3),[p],used,0),null);
 assert.equal(chooseTowerCommunityBattle(run,3,viewer,normal(run,3),[p],used,12),null);
});
