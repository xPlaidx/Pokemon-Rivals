import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {catalog,speciesData} from "../shared/game-data.js";
import {useBasePP} from "../shared/battle.js";
import {pyramidEvolutionMoveChoices,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
const time=Date.UTC(2026,11,29,18);
const row=id=>({id,name:catalog.moves[id].name,maxpp:catalog.moves[id].pp,pp:Math.min(2,catalog.moves[id].pp)});
const fixture=()=>({name:"EvolutionQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},run:null,pyramid:{collection:{Eevee:{}}}},tickets:3,items:{oranberry:4},money:15,party:[{id:"owned",species:"Charmander",nickname:"Owned",level:50}],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},time);
function init(p,seed,team=["Charmander","Squirtle","Bulbasaur"]){
 const r=startPyramid(p,{collectionSpecies:team,rewardDraft:1},seed,time);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.boons=[];r.relics=[];return r;
}
function stage(r,kind,floor=6){r.floor=floor;r.actFloor=floor;r.nodes=[{id:`${floor}-1-lane-1`,kind,floor,room:1,column:1,nextIds:[]}];r.map.current=[r.nodes[0].id];}
function prepareMon(m,level,moves){m.level=level;if(moves){m.moves=moves.map(row);m.learned=[...moves];}}
function win(p,r){
 const setup=pyramidBattleSetup(p,r,r.nodes[0].id,undefined,time);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");assert.equal(settlePyramidBattle(p,{battle:b},time),true);b.destroy();
}
const valid=(m,o)=>o.moves.every(id=>catalog.moves[id]&&(speciesData(m.species).naturalLevelUp||speciesData(m.species).levelUp).some(x=>x.move===id&&x.level<=o.level)&&!m.moves.some(x=>x.id===id));
test("distinctive evolved legal options, no future-level, current moves, duplicate or fabricated learnset entries",()=>{
 const m={species:"Charizard",level:36,moves:[row("scratch"),row("growl"),row("ember"),row("smokescreen")]};
 const options=pyramidEvolutionMoveChoices("Charmeleon",m);
 assert.equal(options.length,3);assert.equal(new Set(options).size,3);assert.ok(options.includes("airslash"));assert.ok(options.includes("dragonclaw"));assert.ok(valid(m,{moves:options,level:36}));
 assert.ok(!options.includes("flamethrower"));
 const harden={species:"Metapod",level:7,moves:[row("tackle")]};assert.deepEqual(pyramidEvolutionMoveChoices("Caterpie",harden),["harden"]);
 assert.deepEqual(pyramidEvolutionMoveChoices("Caterpie",{...harden,moves:[row("harden")]}),[]);
});
test("battle threshold creates one independent offer per evolution, ordinary reward first, immutable reload and explicit replacement",()=>{
 let p=fixture(),r=init(p,11);stage(r,"trainer");r.team.forEach(m=>prepareMon(m,15,m.species==="Charmander"?["scratch","growl","ember","smokescreen"]:undefined));
 win(p,r);assert.equal(r.reward.evolutionMoveOffers.length,3);
 for(const offer of r.reward.evolutionMoveOffers){const m=r.team.find(x=>x.id===offer.targetId);assert.ok(valid(m,offer));assert.ok(offer.moves.length<=3);}
 const mon=r.team[0],o=r.reward.evolutionMoveOffers.find(o=>o.targetId===mon.id),move=o.moves[0];
 const before=structuredClone(mon.moves),draft=structuredClone(r.reward.draftOffers),bp=r.bankedBP+r.unbankedBP,coins=r.money;
 assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:mon.id,move}),/reward/);assert.deepEqual(r.reward.draftOffers,draft);
 p=structuredClone(p);r=p.tower.pyramid.run;assert.deepEqual(r.reward.evolutionMoveOffers[0],o);
 act(p,r,"skipDraft");
 const revision=r.revision;assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:r.team[1].id,move}),/no longer available/);
 assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:mon.id,move:"earthquake"}),/offered legal/);
 assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:mon.id,move}),/replace/);assert.equal(r.revision,revision);
 act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:mon.id,move,replace:before[1].id});
 const after=r.team[0];assert.equal(after.moves.length,4);assert.equal(after.moves[1].id,move);assert.deepEqual([after.moves[0],...after.moves.slice(2)],[before[0],...before.slice(2)]);assert.ok(after.acquiredMoves.includes(move));
 assert.equal(r.reward.draftSkipped,true);assert.equal(r.reward.evolutionMoveReceipts[0].move,move);assert.equal(r.bankedBP+r.unbankedBP,bp);assert.equal(r.money,coins);
 assert.throws(()=>pyramidAction(p,{id:r.id,revision,action:"learnEvolutionMove",offerId:o.id,targetId:mon.id,move,replace:before[1].id},time),/changed/);
 assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:mon.id,move,replace:before[1].id}),/no longer available/);
 for(const o of [...r.reward.evolutionMoveOffers])act(p,r,"skipEvolutionMove",{offerId:o.id,targetId:o.targetId});
 assert.equal(r.reward.evolutionMoveOffers.length,0);assert.deepEqual(p.party,fixture().party);
});
test("ordinary overlapping move is removed from the separate offer without altering reward validity or rerolling",()=>{
 const p=fixture(),r=init(p,9);stage(r,"trainer");prepareMon(r.team[0],15,["scratch","growl"]);win(p,r);
 const o=r.reward.evolutionMoveOffers[0],target=r.team[0],move=o.moves[0];
 // Deterministic fixture emulates the normal draft rolling this exact legal move.
 r.reward.draftOffers=[{id:"overlap",kind:"move",targetId:target.id,move,label:catalog.moves[move].name,description:"Legal move",rarity:"common"}];
 act(p,r,"draft",{offerId:"overlap",targetId:target.id});
 assert.equal(r.reward.draftClaimed.move,move);assert.ok(target.moves.some(m=>m.id===move));assert.ok(!r.reward.evolutionMoveOffers?.find(x=>x.id===o.id)?.moves.includes(move));
});
test("bonus XP evolution follows the claimed Training reward; manual shard branches offer a separate move",()=>{
 const p=fixture(),r=init(p,15,["Charmander","Squirtle","Eevee"]);stage(r,"wild");
 r.relics=[{id:"relic-studyLens"}];r.supplies.ball=0;prepareMon(r.team[0],11,["scratch","growl"]);prepareMon(r.team[2],15,["tackle","tailwhip"]);r.supplies.evolutionToken=2;
 win(p,r);const grow=r.reward.draftOffers.find(o=>o.kind==="growth");
 assert.ok(grow);assert.equal(r.team[0].species,"Charmander");
 act(p,r,"draft",{offerId:grow.id,targetId:r.team[0].id});
 assert.equal(r.team[0].species,"Charmeleon");assert.equal(r.reward.draftClaimed.kind,"growth");const auto=r.reward.evolutionMoveOffers.find(o=>o.targetId===r.team[0].id);assert.ok(auto);
 act(p,r,"learnEvolutionMove",{offerId:auto.id,targetId:auto.targetId,move:auto.moves[0]});assert.equal(r.team[0].moves.length,3);
 const branch=r.reward.evolutions.find(o=>o.id===r.team[2].id);assert.ok(branch.targets.includes("Vaporeon"));const before=r.supplies.evolutionToken;
 act(p,r,"evolve",{targetId:branch.id,species:"Vaporeon"});assert.equal(r.supplies.evolutionToken,before-1);
 const manual=r.reward.evolutionMoveOffers.find(o=>o.targetId===branch.id);assert.ok(manual);assert.equal(manual.to,"Vaporeon");assert.ok(valid(r.team[2],manual));
 act(p,r,"skipEvolutionMove",{offerId:manual.id,targetId:manual.targetId});assert.equal(r.reward.draftClaimed.id,grow.id);
});
test("capture first: keep retains pending evolution offer, swap discards removed member's offer before drafting",()=>{
 let found=false;
 for(let seed=1;seed<=250&&!found;seed++){
  const p=fixture(),r=init(p,seed);stage(r,"wild");prepareMon(r.team[0],15,["scratch","growl"]);r.supplies.ball=9;win(p,r);
  const o=r.reward.evolutionMoveOffers[0];assert.ok(o);
  assert.throws(()=>act(p,r,"learnEvolutionMove",{offerId:o.id,targetId:o.targetId,move:o.moves[0]}),/defeated wild/);
  while(r.reward.catch)act(p,r,"catch");
  if(!r.reward.recruit||r.team.some(m=>m.id!==o.targetId&&m.species===r.reward.recruit.species))continue;
  const copy=structuredClone(p),keep=copy.tower.pyramid.run;act(copy,keep,"skipCatch");
  assert.ok(keep.reward.evolutionMoveOffers.some(x=>x.targetId===o.targetId));assert.equal(keep.reward.draftOffers.length,3);
  act(p,r,"recruit",{targetId:o.targetId});assert.ok(!r.reward.evolutionMoveOffers.some(x=>x.targetId===o.targetId));assert.equal(r.reward.draftOffers.length,3);
  found=true;
 }
 assert.ok(found);
});
test("old receipts without the new optional field and old client descend can continue",()=>{
 const p=fixture(),r=init(p,3);stage(r,"trainer");prepareMon(r.team[0],15);win(p,r);assert.ok(r.reward.evolutionMoveOffers.length);act(p,r,"skipDraft");
 // An older app does not display the move choice; proceeding still works.
 act(p,r,"descend");assert.equal(r.floor,7);assert.equal(r.reward,null);
 const q=fixture(),legacy=init(q,4);stage(legacy,"trainer");win(q,legacy);delete legacy.reward.evolutionMoveOffers;act(q,legacy,"skipDraft");act(q,legacy,"descend");assert.equal(legacy.floor,7);
});
