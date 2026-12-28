import test from "node:test";
import assert from "node:assert/strict";
import { battleIntroPresentation as choose } from "../src/battle-intro-presentation.js";

const p={name:"Player",badges:[],encounter:null};
const self={name:"Player",avatar:"red"};
const trainer=(id, extra={})=>({kind:"trainer",turn:1,trainer:{id},...extra});
test("routes only the intended battles to the new presentations",()=>{
  assert.equal(choose({kind:"wild",turn:1,opponent:{shiny:true}},false,{player:p}),null);
  assert.equal(choose(trainer("rival-1",{turn:2}),false,{player:p}),null);
  assert.equal(choose(trainer("rival-1",{waiting:true}),false,{player:p}),null);
  const gym=choose(trainer("pewter-gym"),false,{player:p});
  assert.deepEqual([gym.badge,gym.earned],["boulder",false]);
  assert.equal(choose(trainer("pewter-gym"),false,{player:{...p,badges:["boulder"]}}).earned,true);
  assert.equal(choose(trainer("elite-lorelei")).specialty,"Ice");
  const rival=choose(trainer("rival-1"),false,{player:p,self});
  assert.deepEqual(rival.cards.map(x=>x.name),["Player","Blue"]);
  assert.equal(choose(trainer("champion"),false,{player:{trainerBattles:{rival:{done:["champion"]}}}}).first,false);
  assert.equal(choose({kind:"wild",turn:1,opponent:{species:"Zapdos"},environment:{location:"Power Plant"}},false,{player:{encounter:{legendaryQuest:"zapdos"}}}).kind,"legendary");
});

test("friend intro projects only public cosmetic fields for all four seats",()=>{
  const roster=["Player","A","B","C"];
  const battle={turn:1,format:"quads",seats:roster.map(trainer=>({trainer})),introTrainers:
    roster.map(name=>({name,avatar:"leaf",look:{style:"gold",background:"cave",pins:["private"]},moves:["private"]}))};
  const out=choose(battle,true,{self});
  assert.equal(out.cards.length,4);
  assert.equal(out.cards[1].style,"gold");
  assert.deepEqual(Object.keys(out.cards[1]),["name","avatar","style","background"]);
  assert.ok(!JSON.stringify(out).includes("private"));
});
