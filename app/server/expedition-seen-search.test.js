import test from "node:test";
import assert from "node:assert/strict";
import { expeditionSearch } from "../shared/expedition-search.js";
import { areaSightingIndex, knownSightingIds } from "../shared/area-sightings.js";
import { areaFor, areasOf, lockedSpeciesAt } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";
import { swarmFor } from "../shared/swarms.js";
const now = Date.UTC(2026,11,23,12);
const player = (seen = []) => ({pokedex:{seen,caught:[]},party:[],regionsOpen:["johto","hoenn","sinnoh"],badges:[],tzOffset:0});
const matchAt = (p, query, area, opts = {}) => expeditionSearch(p,query,{now,...opts}).find(r=>r.area.id===area);
test("seen but not caught Pokémon match globally and in regional search, while unnamed silhouettes do not",()=>{
  const p=player(["pikachu"]);
  const r=matchAt(p,"PIKACHU","forest");
  assert.equal(r.regionName,"Kanto"); assert.equal(r.matches[0].name,"Pikachu");
  assert.ok(r.matches[0].available); assert.equal(r.suggested,"land");
  assert.equal(matchAt(p,"Pikachu","forest",{regionId:"kanto"}).matches[0].name,"Pikachu");
  assert.equal(matchAt(p,"Pikachu","forest",{regionId:"johto"}),undefined);
  assert.ok(areaSightingIndex(p,areaFor("forest")).entries.some(s=>s.id==="pikachu") && knownSightingIds(p).has("pikachu"));
  assert.equal(matchAt(player(),"Pikachu","forest"),undefined);
  assert.ok(matchAt(player(),"Viridian Forest","forest"));
});
test("caught and currently owned fallback matches the Area Sightings name visibility",()=>{
  const p=player();p.pokedex.caught.push("pikachu");
  assert.ok(matchAt(p,"Pikachu","forest"));
  p.pokedex.caught=[];p.party=[{species:"Pikachu"}];
  assert.ok(matchAt(p,"Pikachu","forest"));
});
test("historical sightings remain searchable without inventing a current encounter method",()=>{
  const p=player(["plusle"]);
  p.areaEncounters={counts:{"route-1":{plusle:{active:1,idle:0}}}};
  assert.ok(areaSightingIndex(p,areaFor("route-1")).entries.some(s=>s.id==="plusle"));
  const r=matchAt(p,"Plusle","route-1");
  assert.equal(r.matches[0].kind,"historical");
  assert.equal(r.matches[0].available,false);assert.equal(r.suggested,null);
  assert.deepEqual(r.matches[0].methods,[]);
  p.pokedex.seen=[]; assert.equal(matchAt(p,"Plusle","route-1"),undefined);
});
test("known legendary investigation can be located without claiming a normal wild hunt method",()=>{
  const p=player(["zapdos"]);const r=matchAt(p,"Zapdos","power-plant");
  assert.equal(r.matches[0].kind,"investigation");
  assert.equal(r.suggested,null);assert.equal(matchAt(player(),"Zapdos","power-plant"),undefined);
});
test("known Safari, swarms, and locked normal habitats preserve region and method gating",()=>{
  const p=player(["riolu"]); const safari=matchAt(p,"Riolu","johto-safari-zone");
  assert.ok(safari);assert.equal(safari.regionName,"Johto");assert.equal(safari.open,false);assert.equal(safari.suggested,null);
  const swarm=swarmFor(p,"kanto",now);p.pokedex.seen.push(speciesData(swarm.species).id);
  const r=matchAt(p,swarm.species,swarm.area);
  assert.ok(r.matches.some(m=>m.swarm));
  p.regionsOpen=[];const locked=matchAt(p,"Riolu","sinnoh-iron-island");
  assert.ok(locked);assert.equal(locked.opened,false);assert.equal(locked.suggested,null);
});
test("named post-game locked rows preserve their visible names and do not suggest a locked method",()=>{
  const p=player();
  const area=areasOf("hoenn").find(a=>lockedSpeciesAt(a,p).length);
  assert.ok(area);
  const name=lockedSpeciesAt(area,p)[0];
  const entry=matchAt(p,name,area.id)?.matches.find(m=>m.name===name);
  assert.ok(entry);assert.equal(entry.available,false);assert.equal(entry.suggested,null);
});
