import test from "node:test";
import assert from "node:assert/strict";
import { catalog,speciesData,tutorMoveIds } from "../shared/game-data.js";
import { movesFor } from "../shared/battle.js";
import { canLearnTM } from "../shared/mart.js";
import { manageMoves } from "../shared/pokemon-growth.js";
import { canLearnBuildMove,learnBuildMove } from "../shared/build-move-import.js";
import { daycareTransferMoves,reviewDaycareTraining,eggMovesOf,inheritedEggMoves,addEgg,hatchEgg } from "../shared/eggs.js";
import { formCount, BATTLE_ONLY } from "../shared/forms.js";
import supplement from "../shared/data/gen4-learnset-supplement.json" with {type:"json"};
import updates from "../shared/data/gen4-updates.json" with {type:"json"};
import species from "../shared/data/gen4-species.json" with {type:"json"};
import forms from "../shared/data/gen4-forms.json" with {type:"json"};
import { plannerMoveOptions, moveAcquisition } from "../shared/ai-acquisition.js";
import { TM_MOVES } from "../shared/mart.js";

test("supplement adds documented standard permissions without changing Platinum natural moves, types or battle stats", ()=>{
  const raw={...updates.pokemon,...species.pokemon};
  let number=0, addedEgg=0, addedLevel=0;
  for (const mon of Object.values(catalog.pokemon)) {
    for (let f=0;f<formCount(mon.name);f++) {
      if (BATTLE_ONLY[mon.name]===f) continue;
      const form= forms.forms[mon.id]?.[f], base=form || raw[mon.id];
      const extra=form ? supplement.forms[mon.id]?.[f] : supplement.species[mon.id];
      const effective=speciesData(mon.name,f);
      assert.deepEqual(effective.naturalLevelUp || effective.levelUp,base.levelUp,mon.name);
      for (const e of base.gen3Learnable) {
        const methods=effective.gen3Learnable.find(m=>m.move===e.move)?.methods;
        assert.ok(e.methods.every(m=>methods.includes(m)), `${mon.id} ${e.move}`);
      }
      for (const method of ["egg","machine","tutor"]) for (const move of extra?.[method] || []) {
        assert.ok(effective.gen3Learnable.find(e=>e.move===move)?.methods.includes(method), `${mon.id} ${move} ${method}`);
        if(method==="tutor") assert.ok(tutorMoveIds(mon.name,f).includes(move));
        if(method==="egg") addedEgg++;
      }
      for(const [move,level] of Object.entries(extra?.level||{})) {
        assert.ok(effective.levelUp.some(e=>e.move===move&&e.level<=level));
        addedLevel++;
      }
      number++;
    }
  }
  assert.equal(number,549);
  assert.ok(addedEgg>=135);assert.ok(addedLevel>=182);
});
test("Wailmer and Wailord can train both Remoraid and evolved Octillery; unlearned or unequipped moves remain blocked",()=>{
  for(const species of ["Wailmer","Wailord"]) for(const recipient of ["Remoraid","Octillery"]){
    const d={id:"donor",species,level:50,moveIds:["waterspout"]};
    const c={id:"recipient",species:recipient,level:50,moveIds:["tackle"]};
    assert.deepEqual(daycareTransferMoves(c,d),["waterspout"]);
    assert.deepEqual(daycareTransferMoves(c,{...d,moveIds:["tackle"],learnedMoveIds:["waterspout"]}),[]);
    const p={party:[d,c],teamIds:[],daycare:{pairs:[{a:d.id,b:c.id,mode:"training"}]}};
    assert.throws(()=>learnBuildMove(p,c.id,"waterspout"),/available/); // deposited and unlearned
    reviewDaycareTraining(p,0,[{id:c.id,donor:d.id,move:"waterspout",equip:null}]);
    assert.deepEqual(c.moveIds,["tackle"]); assert.ok(c.learnedMoveIds.includes("waterspout"));assert.ok(c.daycareMoveIds.includes("waterspout"));
    assert.deepEqual(daycareTransferMoves(c,d),[]);
    assert.ok(canLearnBuildMove(p,c,"waterspout"));
  }
  assert.ok(eggMovesOf("Remoraid").includes("waterspout"));
  const octillery={id:"o",species:"Octillery",level:50,moveIds:["surf"],learnedMoveIds:[]};
  assert.ok(plannerMoveOptions(octillery).direct.includes("waterspout"));
  assert.match(moveAcquisition({party:[octillery],items:{}},octillery,"waterspout").text,/Day Care/);
  assert.deepEqual(daycareTransferMoves({id:"x",species:"Pidgey",level:50,moveIds:[]},{id:"y",moveIds:["waterspout"]}),[]);
});
test("earlier HGSS level availability uses normal Move Learner and import rules, without altering wild moves",()=>{
  const c={id:"lugia",species:"Lugia",level:42,moveIds:["gust"]};
  const p={party:[c],items:{}};
  assert.equal(canLearnBuildMove(p,c,"aeroblast"),false);
  assert.throws(()=>manageMoves(p,{id:c.id,move:"aeroblast"}),/available/);
  c.level=43;
  assert.equal(canLearnBuildMove(p,c,"aeroblast"),true);
  assert.ok(!movesFor("Lugia",43).includes("aeroblast"));
  manageMoves(p,{id:c.id,move:"aeroblast"});
  assert.ok(c.moveIds.includes("aeroblast"));assert.ok(c.learnedMoveIds.includes("aeroblast"));
  assert.ok(canLearnTM("Kricketune",Object.keys(TM_MOVES).find(k=>TM_MOVES[k]==="taunt")));
  assert.ok(canLearnTM("Hippowdon",Object.keys(TM_MOVES).find(k=>TM_MOVES[k]==="dig")));
  assert.ok(!canLearnTM("Magikarp",Object.keys(TM_MOVES).find(k=>TM_MOVES[k]==="dig")));
});
test("Volt Tackle is guaranteed with a Light Ball parent, not an ordinary random egg move",()=>{
  const pikachu={id:"p",species:"Pikachu",heldItem:"lightball",moveIds:["tackle"]};
  const ditto={id:"d",species:"Ditto",moveIds:["transform"]};
  assert.ok(!eggMovesOf("Pichu").includes("volttackle"));
  assert.deepEqual(inheritedEggMoves(pikachu,ditto,"Pichu"),["volttackle"]);
  assert.deepEqual(inheritedEggMoves({...pikachu,heldItem:null},ditto,"Pichu"),[]);
  const p={simulated:true,party:[],teamIds:[],trainerId:"egg",regionsOpen:["johto"],pokedex:{seen:[],caught:[]}};
  const egg=addEgg(p,{species:"Pichu",tier:"common",source:"breeding",parentMoves:["volttackle"],exactSpecies:true});
  const baby=hatchEgg(p,egg);
  assert.ok(baby.eggMoveIds.includes("volttackle"));assert.ok(baby.moveIds.includes("volttackle"));
  const ordinary=addEgg(p,{species:"Pichu",tier:"legendary",source:"reward",parentMoves:["volttackle"],exactSpecies:true});
  assert.ok(!hatchEgg(p,ordinary).eggMoveIds.includes("volttackle"));
});
