import assert from "node:assert/strict";
import { test } from "node:test";
import { GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
import { decodeBuildCode, encodeBuildCode, matchingBuildPokemon, buildImportRequirements, buildImportResolution, buildImportMoveSource } from "../src/build-codes.js";
import { saveBuild, applyBuild, buildMovePool } from "../shared/builds.js";
import { learnBuildMove } from "../shared/build-move-import.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const payload = value => "RIVALS1." + Buffer.from(JSON.stringify(value)).toString("base64url");
test("build codes only carry portable preset fields and preserve move order and Unicode", () => {
  const pokemon = { id: "private-mon", species: "Rotom", form: 2, trainerId: "private-trainer", shiny: true };
  const build = { id: "private-build", name: "Éclair ⚡", item: "leftovers", moves: ["thunderbolt", "protect"] };
  const code = encodeBuildCode(pokemon, build);
  assert.deepEqual(JSON.parse(Buffer.from(code.split(".")[1], "base64url")), ["rotom", 2, build.name, build.moves, build.item]);
  assert.deepEqual(decodeBuildCode("  " + code + "\n"), { species: "Rotom", form: 2, name: build.name, item: build.item, moves: build.moves });
});

test("malformed, unknown, oversized and future-version codes are rejected", () => {
  for (const code of ["", "RIVALS1.*", "RIVALS1." + "A".repeat(1100), payload(["constructor", 0, "A", ["protect"], null]),
    payload(["mewtwo", 2, "A", ["protect"], null]), payload(["mewtwo", 0, "A", ["protect", "protect"], null]),
    payload(["mewtwo", 0, "A", ["no-such-move"], null]),
    payload(["mewtwo", 0, "A", ["psychic"], "potion"]), payload(["mewtwo", 0, "A", ["psychic"], null, "extra"])]) {
    assert.throws(() => decodeBuildCode(code), /valid Rivals build code/);
  }
  assert.throws(() => decodeBuildCode("RIVALS3.AA"), /different version/);
});

test("matches owned species and form, and the same save validation still applies", () => {
  const p = JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  const c = p.party[0];
  const preset = decodeBuildCode(encodeBuildCode(c, { name: "Other account", moves: c.moveIds, item: null }));
  assert.deepEqual(matchingBuildPokemon(p, preset).map(x => x.id), [c.id]);
  assert.deepEqual(matchingBuildPokemon(p, preset, p.party[1].id), []);
  assert.deepEqual(matchingBuildPokemon({ party: [{ species: "Rotom", form: 1 }] }, { species: "Rotom", form: 2 }), []);
  assert.deepEqual(buildImportRequirements(p, c, preset), { missingMoves: [], missingItem: false });
  assert.deepEqual(buildImportRequirements({ ...p, items: {}, party: [] }, c, { ...preset, moves: ["spore"], item: "leftovers" }), { missingMoves: ["spore"], missingItem: true });
  const before = structuredClone(c);
  const read = saveBuild(p, { ...preset, pokemonId: c.id });
  assert.equal(read.pokemonId, c.id);
  assert.deepEqual(c, before);
});

const spread = {hp:252,atk:252,def:4,spa:0,spd:0,spe:2};
const v2Payload=value=>"RIVALS2."+Buffer.from(JSON.stringify(value)).toString("base64url");
test("v2 build codes share only EV spread alongside old preset fields; invalid allocations are rejected",()=>{
 const mon={id:"secret",species:"Heracross",form:0,ability:"Swarm",nature:"Jolly"};
 const build={name:"Imported",moves:["tackle","brickbreak"],item:null,training:{ability:"Guts",nature:"Adamant",evs:spread},id:"private"};
 const code=encodeBuildCode(mon,build);
 assert.match(code,/^RIVALS2\./);
 const raw=JSON.parse(Buffer.from(code.split(".")[1],"base64url"));
 assert.deepEqual(raw,["heracross",0,"Imported",build.moves,null,[252,252,4,0,0,2]]);
 const preset=decodeBuildCode(code);assert.deepEqual(preset.evs,spread);assert.ok(!Object.hasOwn(preset,"ability")&&!Object.hasOwn(preset,"nature"));
 for(const bad of [[253,0,0,0,0,0],[252,252,7,0,0,0],[-1,0,0,0,0,0],[1.5,0,0,0,0,0],[0,0,0],["252",0,0,0,0,0]])
  assert.throws(()=>decodeBuildCode(v2Payload(["heracross",0,"A",["tackle"],null,bad])),/valid Rivals build code/);
});
test("partial import omits unavailable assets and allocates available EVs without changing active Pokémon or other builds",()=>{
 const mon={id:"a",species:"Heracross",level:50,nature:"Jolly",ability:"Swarm",abilitySlot:0,moveIds:["tackle"],learnedMoveIds:["tackle"],evs:{atk:252,spe:252,spd:4},trainedEvs:{hp:100,atk:252,def:4,spe:252}};
 const p={party:[mon],items:{},builds:[]};
 const preset=decodeBuildCode(encodeBuildCode(mon,{name:"Mixed",moves:["tackle","spore"],item:"choiceband",evs:spread}));
 const plan=buildImportResolution(p,mon,preset);
 assert.deepEqual(plan.moves,["tackle"]);assert.equal(plan.item,null);assert.deepEqual(plan.missingMoves,["spore"]);assert.equal(plan.missingItem,true);
 assert.equal(plan.evShortfall,152);assert.equal(plan.evsAvailable.hp,100);
 const before=structuredClone(mon);
 const b=saveBuild(p,{pokemonId:mon.id,name:preset.name,moves:plan.moves,item:plan.item,training:plan.training});
 assert.deepEqual(mon,before);assert.equal(b.training.ability,"Swarm");assert.equal(b.training.nature,"Jolly");
 assert.deepEqual(applyBuild(p,mon,b.id).evs,plan.evsAvailable);
 assert.equal(buildImportResolution(p,mon,preset,{useCurrentEVs:true}).training,undefined);
 const nothing={...preset,moves:["spore"]};
 assert.deepEqual(buildImportResolution(p,mon,nothing).moves,[]);
 const empty = buildImportResolution(p,mon,nothing,{useCurrentMoves:true});
 assert.deepEqual(empty.moves,[]);
 assert.deepEqual(empty.moveSlots,[null,null,null,null]);
 const incomplete=saveBuild(p,{pokemonId:mon.id,name:"Empty import",moves:empty.moves,item:empty.item,training:empty.training});
 assert.deepEqual(incomplete.moves,[]);
 assert.equal(incomplete.item,null);
 assert.deepEqual(decodeBuildCode(encodeBuildCode(mon,incomplete)).moves,[]);
 assert.deepEqual(mon,before);
 const mixed=buildImportResolution(p,mon,{...preset,moves:["spore","tackle"]});
 assert.deepEqual(mixed.moveSlots,[null,"tackle",null,null]);
 mon.trainedEvs.hp=252;
 const exact=buildImportResolution(p,mon,preset);
 assert.equal(exact.evShortfall,0);assert.deepEqual(exact.training.evs,spread);
});
test("eligible free move can be added without changing regular four moves; unearned move rejected",()=>{
 const c={id:"a",species:"Heracross",level:50,moveIds:["tackle","leer","endure","hornattack"],learnedMoveIds:["tackle","leer","endure","hornattack"]};
 const p={party:[c],items:{}};
 assert.equal(buildImportMoveSource(p,c,"brickbreak").learn,true);
 const before=structuredClone(c.moveIds);
 learnBuildMove(p,"a","brickbreak");
 assert.deepEqual(c.moveIds,before);assert.ok(buildMovePool(c,p).includes("brickbreak"));
 assert.equal(buildImportMoveSource(p,c,"brickbreak"),null);
 assert.throws(()=>learnBuildMove(p,"a","spore"),/can’t learn/);
 assert.throws(()=>learnBuildMove(p,"notmine","tackle"),/owned/);
});
test("signed build-move API records a legal level move, rejects other account Pokémon and illegal moves",async t=>{
 const fx=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.party[0].moveIds=["tackle"];p.party[0].learnedMoveIds=["tackle"]}});
 const health=await fx.ok("health");assert.equal(health.buildImportV2,1);
 const me=await fx.ok("me",undefined,0), mon=me.party[0];
 assert.equal(me.buildImportV2,1);
 assert.equal((await fx.call("pokemon/build-move",{id:mon.id,move:"vinewhip"},1)).status,400);
 assert.equal((await fx.call("pokemon/build-move",{id:mon.id,move:"spore"},0)).status,400);
 const learned=await fx.ok("pokemon/build-move",{id:mon.id,move:"vinewhip"},0);
 assert.deepEqual(learned.party[0].moveIds,["tackle"]);assert.ok(learned.party[0].learnedMoveIds.includes("vinewhip"));
 const saved=await fx.ok("builds/save",{pokemonId:mon.id,name:"Import",moves:["tackle","vinewhip"],item:null},0);
 assert.deepEqual(saved.builds.at(-1).moves,["tackle","vinewhip"]);
 const empty=await fx.ok("builds/save",{pokemonId:mon.id,name:"Empty import",moves:[],item:null},0);
 const b=empty.builds.at(-1);assert.deepEqual(b.moves,[]);assert.equal(b.item,null);
 const refreshed=await fx.ok("me",undefined,0);assert.deepEqual(refreshed.builds.find(x=>x.id===b.id).moves,[]);
 assert.deepEqual(refreshed.party[0].moveIds,["tackle"]);
});
