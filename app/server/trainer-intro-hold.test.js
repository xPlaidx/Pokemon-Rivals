import test from "node:test";
import assert from "node:assert/strict";
import {battleIntroDuration as duration,battleIntroPresentation as choose} from "../src/battle-intro-presentation.js";
test("trainer cards use consistent real-time duration independent of battle speed",()=>{
 for(const kind of ["visitor","gym","rival","friend","elite","brain","champion"])for(const speed of [1,2,3,4])assert.equal(duration({kind,speed}),3000);
 assert.equal(duration({kind:"champion",first:true}),3500);
 for(const speed of [1,2,3,4])assert.equal(duration({kind:"legendary",speed}),3200);
});
test("all Frontier Brains still use their special treatment",()=>{
 for(const [name,facility,label] of [["Salon Maiden Anabel","tower","Battle Tower"],["Factory Head Thorton","factory","Battle Factory"],["Hall Matron Argenta","hall","Battle Hall"],["Castle Valet Darach","castle","Battle Castle"],["Arcade Star Dahlia","arcade","Battle Arcade"]]){
  const c=choose({kind:"trainer",turn:1,tower:{facility},trainer:{name}});
  assert.equal(c.kind,"brain");assert.equal(c.label,label+" · Frontier Brain");
 }
});
test("visitor reveals public name and public avatar on turn one only",()=>{
 const b={kind:"trainer",turn:1,tower:{battle:7},trainer:{name:"Avery (AI)",avatar:"red",visiting:true,privateTeam:"secret"}};
 const c=choose(b,false,{self:{name:"Rival",avatar:"may"}});
 assert.equal(c.kind,"visitor");assert.deepEqual(c.cards.map(x=>x.name),["Rival","Avery (AI)"]);assert.equal(c.cards[1].avatar,"red");assert(!JSON.stringify(c).includes("secret"));
 for(const extra of [{turn:2},{ended:true},{waiting:true}])assert.equal(choose({...b,...extra}),null);
 assert.equal(choose({...b,trainer:{name:"Regular trainer"}}),null);
});

test("legendary card resolves the real species and location without preempting the shiny reveal",()=>{
 const b={kind:"wild",turn:1,environment:{background:"building",location:"Power Plant"},opponent:{species:"Zapdos",shiny:true}};
 const c=choose(b,false,{player:{encounter:{legendaryQuest:"zapdos",area:"power-plant"}}});
 assert.equal(c.type,undefined);
 assert.equal(c.species,"Zapdos");
 assert.equal(c.name,"Power Plant");
 assert.equal(c.element,"electric");
 assert.equal(c.shiny,undefined);
});
