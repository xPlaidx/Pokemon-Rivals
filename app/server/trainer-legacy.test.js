import assert from "node:assert/strict";
import { test } from "node:test";
import { snapshotLegacyTeam, recordLegacyClear, recordLegacyPokemon, readPokemonLegacy, readTrainerLegacy, pruneTrainerLegacy, addLegacyEvent } from "../shared/trainer-legacy.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { awardTrainerWin, trainerDef } from "../shared/trainers.js";

test("an actual champion reward snapshots the exact winning lineup, once",()=>{
  const {store}=setup(), p=JSON.parse(store.getItem(GUEST_KEY)).player;
  p.leagueRun={region:"kanto",active:true,step:4,startedAt:10};
  p.trainerBattles.rival.done=[];
  const original=p.party[1], lineup=snapshotLegacyTeam([original]);
  const entry={trainerId:"champion",party:trainerDef("champion").party,legacyLineup:lineup};
  awardTrainerWin(p,entry,[],()=>0,50);
  assert.equal(p.leagueRun.outcome,"won");
  original.nickname="Changed";
  original.level=1;
  awardTrainerWin(p,entry,[],()=>0,60);
  const {hall,events}=readTrainerLegacy(JSON.parse(JSON.stringify(p)));
  assert.equal(hall.filter(row=>row.region==="kanto").length,1);
  const kanto=hall.find(row=>row.region==="kanto");
  assert.deepEqual(kanto.team,snapshotLegacyTeam(lineup));
  assert.equal(kanto.date,50);
  assert.equal(events.find(row=>row.kind==="champion").hallId,kanto.id);
  assert.equal(readPokemonLegacy(p,original.id).ribbons.length,1);
  assert.equal(readPokemonLegacy(p,p.party[0].id).ribbons.length,0);
});
test("old clears never invent teams, even following a recorded rematch",()=>{
  const p={party:[{id:"a",species:"Dragonite",level:56}],currentRegion:"kanto",trainerBattles:{rival:{done:["champion"]}}};
  assert.deepEqual(readTrainerLegacy(p).hall,[{id:"past:kanto",region:"kanto",date:null,team:null}]);
  assert.deepEqual(readPokemonLegacy(p,"a"),{memories:[],ribbons:[]});
  recordLegacyClear(p,"kanto",p.party,50);
  assert.equal(readTrainerLegacy(p).hall.length,2);
  assert.equal(readTrainerLegacy(p).hall[1].team,null);
});
test("personal memories are persistent, scoped to owned Pokémon, and never guessed after a trade",()=>{
  const mon={id:"own",species:"Dratini"}, p={party:[mon],currentRegion:"johto"};
  recordLegacyPokemon(p,"catch",mon,{label:"dragons-den"},10);
  mon.species="Dragonite";
  recordLegacyPokemon(p,"evolution",mon,{previousSpecies:"Dratini"},20);
  recordLegacyClear(p,"johto",[mon],30);
  for(let i=0;i<700;i++) addLegacyEvent(p,"frontier",{label:"record-"+i},100+i);
  assert.deepEqual(readPokemonLegacy(p,"own").memories.map(e=>e.kind),["champion","evolution","catch"]);
  assert.equal(readTrainerLegacy(p).events.length,600);
  p.party=[];
  pruneTrainerLegacy(p);
  assert.deepEqual(readPokemonLegacy(p,mon.id),{memories:[],ribbons:[]});
  assert.deepEqual(readPokemonLegacy({party:[mon]},mon.id),{memories:[],ribbons:[]});
  assert.equal(readTrainerLegacy(p).hall[0].team[0].species,"Dragonite");
});
test("simulated or non-winning selections never create ledger records",()=>{
  const p={simulated:true,party:[{id:"a",species:"Dragonite",level:56}]};
  recordLegacyClear(p,"johto",p.party,10);
  recordLegacyPokemon(p,"catch",p.party[0],{},20);
  assert.equal(p.trainerLegacy,undefined);
});

test("Adventure Log recovers retained account milestones without claiming individual Pokémon or changing saves",()=>{
  const p={party:[{id:"a",species:"Pidgey",shiny:true}],badges:["boulder"],regionChampions:["johto","hoenn"],timeline:[
    {kind:"badge",at:10,badge:"boulder",name:"Boulder Badge",leader:"Brock"},
    {kind:"champion",at:20,region:"johto"},
    {kind:"shiny",at:30,species:"Pidgey",idle:true},
    {kind:"hatch",at:40,species:"Cleffa",shiny:true,tier:"rare"},
    {kind:"evolve",at:50,from:"Cleffa",to:"Clefairy"},
    {kind:"level",at:60,level:22},
    {kind:"trade",at:70,with:"another trainer",gave:"Cleffa",got:"Pikachu"},
  ],leagueRun:{outcome:"won",endedAt:99,region:"hoenn"}};
  const before=structuredClone(p);
  const {hall,events}=readTrainerLegacy(p);
  assert.deepEqual(hall,[
    {id:"past:johto",region:"johto",date:20,team:null},
    {id:"past:hoenn",region:"hoenn",date:null,team:null},
  ]);
  assert.deepEqual(events.map(({kind,date})=>[kind,date]),[
    ["trade",70],["level",60],["evolution",50],["hatch",40],["catch",30],["champion",20],["badge",10],["champion",null],
  ]);
  assert.equal(events.find(row=>row.kind==="badge").region,"kanto");
  assert.equal(events.find(row=>row.region==="johto").hallId,"past:johto");
  assert.ok(events.every(row=>!("monId" in row)));
  assert.ok(events.every(row=>!("with" in row)));
  assert.deepEqual(readPokemonLegacy(p,"a"),{memories:[],ribbons:[]});
  assert.deepEqual(p,before);
});

test("Adventure Log prefers the richer ledger and pairs only one old record per matching entry",()=>{
  const p={party:[{id:"a",species:"Pidgey",shiny:true},{id:"b",species:"Pidgey",shiny:true}],currentRegion:"kanto",timeline:[
    {kind:"shiny",at:100,species:"Pidgey"}, {kind:"shiny",at:100,species:"Pidgey"},
    {kind:"hatch",at:200,species:"Pidgey"},
    {kind:"badge",at:400,badge:"boulder"},
  ]};
  recordLegacyPokemon(p,"catch",p.party[0],{label:"route-1"},101);
  recordLegacyPokemon(p,"hatch",{...p.party[1],shiny:false},{},200);
  addLegacyEvent(p,"badge",{region:"kanto",label:"Boulder Badge"},400);
  const {events}=readTrainerLegacy(p);
  assert.equal(events.filter(row=>row.kind==="catch").length,2);
  assert.equal(events.filter(row=>row.kind==="hatch").length,1);
  assert.equal(events.filter(row=>row.kind==="badge").length,1);
  assert.equal(events.filter(row=>row.kind==="catch" && row.monId==="a").length,1);
  assert.equal(events.filter(row=>row.kind==="catch" && !row.monId).length,1);
});

test("merged Timeline retains every supported milestone without counterparty fields or malformed dates",()=>{
  const p={party:[{id:"a",species:"Abra",level:15}],currentRegion:"kanto",timeline:[
    {kind:"start",at:1},{kind:"dex",at:2,species:"Abra",number:63},
    {kind:"gift",at:3,species:"Abra",shiny:true,with:"private"},
    {kind:"trade",at:4,gave:"Abra",got:"Machoke",evolved:"Machamp",with:"private"},
    {kind:"pokerus",at:5,species:"Abra"},{kind:"level",at:6,level:12},
    {kind:"grand-champion",at:7},{kind:"champion",at:8,region:"kanto"},
    {kind:"start",at:Infinity},{kind:"start",at:9e15},null,
  ]};
  // Assign the test timeline after recording the clear to model the engine write order.
  const timeline=p.timeline; delete p.timeline;
  recordLegacyClear(p,"kanto",p.party,8);
  p.timeline=timeline;
  addLegacyEvent(p,"level",{label:"Reached Trainer Lv. 12"},6);
  const {events,hall}=readTrainerLegacy(p);
  assert.deepEqual(events.map(e=>e.kind),["champion","grand-champion","level","pokerus","trade","gift","dex","start"]);
  assert.equal(events[0].hallId,hall[0].id);
  assert.equal(events.find(e=>e.kind==="trade").species,"Machamp");
  assert.equal(events.find(e=>e.kind==="gift").shiny,true);
  assert.ok(events.every(e=>!("with" in e) && !("monId" in e)));
});
