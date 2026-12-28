import assert from "node:assert/strict";
import test from "node:test";
import {regionalDex} from "../shared/region-progress.js";
import {readTrophyRoom} from "../shared/trophy-room.js";

test("Trophy Room shows only verified records and never mutates the save",()=>{
  const at=Date.UTC(2026,11,19);
  const save={
    badges:["boulder","boulder","fake"],
    regionChampions:["hoenn"],
    pokedex:{caught:[...regionalDex("kanto")]},
    livingWorldRewards:{"snowpoint-lights:2026":at,"foo:2026":at,"valentine:2026":0},
    tower:{best:37,symbols:{silver:true},run:{wins:42}},
    items:{shinycharm:2},
  };
  const original=structuredClone(save);
  const room=readTrophyRoom(save);
  assert.deepEqual(save,original);
  assert.equal(room.badges[0].earned.length,1);
  assert.deepEqual(room.certificates.map(x=>x.name),["Kanto Pokédex"]);
  assert.deepEqual(room.frontier,[{id:"tower",name:"Tower",best:42,symbols:["silver"]}]);
  assert.deepEqual(room.medals,[{id:"snowpoint-lights:2026",name:"Snowpoint Lights",season:"2026",at}]);
  assert.deepEqual(room.trophies.map(x=>x.name),["Hoenn Champion"]);
  assert.equal(room.hall[0].team?.length || 0,0);
});
test("Trophy Room empty state does not grant records",()=>{
  const room=readTrophyRoom({});
  assert.ok(Object.values(room).every(group=>group.length===0));
});
