import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {armBattleBreakdown} from "../shared/battle-breakdown.js";
import {catalog,speciesData} from "../shared/game-data.js";
import {movesFor,useBasePP} from "../shared/battle.js";
import {pyramidStarterTechniques,starterTechniqueProgress} from "../shared/pyramid-starter-techniques.js";
import {earliestPyramidSpecies,pyramidCollectionView,pyramidAccess,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const now=Date.UTC(2026,11,31,18);
const ready={bestFloor:3,damage:25,supportMoves:0};
const fixture=(collection={})=>({name:"TechniqueQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},run:null,pyramid:{collection}},tickets:4,items:{oranberry:4},money:15,party:[{id:"owned",species:"Charmander",level:50,moveIds:["fireblast"]}],builds:[]});
const team=["Charmander","Squirtle","Bulbasaur"],body={collectionSpecies:team,rewardDraft:1};
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
const row=(p,s)=>pyramidCollectionView(p).find(m=>m.species===s);

test("all three initial starters have comparable safe attacks; every family candidate is natural, base-only, modest and unique",()=>{
 for(const [species,id] of [["Charmander","ember"],["Squirtle","watergun"],["Bulbasaur","vinewhip"]]){
  const options=pyramidStarterTechniques(species,ready);
  assert.ok(options.some(m=>m.move===id&&m.unlocked&&m.power>=35));
  assert.ok(pyramidStarterTechniques(species,{}).every(m=>!m.unlocked));
 }
 for(const s of Object.values(catalog.pokemon).filter(m=>earliestPyramidSpecies(m.name)===m.name)){
  const init=movesFor(s.name,5),options=pyramidStarterTechniques(s.name,ready),learnset=s.naturalLevelUp||s.levelUp;
  assert.equal(options.length,new Set(options.map(m=>m.move)).size);
  for(const m of options){assert.ok(m.power<=60&&m.power>=15&&m.level>5&&m.level<=14);assert.ok(learnset.some(l=>l.move===m.move&&l.level===m.level));assert.ok(!init.includes(m.move));assert.ok(catalog.moves[m.move].accuracy>=85);assert.notEqual(catalog.moves[m.move].category,"Status");assert.ok(!/MULTI_HIT|DOUBLE_HIT|ROLLOUT|UPROAR/.test(catalog.moves[m.move].effect));}
 }
 assert.equal(pyramidStarterTechniques("Charmander",ready).some(m=>["dragonrage","flamethrower"].includes(m.move)),false);
 assert.equal(pyramidStarterTechniques("Magikarp",ready).length,0);
 assert.equal(starterTechniqueProgress({bestFloor:2,damage:1000}).unlocked,false);
 assert.equal(starterTechniqueProgress({bestFloor:3,damage:24,supportMoves:2}).unlocked,false);
 assert.equal(starterTechniqueProgress({bestFloor:3,supportMoves:3}).unlocked,true);
});

test("first climb has default legal attacks; an actual contributing battle at floor 3 unlocks one permanent technique; practice and old save work",()=>{
 const p=fixture({Charmander:{bestFloor:2,damage:24},Squirtle:{bestFloor:2,damage:0},Bulbasaur:{bestFloor:2,damage:0}}),owned=structuredClone(p.party);
 assert.throws(()=>startPyramid(p,{...body,starterChoices:{Charmander:{starterMove:"ember"}}},7,now),/unlocked starter technique/);
 assert.equal(p.tickets,4);const r=startPyramid(p,body,7,now);assert.equal(r.rewardEligible,true);assert.deepEqual(r.team[0].moves.map(m=>m.id),movesFor("Charmander",5));
 act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;r.floor=r.actFloor=3;
 const n=r.map.nodes.find(x=>x.floor===3&&x.kind==="trainer")||r.map.nodes.find(x=>x.floor===3);n.kind="trainer";r.nodes=[n];r.map.current=[n.id];
 const setup=pyramidBattleSetup(p,r,n.id,undefined,now),b=armBattleBreakdown(new Battle({formatid:"gen4customgame",seed:[1,2,3,4]}),{hpUnit:"hp",trackSuccessfulMoves:true});
 // Real successful Scratch damage to a harmless test foe, then deterministic
 // settlement of the floor. The test does not invent a damage receipt.
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:[{species:"Magikarp",level:5,moves:["splash"]}]});useBasePP(b);applyPyramidConditions(b,r);
 b.makeChoices("move 1","move 1");
 assert.ok(b.rivalsBreakdown.rows.find(m=>m.side==="p1").moves.some(m=>m.damage>0));
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");const e={battle:b};assert.ok(settlePyramidBattle(p,e,now));assert.equal(settlePyramidBattle(p,e,now),false);b.destroy();
 assert.equal(row(p,"Charmander").starterTechniqueProgress.unlocked,true);assert.equal(row(p,"Squirtle").starterTechniqueProgress.unlocked,false);assert.ok(r.reward.starterTechniqueUnlocks.some(m=>m.kind==="starterTechnique"&&m.species==="Charmander"));
 assert.throws(()=>act(p,r,"learnMemory",{targetId:r.team[0].id,move:"ember"}));
 act(p,r,"skipDraft");act(p,r,"extract");
 const saved=JSON.parse(JSON.stringify(p));assert.ok(row(saved,"Charmander").starterTechniques.find(m=>m.move==="ember").unlocked);
 for(const starterMove of ["dragonrage","flamethrower","watergun"])assert.throws(()=>startPyramid(saved,{...body,starterChoices:{Charmander:{starterMove}}},7,now),/unlocked starter technique/);
 const next=startPyramid(saved,{...body,starterChoices:{Charmander:{starterMove:"ember"}}},7,now);
 assert.equal(next.rewardEligible,false);assert.equal(next.team[0].level,5);assert.equal(next.team[0].moves.find(m=>m.id==="ember").pp,catalog.moves.ember.pp);assert.equal(next.team[0].moves.length,3);assert.deepEqual(saved.party,owned);
 assert.deepEqual(pyramidAccess(saved,now).lastStarterTeam.choices,{Charmander:{starterMove:"ember"}});
 act(saved,next,"abandon");
 const oldClient=startPyramid(saved,body,7,now);assert.deepEqual(oldClient.team[0].moves.map(m=>m.id),movesFor("Charmander",5));
});

test("full four-move species requires explicit replacement; separate remembered move remains unique and gated",()=>{
 const p=fixture({Onix:ready,Charmander:{...ready,memories:{ember:5,dragonrage:5}}});
 const names=["Onix","Charmander","Squirtle"],request={collectionSpecies:names,rewardDraft:1},rock=row(p,"Onix"),move=rock.starterTechniques[0].move;
 assert.equal(rock.startingMoves.length,4);
 for(const choices of [{Onix:{starterMove:move}},{Onix:{starterMove:move,starterReplace:"fakeout"}},{Charmander:{starterMove:"ember",starterReplace:"scratch"}},{Charmander:{starterMove:"ember",memoryMove:"ember"}}])assert.throws(()=>startPyramid(p,{...request,starterChoices:choices},7,now));
 const choices={Onix:{starterMove:move,starterReplace:rock.startingMoves[1]},Charmander:{starterMove:"ember",memoryMove:"dragonrage"}};
 const r=startPyramid(p,{...request,starterChoices:choices},7,now),onix=r.team[0],char=r.team[1];
 assert.equal(onix.moves.length,4);assert.equal(onix.moves[1].id,move);assert.equal(new Set(onix.moves.map(m=>m.id)).size,4);assert.equal(char.memoryMove,"dragonrage");assert.ok(!char.moves.some(m=>m.id==="dragonrage"));assert.equal(pyramidAccess(p,now).lastStarterTeam.choices.Onix.starterReplace,rock.startingMoves[1]);
 const copy=JSON.parse(JSON.stringify(p));assert.deepEqual(copy.tower.pyramid.run.team,r.team);assert.deepEqual(pyramidAccess(copy,now).lastStarterTeam.choices,choices);
});

test("authenticated starter technique is validated and available in the first actual battle, without main collection changes",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{},pyramid:{collection:i?{}:{Charmander:ready,Squirtle:ready,Bulbasaur:ready}}};p.tickets=4;}});
 const before=await f.ok("me",undefined,0),request={...body,starterChoices:{Charmander:{starterMove:"ember"},Squirtle:{starterMove:"watergun"},Bulbasaur:{starterMove:"vinewhip"}}};
 await f.ok("pyramid/start",request,1,400);
 const start=await f.ok("pyramid/start",request,0);let r=start.player.tower.pyramid.run;assert.ok(r.rewardEligible);assert.ok(r.team.every(m=>m.level===5&&m.moves.some(x=>x.id===request.starterChoices[m.species].starterMove)));
 const api=(r,x)=>f.ok("pyramid/action",{id:r.id,revision:r.revision,...x},0);
 r=(await api(r,{action:"boon",boonId:r.boonOffers[0].id})).player.tower.pyramid.run;
 const n=r.nodes.find(n=>["wild","trainer","elite"].includes(n.kind));assert.ok(n);
 const result=await api(r,{action:"choose",nodeId:n.id});const b=result.battle;assert.ok(b.request.active[0].moves.some(x=>x.id==="ember"&&!x.disabled));
 const index=b.request.active[0].moves.findIndex(m=>m.id==="ember")+1;
 const turn=await f.ok("move",{choice:"move "+index,pyramidRevision:b.tower.revision},0);assert.ok(turn.battle);
 assert.deepEqual(turn.player.items||before.items,before.items);
});
